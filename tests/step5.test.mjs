// Chat safety rules. No API key needed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { saidYes, whyNotPlace, withChatLimits } from "../lib/guard.ts";

test("words in the chat only make the rules stricter", () => {
  const user = { diet: "nonveg", allergens: ["egg"] };
  const next = withChatLimits(user, ["I'm vegetarian, no peanuts", "gluten free please"]);
  assert.equal(next.diet, "veg");
  assert.deepEqual(next.allergens.sort(), ["egg", "gluten", "peanut"]);
  assert.equal(withChatLimits({ diet: "jain", allergens: [] }, ["veg food"]).diet, "jain");
});

test("an order needs a clear yes in a later message", () => {
  assert.ok(saidYes("Yes please"));
  for (const no of ["no", "yes but make it two", "order biryani", "not now", "yesterday's one"]) {
    assert.equal(saidYes(no), false, no);
  }
  assert.ok(whyNotPlace("yes", true, false), "preview made in the same turn");
  assert.equal(whyNotPlace("yes", false, false), null);
  assert.ok(whyNotPlace("yes", false, true));
  assert.equal(whyNotPlace("yes, large order", false, true), null);
});
