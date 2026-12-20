"""Recipe rules. Pure Python, no AWS, so it can be tested anywhere."""
import json
import re

from . import amounts, knowledge

UNSURE = "can't tell"


def words_from_transcribe(data):
    """Turn Amazon Transcribe output into [{text, start, end}]."""
    words = []
    for item in data["results"]["items"]:
        if item["type"] != "pronunciation":
            continue
        words.append({"text": knowledge.correct(item["alternatives"][0]["content"]),
                      "start": float(item["start_time"]),
                      "end": float(item["end_time"])})
    return words


def parse_json(text):
    """Read the JSON object in a model reply, ignoring any text around it."""
    start, end = text.find("{"), text.rfind("}")
    if start < 0 or end < start:
        raise ValueError("no JSON object in reply")
    return json.loads(text[start:end + 1])


def _span(entry, words):
    first, last = entry.get("first_word"), entry.get("last_word")
    if not (isinstance(first, int) and isinstance(last, int)
            and 0 <= first <= last < len(words)):
        raise ValueError("bad word numbers: %r..%r" % (first, last))
    return {"said": " ".join(w["text"] for w in words[first:last + 1]),
            "start": words[first]["start"], "end": words[last]["end"]}


def _locate(entry, words):
    """Point a cue at where its phrase was really said, if the numbers are off."""
    said = [w["text"].lower() for w in words]
    wanted = str(entry.get("phrase") or "").lower().split()
    hits = [i for i in range(len(said) - len(wanted) + 1)
            if wanted and said[i:i + len(wanted)] == wanted]
    if not hits:
        return entry
    near = entry.get("first_word") if isinstance(entry.get("first_word"), int) else 0
    first = min(hits, key=lambda i: abs(i - near))
    return dict(entry, first_word=first, last_word=first + len(wanted) - 1)


def _required(entry, field):
    value = entry.get(field)
    if not isinstance(value, str) or not value.strip():
        raise ValueError("missing " + field)
    return value.strip()


def build_recipe(draft, words):
    """Check the model's draft and attach real words and times.

    The model only points at word numbers. The quoted words and timestamps
    always come from the transcript. A quantity is kept only if it was spoken.
    """
    spoken = " %s " % " ".join(w["text"] for w in words).lower()

    ingredients = []
    for item in draft.get("ingredients", []):
        quantity = str(item.get("quantity") or "").strip()
        if quantity and " %s " % quantity.lower() not in spoken:
            quantity = ""
        ingredients.append({"name": _required(item, "name"), "quantity": quantity or None})

    amounts.fill(ingredients, words)

    def timed(key, label, extras=()):
        out = []
        for e in draft.get(key, []):
            entry = dict({label: _required(e, label)}, **_span(e, words))
            entry.update({x: e[x] for x in extras if e.get(x)})
            out.append(entry)
        return out

    cues = [_locate(c, words) for c in draft.get("cues", [])][:14]
    draft = dict(draft, cues=cues)

    recipe = {"title": _required(draft, "title"), "ingredients": ingredients,
              "steps": timed("steps", "text", ("title", "look_for"))[:14],
              "cues": timed("cues", "phrase"), "stages": timed("stages", "name")[:5]}
    for step in recipe["steps"]:
        minutes = _minutes(step["said"])
        if minutes:
            step["minutes"] = minutes
    if not recipe["steps"]:
        raise ValueError("no steps")
    return recipe


def _minutes(said):
    """A timer only when the cook said how long."""
    found = re.search(r"(\d+|एक|दो|तीन|चार|पांच|पाँच|पाच|पाछ|दस)\s*(?:मिनट|मिनेट|मिनिट|मिक)", said)
    if not found:
        return None
    number = found.group(1)
    return int(number) if number.isdigit() else {"एक": 1, "दो": 2, "तीन": 3, "चार": 4, "दस": 10}.get(number, 5)


