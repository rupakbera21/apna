"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, Search } from "lucide-react";
import {
  getLanguageMeta,
  searchLanguages,
  type SupportedLocale,
} from "@/lib/languages";
import { getUiCatalog } from "@/lib/i18n/messages";
import { BottomSheet } from "@/components/BottomSheet";

interface LanguageSheetProps {
  open: boolean;
  title?: string;
  currentLocale: SupportedLocale;
  uiLocale: SupportedLocale;
  onSelect: (locale: SupportedLocale) => void;
  onClose: () => void;
  /** Optional footer action (e.g. "Use as my default") when picking an item override. */
  defaultAction?: {
    label: string;
    onTrigger: () => void;
  };
}

/**
 * Shared searchable vertical language sheet for APNA's 10 Indian languages
 * plus Indian English companion. Zero flag emojis, zero horizontal chip trains,
 * 48px touch targets, accessible labels and native + English helper names.
 */
export function LanguageSheet({
  open,
  title,
  currentLocale,
  uiLocale,
  onSelect,
  onClose,
  defaultAction,
}: LanguageSheetProps) {
  const [query, setQuery] = useState("");
  const activeItemRef = useRef<HTMLButtonElement | null>(null);
  const catalog = getUiCatalog(uiLocale);

  const filtered = useMemo(() => searchLanguages(query), [query]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    const id = window.setTimeout(() => {
      activeItemRef.current?.scrollIntoView({ block: "nearest" });
    }, 60);
    return () => window.clearTimeout(id);
  }, [open, currentLocale]);

  return (
    <BottomSheet
      open={open}
      title={title ?? catalog.language.chooseLanguage}
      onClose={onClose}
    >
      <div style={{ display: "grid", gap: "12px" }}>
        <label
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            padding: "0 12px",
            minHeight: "48px",
            borderRadius: "12px",
            border: "1px solid var(--rule-strong)",
            background: "var(--paper-elevated)",
          }}
        >
          <Search size={18} aria-hidden="true" style={{ opacity: 0.7, flexShrink: 0 }} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={catalog.language.searchPlaceholder}
            aria-label={catalog.language.searchPlaceholder}
            style={{
              flex: 1,
              minWidth: 0,
              border: 0,
              background: "transparent",
              color: "var(--ink)",
              fontSize: "15px",
              outline: "none",
            }}
          />
        </label>

        <div
          role="listbox"
          aria-label={catalog.language.chooseLanguage}
          style={{
            display: "grid",
            gap: "4px",
            maxHeight: "52vh",
            overflowY: "auto",
            paddingRight: "2px",
          }}
        >
          {filtered.length === 0 ? (
            <p className="apna-muted" style={{ fontSize: "14px", margin: "12px 4px" }}>
              {catalog.language.noMatches}
            </p>
          ) : (
            filtered.map((lang) => {
              const selected = lang.code === currentLocale;
              const currentMeta = getLanguageMeta(lang.code);
              return (
                <button
                  key={lang.code}
                  ref={selected ? activeItemRef : undefined}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  data-lang-option={lang.code}
                  onClick={() => {
                    onSelect(lang.code);
                    onClose();
                  }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "12px",
                    minHeight: "52px",
                    padding: "8px 14px",
                    borderRadius: "12px",
                    border: selected
                      ? "1.5px solid var(--primary)"
                      : "1px solid transparent",
                    background: selected ? "var(--sunlight-soft)" : "transparent",
                    color: "var(--ink)",
                    textAlign: "left",
                    cursor: "pointer",
                  }}
                >
                  <div style={{ display: "grid", gap: "2px", minWidth: 0 }}>
                    <span
                      lang={currentMeta.code}
                      style={{
                        fontSize: "16px",
                        fontWeight: selected ? 700 : 600,
                        fontFamily: currentMeta.fontHint,
                        lineHeight: 1.3,
                      }}
                    >
                      {lang.nativeName}
                    </span>
                    <span className="apna-muted" style={{ fontSize: "12.5px" }}>
                      {lang.englishName} · {lang.scriptFamily}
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
            })
          )}
        </div>

        {defaultAction && (
          <button
            type="button"
            className="apna-btn-secondary"
            style={{ minHeight: "48px" }}
            onClick={() => {
              defaultAction.onTrigger();
              onClose();
            }}
          >
            {defaultAction.label}
          </button>
        )}
      </div>
    </BottomSheet>
  );
}
