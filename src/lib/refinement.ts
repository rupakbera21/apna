import type { ActorId } from "./contracts";
import { suggestedRecipient } from "./selection";

// null means the user must pick a recipient. Never infer a new destination
// from model-generated text, even when the original had no greeting.
export function recipientAfterRefinement(
  current: ActorId | undefined,
  refined: string,
  author: ActorId
): ActorId | null {
  const greeting = suggestedRecipient(refined, author);
  if (!current || (greeting && current !== greeting)) return null;
  return current;
}

// Show the changed span once. Whole-word boundaries keep Indic combining
// marks together and avoid a large diff matrix on mobile.
export function refinementDiff(before: string, after: string) {
  const a = before.trim().split(/\s+/u);
  const b = after.trim().split(/\s+/u);
  let left = 0;
  while (left < a.length && a[left] === b[left]) left++;
  let right = 0;
  while (right < Math.min(a.length, b.length) - left &&
         a[a.length - 1 - right] === b[b.length - 1 - right]) right++;
  return {
    prefix: b.slice(0, left).join(" "),
    removed: a.slice(left, a.length - right).join(" "),
    added: b.slice(left, b.length - right).join(" "),
    suffix: b.slice(b.length - right).join(" "),
  };
}
