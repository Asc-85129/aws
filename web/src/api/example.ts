import type { State } from "./client";

// Made-up text for previewing the screens before AWS is connected.
export const example: State = {
  id: "example",
  status: "ready",
  recipe: {
    title: "Gajar ka halwa (example data)",
    video: "",
    ingredients: [{ name: "Carrots", quantity: "ek kilo" }, { name: "Elaichi", quantity: null }],
    steps: [{ title: "Cook in milk", look_for: "No liquid left", minutes: 10, text: "Cook the carrots in milk until it dries up.", said: "doodh sookh jaye tab tak", start: 10, end: 13 }],
    cues: [{ phrase: "thodi si elaichi", said: "thodi si elaichi", start: 20, end: 22, clip: "",
      meaning: "A small pinch between two fingers.", estimate: "looks like a quarter teaspoon" }],
    stages: [],
  },
};
