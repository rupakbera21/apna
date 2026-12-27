"use client";

import React from "react";
import { Check } from "lucide-react";
import {
  DEMO_FAMILY_LIST,
  type DemoFamilyId,
} from "@/lib/demo-families";
import { BottomSheet } from "@/components/BottomSheet";
import { StoryObjectArt } from "@/components/HomeScene";

interface DemoFamilySheetProps {
  open: boolean;
  activeFamilyId: DemoFamilyId;
  onSelect: (familyId: DemoFamilyId) => void;
  onClose: () => void;
}

/**
 * Accessible BottomSheet switcher for the three fictional demo households:
 * Sharma (Jaipur ↔ Bengaluru), Chatterjee (Kolkata ↔ Delhi), Iyer (Chennai ↔ Hyderabad).
 * One tap selects & switches. Zero login, zero tour overlays.
 */
export function DemoFamilySheet({
  open,
  activeFamilyId,
  onSelect,
  onClose,
}: DemoFamilySheetProps) {
  return (
    <BottomSheet
      open={open}
      title="Choose a demo family"
      onClose={onClose}
    >
      <div style={{ display: "grid", gap: "10px" }} role="listbox" aria-label="Choose a demo family">
        {DEMO_FAMILY_LIST.map((fam) => {
          const selected = fam.id === activeFamilyId;
          return (
            <button
              key={fam.id}
              type="button"
              role="option"
              aria-selected={selected}
              data-family-option={fam.id}
              onClick={() => {
                if (selected) {
                  onClose();
                  return;
                }
                onSelect(fam.id);
              }}
              style={{
                display: "grid",
                gridTemplateColumns: "56px minmax(0, 1fr) auto",
                gap: "12px",
                alignItems: "center",
                minHeight: "76px",
                padding: "10px 12px",
                borderRadius: "16px",
                border: selected
                  ? "1.5px solid var(--primary)"
                  : "1px solid var(--rule-strong)",
                background: selected ? "var(--sunlight-soft)" : "var(--paper-elevated)",
                color: "var(--ink)",
                textAlign: "left",
                cursor: "pointer",
              }}
            >
              <StoryObjectArt kind={fam.story.objectKind} alt={fam.name} size={56} />
              <div style={{ display: "grid", gap: "2px", minWidth: 0 }}>
                <span style={{ fontSize: "15.5px", fontWeight: 700, lineHeight: 1.25 }}>
                  {fam.name}
                </span>
                <span className="apna-muted" style={{ fontSize: "12.5px" }}>
                  {fam.cities} · {fam.nativeLanguagesLabel}
                </span>
                <span style={{ fontSize: "12.5px", color: "var(--primary)", fontWeight: 600 }}>
                  {fam.story.hook}
                </span>
              </div>
              {selected && (
                <Check
                  size={18}
                  aria-hidden="true"
                  style={{ color: "var(--primary)", flexShrink: 0 }}
                />
              )}
            </button>
          );
        })}
        <p className="apna-muted" style={{ fontSize: "12px", margin: "4px 2px 0" }}>
          Fictional demo families · changes stay inside this browser tab only.
        </p>
      </div>
    </BottomSheet>
  );
}
