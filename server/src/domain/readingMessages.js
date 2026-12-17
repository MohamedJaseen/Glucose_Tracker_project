import { READING_SLOT_LABELS } from "./slots.js";

const READING_MESSAGES = Object.freeze({
  valueMissing: "Please enter a glucose value.",
  valueInvalid: "Value must be between 40 and 600 mg/dl.",
  dateInvalid: "Please enter a valid date.",
  dateFuture: "Date cannot be in the future.",
  dayLimit: "You can add only 4 readings per day.",
  slotInvalid: "Please choose a valid reading slot.",
});

export function buildReadingMessage(rule, slot) {
  if (rule === "slotDuplicate") {
    const label = READING_SLOT_LABELS[slot];
    const article = /^[aeiou]/i.test(label) ? "an" : "a";
    return `You already have ${article} ${label} reading for this date.`;
  }

  return READING_MESSAGES[rule];
}
