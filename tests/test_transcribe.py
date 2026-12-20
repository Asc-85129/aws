import importlib.util
import unittest
from types import SimpleNamespace as NS

from common import recipe

spec = importlib.util.spec_from_file_location("whisper_step", "backend/transcribe/app.py")
step = importlib.util.module_from_spec(spec)
spec.loader.exec_module(step)


class TranscriptTests(unittest.TestCase):
    def test_whisper_words_are_read_by_the_recipe_code(self):
        segment = NS(words=[NS(word=" थोड़ा", start=1.0, end=1.4), NS(word=" घी।", start=1.4, end=1.8),
                            NS(word=" ।", start=1.8, end=1.9)])
        words = recipe.words_from_transcribe(step.to_transcript([segment]))
        self.assertEqual([w["text"] for w in words], ["थोड़ा", "घी"])
        self.assertEqual(words[1]["end"], 1.8)


if __name__ == "__main__":
    unittest.main()
