import json
import unittest

from common import recipe
from functions.structure import draft_recipe

WORDS = [{"text": t, "start": float(i), "end": i + 0.5}
         for i, t in enumerate("do cup doodh aur thodi si elaichi".split())]
DRAFT = {"title": "Halwa",
         "ingredients": [{"name": "milk", "quantity": "do cup"},
                         {"name": "cardamom", "quantity": "1 tsp"}],
         "steps": [{"text": "Add milk", "first_word": 0, "last_word": 2}],
         "cues": [{"phrase": "thodi si", "first_word": 4, "last_word": 5}],
         "stages": []}


class RecipeTests(unittest.TestCase):
    def test_times_and_words_come_from_transcript(self):
        cue = recipe.build_recipe(DRAFT, WORDS)["cues"][0]
        self.assertEqual((cue["said"], cue["start"], cue["end"]), ("thodi si", 4.0, 5.5))

    def test_cue_is_moved_to_where_the_phrase_was_said(self):
        off = dict(DRAFT, cues=[{"phrase": "thodi si", "first_word": 3, "last_word": 4}])
        self.assertEqual(recipe.build_recipe(off, WORDS)["cues"][0]["said"], "thodi si")

    def test_unspoken_quantity_is_dropped(self):
        items = recipe.build_recipe(DRAFT, WORDS)["ingredients"]
        self.assertEqual([i["quantity"] for i in items], ["do cup", None])

    def test_bad_word_numbers_are_rejected(self):
        bad = dict(DRAFT, steps=[{"text": "x", "first_word": 3, "last_word": 99}])
        with self.assertRaises(ValueError):
            recipe.build_recipe(bad, WORDS)

    def test_model_is_asked_again_after_a_bad_reply(self):
        replies = ["sorry", "Here: " + json.dumps(DRAFT)]
        result = draft_recipe(WORDS, lambda system, prompt: replies.pop(0))
        self.assertEqual(result["title"], "Halwa")

    def test_estimates_are_labelled(self):
        self.assertEqual(recipe.cue_result({"meaning": "a pinch", "estimate": "half tsp"})["estimate"],
                         "looks like half tsp")
        self.assertIsNone(recipe.cue_result({})["estimate"])

    def test_clip_window(self):
        self.assertEqual(recipe.clip_window(0.5, 1.0), (0.0, 2.5))
        self.assertEqual(recipe.clip_window(10, 30), (8.5, 8.0))


if __name__ == "__main__":
    unittest.main()
