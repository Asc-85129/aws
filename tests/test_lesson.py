import unittest

from common import lesson

WORDS = [{"text": "w%d" % i, "start": float(i), "end": i + 0.5} for i in range(10)]


class LessonTests(unittest.TestCase):
    def test_sections_cover_the_video_back_to_back(self):
        reply = {"sections": [{"title": "Ghee", "last_word": 3, "confusing": ["How hot?"]},
                              {"title": "Bad", "last_word": 1}, {"title": "Carrot", "last_word": 7}]}
        parts = lesson.sections(reply, WORDS)
        self.assertEqual([(p["start"], p["end"]) for p in parts], [(0.0, 3.5), (3.5, 9.5)])
        self.assertEqual(parts[-1]["last"], 9)

    def test_empty_plan_is_rejected(self):
        with self.assertRaises(ValueError):
            lesson.sections({"sections": []}, WORDS)

    def test_explanation_is_tidied(self):
        tidy = lesson.clean({"summary": "s", "how": ["a", ""], "doubts": [{"q": "x"}, {"q": "y", "a": "z"}]})
        self.assertEqual((tidy["how"], len(tidy["doubts"])), (["a"], 1))


if __name__ == "__main__":
    unittest.main()
