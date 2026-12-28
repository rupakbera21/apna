"use client";
import { householdName, placeLabel } from "@/lib/i18n/household";
import { welcomeCopy } from "@/lib/i18n/welcome";
import { familyText } from "@/lib/i18n/family";

import type { Home, HomeId } from "@/lib/home-setup";
import { HomeSetup } from "./HomeSetup";
import React from "react";
import { Check } from "lucide-react";
import { DEMO_FAMILY_LIST } from "@/lib/demo-families";
import { BottomSheet } from "@/components/BottomSheet";
import { StoryObjectArt } from "@/components/HomeScene";

interface DemoFamilySheetProps {
  initialLanguage?: import("@/lib/languages").SupportedLocale;
  startCreating?: boolean;
  open: boolean;
  homes: Home[];
  allowSetup: boolean;
  onCreate: (home: Home) => void;
  activeFamilyId: HomeId;
  onSelect: (familyId: HomeId) => void;
  onClose: () => void;
}

/**
 * Accessible BottomSheet switcher for the three fictional demo households:
 * Sharma (Jaipur ↔ Bengaluru), Chatterjee (Kolkata ↔ Delhi), Iyer (Chennai ↔ Hyderabad).
 * One tap selects & switches. Zero login, zero tour overlays.
 */
export function DemoFamilySheet({
  initialLanguage,
  startCreating = false,
  open,
  homes,
  allowSetup,
  onCreate,
  activeFamilyId,
  onSelect,
  onClose,
}: DemoFamilySheetProps) {
  const lang = initialLanguage ?? "en-IN",
    words = familyText[lang];
  const [adding, show] = React.useState(startCreating);
  if (open && allowSetup && adding)
    return (
      <BottomSheet open title={words.family} onClose={onClose}>
        <HomeSetup
          initialLanguage={initialLanguage}
          onCreate={onCreate}
          onBack={() => show(false)}
        />
      </BottomSheet>
    );
  return (
    <BottomSheet open={open} title={words.choose} onClose={onClose}>
      <div
        style={{ display: "grid", gap: "10px" }}
        role="listbox"
        aria-label={words.choose}
      >
        {[...DEMO_FAMILY_LIST, ...homes].map((fam) => {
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
                background: selected
                  ? "var(--sunlight-soft)"
                  : "var(--paper-elevated)",
                color: "var(--ink)",
                textAlign: "left",
                cursor: "pointer",
              }}
            >
              <StoryObjectArt
                kind={fam.story.objectKind}
                alt={householdName(fam, lang)}
                size={56}
              />
              <div style={{ display: "grid", gap: "2px", minWidth: 0 }}>
                <span
                  style={{
                    fontSize: "15.5px",
                    fontWeight: 700,
                    lineHeight: 1.25,
                  }}
                >
                  {householdName(fam, lang)}
                </span>
                <span className="apna-muted" style={{ fontSize: "12.5px" }}>
                  {placeLabel(fam.cities, lang)} · {fam.nativeLanguagesLabel}
                </span>
                <span
                  style={{
                    fontSize: "12.5px",
                    color: "var(--primary)",
                    fontWeight: 600,
                  }}
                >
                  {fam.story.questionByLocale[lang] ?? fam.story.hook}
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
        <p
          className="apna-muted"
          style={{ fontSize: "12px", margin: "4px 2px 0" }}
        >
          {lang === "en-IN"
            ? "Fictional demo families · changes stay inside this browser tab only."
            : welcomeCopy[lang][7]}
        </p>
      </div>
      {allowSetup && (
        <button className="create-home" onClick={() => show(true)}>
          ＋ {lang === "en-IN" ? "Create a demo family" : welcomeCopy[lang][9]}
        </button>
      )}
    </BottomSheet>
  );
}
