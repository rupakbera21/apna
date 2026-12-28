import { getDemoFamily, isDemoFamilyId, type DemoFamilyId } from "./demo-families";
import type { ActorId } from "./contracts";

export const DEMO_RESUME_KEY = "apna.demo.last.v1";
type Selection = { family: DemoFamilyId; actor: ActorId };

// Never store names, custom homes, messages, private IDs or the last screen.
export function decodeSelection(raw: string | null): Selection | null {
  try {
    const value = JSON.parse(raw ?? "null");
    if (!isDemoFamilyId(value?.family)) return null;
    const family = getDemoFamily(value.family);
    return family.memberIds.includes(value.actor)
      ? { family: family.id, actor: value.actor }
      : null;
  } catch { return null; }
}

export function readSelection() {
  try { return decodeSelection(window.localStorage.getItem(DEMO_RESUME_KEY)); }
  catch { return null; }
}

export function rememberSelection(family: string, actor: ActorId) {
  if (!isDemoFamilyId(family) || !getDemoFamily(family).memberIds.includes(actor)) return;
  try {
    window.localStorage.setItem(DEMO_RESUME_KEY, JSON.stringify({ family, actor }));
  } catch { /* Restricted storage still allows an in-tab demo. */ }
}

export function forgetSelection() {
  try { window.localStorage.removeItem(DEMO_RESUME_KEY); } catch { /* ephemeral demo */ }
}
