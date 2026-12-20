import unittest

from common import lesson


class CardTests(unittest.TestCase):
    def test_card_keeps_the_shape_the_page_expects(self):
        card = lesson.clean_card({"servings": 4, "steps": [{"title": "a", "detail": "b"}],
                                  "ingredients": [{"name": "ghee", "amount": "4 tbsp", "from_video": "yes"}]})
        self.assertEqual((card["servings"], card["ingredients"][0]["from_video"], card["tips"]), ("4", False, []))

    def test_card_without_steps_is_rejected(self):
        with self.assertRaises(ValueError):
            lesson.clean_card({"about": "x"})


if __name__ == "__main__":
    unittest.main()
