import unittest

from common import budget, recipe


def words(text):
    return [{"text": t, "start": i * 3.0, "end": i * 3.0 + 1} for i, t in enumerate(text.split())]


def state(amount):
    return lambda: {"accountPlanRemainingCredits": {"amount": amount}}


class PrecisionTests(unittest.TestCase):
    def test_stops_at_the_credit_floor(self):
        self.assertTrue(budget.allowed(state(160)))
        self.assertFalse(budget.allowed(state(50)))

    def test_no_check_means_no_spending(self):
        self.assertFalse(budget.allowed(lambda: {}))

    def test_vague_words_become_moments(self):
        found = recipe.vague_moments(words("अब थोड़ा घी डालिए फिर पाँच मिनट बाद रंग देखिए"), [])
        self.assertEqual(len(found), 2)

    def test_amount_source_is_honest(self):
        mine = recipe.precision({"amount": "1 teaspoon"}, ["4 टेबल स्पून"])
        theirs = recipe.precision({"amount": "4 टेबल स्पून"}, ["4 टेबल स्पून"])
        self.assertEqual((mine["amount_from"], theirs["amount_from"]), ("suggestion", "video"))

    def test_english_amount_matches_the_hindi_one(self):
        self.assertEqual(recipe.precision({"amount": "300 grams"}, ["300 ग्राम"])["amount_from"], "video")

    def test_model_moments_are_not_stacked(self):
        two = [{"start": 10.0, "end": 12.0}, {"start": 11.0, "end": 13.0}]
        self.assertEqual(len(recipe.vague_moments([], two)), 1)


if __name__ == "__main__":
    unittest.main()