# Words that mean "judge it yourself". The agent stops at each of these.
VAGUE = ("थोड़ा", "थोड़ी", "थोरा", "थोरी", "इतना", "इतनी", "ऐसा", "ऐसी", "स्वाद", "पसंद", "अंदाज़",
         "खुशबू", "कलर", "रंग", "गाढ़ा", "गाढ़ी", "हल्का", "चुटकी",
         "मीडियम", "मेडियम", "आंच", "गैस", "भून", "क्रमबल", "दरदरा")


def vague_moments(words, cues, gap=7.0, most=14):
    """Add the unsure phrases the model missed, keeping moments apart."""
    found = []
    for c in sorted(cues, key=lambda c: c["start"]):
        if not found or c["start"] >= found[-1]["end"] + gap:
            found.append(c)
    for i, w in enumerate(words):
        if len(found) >= most or not any(w["text"].startswith(v) for v in VAGUE):
            continue
        if any(c["start"] - gap < w["start"] < c["end"] + gap for c in found):
            continue
        part = words[max(0, i - 1):i + 3]
        said = " ".join(x["text"] for x in part)
        found.append({"phrase": said, "said": said, "start": part[0]["start"], "end": part[-1]["end"]})
    return sorted(found, key=lambda c: c["start"])


UNITS = {"ग्राम": "g", "gram": "g", "grams": "g", "g": "g", "किलो": "kg", "kg": "kg", "स्पून": "spoon", "चम्मच": "spoon",
         "tablespoon": "spoon", "tablespoons": "spoon", "tbsp": "spoon", "teaspoon": "spoon", "teaspoons": "spoon", "tsp": "spoon",
         "कप": "cup", "cup": "cup", "cups": "cup"}
NUMBERS = {"एक": "1", "दो": "2", "तीन": "3", "चार": "4", "पांच": "5", "पाँच": "5", "डेढ़": "1.5", "आधा": "0.5",
           "one": "1", "two": "2", "three": "3", "four": "4", "five": "5", "half": "0.5"}


def measure(text):
    """(number, unit) pairs, so "300 ग्राम" and "300 grams" compare equal."""
    parts = re.sub(r"(\d)([a-z])", r"\1 \2", text.lower()).split()
    found = set()
    for i, part in enumerate(parts):
        number = NUMBERS.get(part, part if re.fullmatch(r"\d+(\.\d+)?", part) else None)
        if number:
            unit = next((UNITS[p] for p in parts[i + 1:i + 3] if p in UNITS), None)
            if unit:
                found.add((number, unit))
    return found


def precision(reply, spoken):
    """The agent's guidance for one unsure moment, with its source kept honest."""
    def clean(field):
        value = str(reply.get(field) or "").strip()
        return None if not value or value.lower() in (UNSURE, "none", "null", "n/a") else value

    amount = clean("amount")
    heard = set().union(set(), *(measure(s) for s in spoken))
    said = bool(amount) and bool(measure(amount)) and measure(amount) <= heard
    return {"heading": clean("heading") or "Look closely here", "meaning": clean("meaning") or UNSURE,
            "amount": amount, "amount_from": ("video" if said else "suggestion") if amount else None,
            "colour": clean("colour"), "smell": clean("smell"), "texture": clean("texture"),
            "check": clean("check"), "heat": clean("heat"), "seen": reply.get("visible") is True}


def cue_result(reply):
    """Normalise the vision model's answer about one cue."""
    meaning = str(reply.get("meaning") or "").strip() or UNSURE
    estimate = str(reply.get("estimate") or "").strip()
    if not estimate or estimate.lower() == UNSURE or meaning == UNSURE:
        return {"meaning": meaning, "estimate": None}
    if len(estimate.split()) > 8 or estimate.lower().startswith("the "):
        return {"meaning": meaning, "estimate": None}  # a sentence, not an amount or a look
    if not estimate.lower().startswith("looks like"):
        estimate = "looks like " + estimate
    return {"meaning": meaning, "estimate": estimate}


def clip_window(start, end, pad=1.5, longest=8.0):
    """Seconds of video to loop around a phrase."""
    begin = max(0.0, start - pad)
    return begin, min(end + pad, begin + longest) - begin
