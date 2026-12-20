import base64
import json
import uuid

from common import budget, chef, knowledge, model, store
from common import lesson as lessons
from common import recipe as rules

MAX_VIDEO = 200 * 1024 * 1024
MAX_PHOTO = 3 * 1024 * 1024

PAN = """You are an expert Indian home cook. Recipe: %(title)s.
Kitchen glossary:
%(glossary)s
The labelled frames are stages of the cook's dish, in order. The last image is from the
user's camera. First decide whether it really shows food in a pan or bowl. Judge looks
only, never food safety. Speak to the user kindly and concretely. Reply with JSON only:
{"food_seen": true or false,
 "verdict": "not yet" | "ready" | "gone too far" | "can't tell",
 "stage": stage number or null, "reason": "what you see", "next": "what to do now"}
The user is on this step: %(step)s. It is done when: %(look)s"""
VERDICTS = ("not yet", "ready", "gone too far", "can't tell")


def reply(code, body):
    return {"statusCode": code, "headers": {"content-type": "application/json"},
            "body": json.dumps(body, ensure_ascii=False)}


def create_upload():
    recipe_id = "u-" + uuid.uuid4().hex
    store.set_status(recipe_id, "waiting for upload")
    return reply(200, {"id": recipe_id,
                       "upload": store.upload_form("uploads/%s.mp4" % recipe_id, MAX_VIDEO)})


def show(item):
    body = {"id": item["id"], "status": item["status"]}
    if "recipe" in item:
        result = json.loads(item["recipe"])
        result["video"] = store.link(result["video"])
        for cue in result["cues"]:
            cue["clip"] = store.link(cue["clip"])
        for entry in result["stages"] + result["steps"]:
            for field in ("frame", "clip"):
                if field in entry:
                    entry[field] = store.link(entry[field])
        body["recipe"] = result
    return reply(200, body)


def pan_check(item, raw):
    try:
        data = json.loads(raw or "")
        photo = base64.b64decode(data["image"], validate=True)
    except (ValueError, KeyError, TypeError):
        return reply(400, {"error": "send a JPEG photo"})
    if not photo.startswith(b"\xff\xd8") or len(photo) > MAX_PHOTO:
        return reply(400, {"error": "send a JPEG photo under 3 MB"})
    recipe = json.loads(item["recipe"])
    stages = recipe["stages"]
    images = [("Stage %d: %s" % (i + 1, s["name"]), store.read_bytes(s["frame"]))
              for i, s in enumerate(stages)]
    number = data.get("step")
    step = recipe["steps"][number - 1] if isinstance(number, int) and 0 < number <= len(recipe["steps"]) else {}
    prompt = PAN % {"title": recipe["title"], "step": step.get("text", "not given"),
                    "look": step.get("look_for", "not given"),
                    "glossary": knowledge.notes(" ".join(i["name"] for i in recipe["ingredients"]))}
    answer = model.ask_vision(prompt, images + [("User's camera", photo)])
    if answer.get("food_seen") is False:
        answer = {"verdict": "can't tell", "stage": None, "reason": "I can't see food in a pan.",
                  "next": "Point the camera into the pan in good light."}
    if answer.get("verdict") not in VERDICTS:
        answer["verdict"] = "can't tell"
    return reply(200, answer)


def chat(item, raw):
    try:
        data = json.loads(raw or "")
        message = str(data["message"]).strip()[:500]
        step = int(data.get("step") or 1)
        history = [{"who": str(h["who"])[:10], "text": str(h["text"])[:500]}
                   for h in data.get("history", [])[-6:]]
    except (ValueError, KeyError, TypeError):
        return reply(400, {"error": "send a message"})
    if not message:
        return reply(400, {"error": "send a message"})
    return reply(200, chef.answer(json.loads(item["recipe"]), step, message, history))


