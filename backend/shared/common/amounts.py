"""Find spoken amounts ("डेढ़ किलो", "4 टेबल स्पून") so none are lost."""
from .knowledge import GLOSSARY

NUMBERS = ("एक दो तीन चार पांच पाँच छह सात आठ नौ दस आधा आधी पाव पौन सवा डेढ़ ढाई "
           "थोड़ा थोड़ी इतना इतनी").split()
UNITS = ("किलो ग्राम कप चम्मच स्पून लीटर कटोरी चुटकी गिलास kg g gram grams cup cups tsp tbsp").split()


def spoken_amounts(words):
    """[(first index, last index, text)] for every number+unit in the transcript."""
    text = [w["text"] for w in words]
    found, i = [], 0
    while i < len(text):
        if text[i] in NUMBERS or text[i].replace(".", "").isdigit():
            j = i + 1
            if j < len(text) and text[j] in ("टेबल", "टी", "सा", "सी"):
                j += 1
            if j < len(text) and text[j] in UNITS:
                found.append((i, j, " ".join(text[i:j + 1])))
                i = j + 1
                continue
            if j > i + 1 and text[j - 1] in ("सा", "सी"):
                found.append((i, j - 1, " ".join(text[i:j])))
                i = j
                continue
        i += 1
    return found


def fill(ingredients, words):
    """Give an ingredient with no amount the one spoken right beside its name."""
    text = [w["text"] for w in words]
    amounts = spoken_amounts(words)
    for item in ingredients:
        if item["quantity"]:
            continue
        names = set(item["name"].split())
        for term, (english, _, _) in GLOSSARY.items():
            if term in item["name"] or english.split()[0] in item["name"].lower():
                names.add(term)
        for first, last, amount in amounts:
            after = text[last + 1:last + 4]
            before = text[max(0, first - 2):first]
            if names & set(after) or names & set(before):
                item["quantity"] = amount
                break
    return ingredients
