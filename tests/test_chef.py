import unittest

from common import amounts, chef, knowledge
from functions.structure import chunked_words
from common import store

RECIPE = {"title": "Halwa", "ingredients": [],
          "steps": [{"text": "Roast mawa", "said": "मावा भूनिए", "start": 1.0, "end": 3.0}]}


def words(text):
    return [{"text": t, "start": float(i), "end": i + 0.5} for i, t in enumerate(text.split())]


class ChefTests(unittest.TestCase):
    def test_mawa_is_never_potato(self):
        self.assertIn("never potato", knowledge.lookup("mawa"))
        self.assertIn("मावा", knowledge.notes("250 ग्राम मावा"))

    def test_spoken_amounts_are_attached(self):
        items = [{"name": "गाजर (carrot)", "quantity": None}, {"name": "घी (ghee)", "quantity": None}]
        amounts.fill(items, words("हम चार टेबल स्पून घी डालेंगे और डेढ़ किलो गाजर"))
        self.assertEqual([i["quantity"] for i in items], ["डेढ़ किलो", "चार टेबल स्पून"])

    def test_agent_tools_record_screen_actions(self):
        done = []
        go, timer, play, _ = chef.actions_for(RECIPE, done)
        go(1), timer(5, "mawa"), play(1), go(9), timer(-1, "x")
        self.assertEqual([a["type"] for a in done], ["goto", "timer", "play"])

    def test_audio_pieces_are_joined_with_offsets(self):
        piece = {"results": {"items": [{"type": "pronunciation", "start_time": "1.0",
                                        "end_time": "2.0", "alternatives": [{"content": "गी"}]}]}}
        store.read_json = lambda key: piece
        joined = chunked_words("x", [{"n": 0, "offset": 0}, {"n": 1, "offset": 60}])
        self.assertEqual([(w["text"], w["start"]) for w in joined], [("घी", 1.0), ("घी", 61.0)])


if __name__ == "__main__":
    unittest.main()