def speak(raw):
    """Read the chef's words aloud with Amazon Polly (Indian voice)."""
    try:
        text = str(json.loads(raw or "")["text"]).strip()[:600]
    except (ValueError, KeyError, TypeError):
        text = ""
    if not text:
        return reply(400, {"error": "send some text"})
    import boto3
    client = boto3.client("polly")
    voice = dict(Text=text, VoiceId="Kajal", Engine="neural", LanguageCode="hi-IN")
    audio = client.synthesize_speech(OutputFormat="mp3", **voice)["AudioStream"].read()
    # Speech marks say which mouth shape belongs at which millisecond.
    lines = client.synthesize_speech(OutputFormat="json", SpeechMarkTypes=["viseme"],
                                     **voice)["AudioStream"].read().decode().splitlines()
    marks = [[m["time"], m["value"]] for m in map(json.loads, filter(None, lines))]
    return reply(200, {"audio": base64.b64encode(audio).decode(), "marks": marks})


def transcript(recipe_id, result):
    if result.get("words"):
        return [{"start": a, "end": b, "text": t} for a, b, t in result["words"]]
    return rules.words_from_transcribe(store.read_json("transcripts/%s.json" % recipe_id))


def cached(key, make):
    """Each AI answer is paid for once, then read back from S3."""
    try:
        return store.read_json(key)
    except Exception:  # not made yet
        if not budget.allowed():
            raise PermissionError
        value = make()
        store.write_json(key, value)
        return value


def lesson(item, raw):
    """No section number: the list of sections. With one: its explanation."""
    try:
        data = json.loads(raw or "{}")
        language = data.get("language", "hinglish")
        number = data.get("section")
        card = data.get("card") is True
        assert language in lessons.LANGUAGES and (number is None or isinstance(number, int))
    except (ValueError, AttributeError, AssertionError, TypeError):
        return reply(400, {"error": "bad request"})
    recipe_id, result = item["id"], json.loads(item["recipe"])
    words = transcript(recipe_id, result)
    try:
        plan = cached("media/%s/plan.json" % recipe_id,
                      lambda: lessons.make_plan(words, model.ask_agent))
        if card:
            def write():
                prompt = lessons.card_prompt(result, words, language)
                return lessons.clean_card(model.ask_vision(prompt, [], tokens=2800))

            return reply(200, cached("media/%s/card_%s.json" % (recipe_id, language), write))
        if number is None:
            captions = [[w["start"], w["end"], w["text"]] for w in words]
            return reply(200, {"sections": plan, "words": captions})
        if not 0 <= number < len(plan):
            return reply(404, {"error": "no such section"})
        part = plan[number]

        def make():
            steps = [s for s in result["steps"] if part["start"] <= s["start"] < part["end"]]
            images = [("Frame", store.read_bytes(s["frame"])) for s in steps[:4] if "frame" in s]
            prompt = lessons.explain_prompt(result, part, words, language, plan)
            return lessons.clean(model.ask_vision(prompt, images, tokens=2200))

        return reply(200, cached("media/%s/deep_%s_%d.json" % (recipe_id, language, number), make))
    except PermissionError:
        return reply(503, {"error": "Paused to protect your AWS credits."})


def handler(event, _context):
    route = event["routeKey"]
    if route.startswith("POST") and not route.endswith("/lesson") and not budget.allowed():
        return reply(503, {"error": "Paused to protect your AWS credits."})
    if route == "POST /uploads":
        return create_upload()
    if route == "POST /speak":
        return speak(event.get("body"))
    item = store.get_item(event["pathParameters"]["id"])
    if not item:
        return reply(404, {"error": "recipe not found"})
    if route == "GET /recipes/{id}":
        return show(item)
    if "recipe" not in item:
        return reply(409, {"error": "recipe is not ready"})
    if route == "POST /recipes/{id}/lesson":
        return lesson(item, event.get("body"))
    if route == "POST /recipes/{id}/chat":
        return chat(item, event.get("body"))
    return pan_check(item, event.get("body"))
