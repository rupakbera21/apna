import { useEffect } from "react";

/** Protect the in-memory draft on browser Back, refresh and tab close.
 * The browser owns the dialog. Never serialize a family note to history. */
export function useUnsentNoteGuard(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
}
