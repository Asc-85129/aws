from common import knowledge, model, recipe, store

PROMPT = """You are Nuskha, an expert Indian home cook helping someone who has never cooked.
Recipe: %(title)s. Ingredients: %(ingredients)s.
Amounts the cook actually said: %(spoken)s
Current step: %(step)s
Kitchen glossary:
%(glossary)s
The cook was vague when saying "%(said)s". The frames show that moment.
What was being said around it: "%(around)s"
Explain only what is happening at this moment. Do not bring in an ingredient that is not being
talked about or shown now; give an amount only for the thing being added right now.
Turn it into exact guidance so a beginner could do it without guessing. Reply with JSON only,
all values in simple English:
{"visible": true if food or hands are clearly seen, else false,
 "heading": "3 to 5 words",
 "meaning": "one sentence: what to do here",
 "amount": "exact measure with units (use the cook's if they said one), or null",
 "colour": "what colour to look for, or null",
 "smell": "what it should smell like, or null",
 "texture": "how it should look or feel, or null",
 "heat": "low, medium or high flame, or null",
 "check": "one simple test that proves it is ready, or null"}
Be concrete and vivid: "toasted-milk, nutty smell", never just "good". Write for someone who
has never cooked.
Use only ingredients from this recipe. Use null for anything that does not apply."""


def context(draft, cue):
    """What the model should know about the moment it is looking at."""
    step = next((s for s in draft["steps"] if s["end"] >= cue["start"]), draft["steps"][-1])
    names = ", ".join(i["name"] for i in draft["ingredients"])
    return {"title": draft["title"], "ingredients": names, "step": step["text"], "said": cue["said"], "around": cue.get("around", cue["said"]), "spoken": ", ".join(draft.get("spoken", [])) or "none",
            "glossary": knowledge.notes(" ".join((names, cue["said"], step["said"])))}


def handler(event, _context):
    """One Map item. Only cues need the vision model."""
    if event["kind"] != "cues":
        return event
    recipe_id, index = event["id"], event["index"]
    draft = store.read_json("media/%s/draft.json" % recipe_id)
    images = [("Frame", store.read_bytes(key)) for key in event["frames"]]
    reply = model.ask_vision(PROMPT % context(draft, draft["cues"][index]), images)
    store.write_json("media/%s/cue_%d.json" % (recipe_id, index),
                     recipe.precision(reply, draft.get("spoken", [])))
    return event
