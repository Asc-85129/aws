"""Kitchen knowledge: what Indian cooking words mean and how speech-to-text mangles them."""
import re

# term: (english, what it is and looks like, misheard spellings)
GLOSSARY = {
    "मावा": ("mawa / khoya", "milk solids; pale crumbly lumps that turn golden when roasted. A dairy product, never potato", ["मावे", "खोया", "खोआ"]),
    "गाजर": ("carrot", "usually grated for halwa; bright orange or red shreds that darken as they cook", ["गजर"]),
    "घी": ("ghee", "clarified butter; golden liquid", ["गी"]),
    "चीनी": ("sugar", "white crystals; melting sugar releases syrup", []),
    "दूध": ("milk", "white liquid that thickens and dries while cooking", ["दुध"]),
    "इलायची": ("cardamom", "small green pods or brown powder", ["इलाएची", "इलाची", "एलाइची"]),
    "कद्दूकस": ("grate / grater", "shredding on a grater; not cutting into pieces", ["कदूकस", "कदूखस", "कर्दूकस", "कर्दूखष"]),
    "कड़ाही": ("kadhai", "deep round pan", ["कढ़ाई", "कढ़ाही", "करहाई", "कडाही"]),
    "खसखस": ("poppy seeds", "tiny cream-white seeds", []),
    "काजू": ("cashew", "curved cream nuts", []),
    "बादाम": ("almond", "brown-skinned nuts, often sliced", []),
    "किशमिश": ("raisin", "small dried grapes", []),
    "केसर": ("saffron", "red threads that tint food yellow", []),
    "गुड़": ("jaggery", "brown unrefined sugar", ["गुड"]),
    "तिल": ("sesame", "tiny flat seeds", []),
    "अदरक": ("ginger", "knobbly root, crushed into chai", []),
    "पनीर": ("paneer", "firm white cheese cubes", []),
    "आलू": ("potato", "starchy tuber", []),
    "चुटकी": ("pinch", "what fits between thumb and finger, about 1/16 tsp", []),
    "चम्मच": ("spoon", "a teaspoon is 5 ml; a tablespoon is 15 ml", ["चमच"]),
    "कटोरी": ("small bowl", "about 150 ml", []),
    "उबाल": ("boil", "bubbles rising; 'do ubaal' means let it rise twice", ["ओबाल"]),
    "भूनना": ("roast and stir", "stirring on heat until colour and smell change", ["भूने", "भूनिए", "बूनने"]),
}

_FIXES = {wrong: term for term, (_, _, wrongs) in GLOSSARY.items()
          for wrong in wrongs if term not in ("मावा", "भूनना")}
_FIXES.update({"ड़ेद": "डेढ़", "डेद": "डेढ़", "डेड़": "डेढ़", "गजर": "गाजर", "स्वून": "स्पून", "तीबली": "टेबल"})


def correct(word):
    """Fix a spelling speech-to-text is known to get wrong."""
    return _FIXES.get(word, word)


def notes(text):
    """Glossary lines for the terms that appear in the text."""
    lines = []
    for term, (english, about, wrongs) in GLOSSARY.items():
        if any(w in text for w in [term] + wrongs) or re.search(r"\b%s\b" % english.split()[0], text, re.I):
            lines.append("%s = %s: %s" % (term, english, about))
    return "\n".join(lines)


def lookup(term):
    term = term.strip().lower()
    for word, (english, about, wrongs) in GLOSSARY.items():
        if term == word or term in wrongs or term in english.lower().split(" / "):
            return "%s (%s): %s" % (word, english, about)
    return "not in the kitchen glossary"


HINT = "रसोई: थोड़ा सा घी, इतनी सी चीनी, दो कप दूध, डेढ़ किलो गाजर कद्दूकस, मावा, इलायची, खसखस, कड़ाही, भूनिए।"
