// Server-side safety for the chat. These rules do not depend on what the model decides.
import { ALLERGENS } from "./options.ts";

const WORDS: Record<(typeof ALLERGENS)[number], string> = {
  dairy: "dairy|milk|lactose",
  gluten: "gluten|wheat",
  soy: "soya?",
  peanut: "pea ?nuts?|groundnuts?",
  tree_nut: "tree[ _]?nuts?|cashews?|almonds?|nuts",
  egg: "eggs?",
  shellfish: "shell ?fish|prawns?|shrimps?|crab",
};

// "no peanuts", "allergic to soy", "gluten free": adds limits for this chat, never removes one.
export function chatLimits(texts: string[]) {
  const all = texts.join(". ").toLowerCase();
  const allergens = ALLERGENS.filter((a) =>
    new RegExp(`\\b(no|without|avoid|allergic to|allergy to)\\s+(any\\s+)?(${WORDS[a]})\\b` +
      `|\\b(${WORDS[a]})[- ](free|allergy)\\b`).test(all));
  const jain = /\bjain\b/.test(all);
  const veg = /\b(vegetarian|pure veg|i am veg|i'm veg)\b/.test(all);
  return { allergens, jain, veg };
}

export function withChatLimits<T extends { diet: string; allergens: string[] }>(user: T, texts: string[]): T {
  const extra = chatLimits(texts);
  let diet = user.diet;
  if (extra.jain) diet = "jain";
  else if (extra.veg && diet !== "jain") diet = "veg";
  return { ...user, diet, allergens: [...new Set([...user.allergens, ...extra.allergens])] };
}

// Did the user's latest message clearly say yes?
export function saidYes(text: string) {
  const t = text.trim().toLowerCase();
  return /^(yes|yeah|yep|ok|okay|confirm|sure|go ahead|place it|place the order|haan|aama|sari)\b/.test(t) &&
    !/\b(no|not|don'?t|but|change|instead|wait|add|remove)\b/.test(t);
}

// Why the chat may not place this order yet, or null if it may.
export function whyNotPlace(lastText: string, previewedNow: boolean, confirmLarge: boolean) {
  if (previewedNow) return "Show this preview to the user and wait for them to say yes.";
  if (!saidYes(lastText)) return "The user has not said yes. Ask them to reply yes.";
  if (confirmLarge && !/\blarge\b/i.test(lastText))
    return "Above ₹2,000. Ask the user to reply: yes, large order.";
  return null;
}
