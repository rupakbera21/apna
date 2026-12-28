"use client";
import { getUiCatalog } from "@/lib/i18n/messages";
import { reading } from "@/lib/i18n/reading";

import { stories } from "@/lib/i18n/stories";
import { albumGroups } from "@/lib/album";
import { Pihu } from "@/components/Pihu";
import React, { useMemo, useState } from "react";
import {
  BookHeart,
  Calendar,
  Camera,
  ChevronRight,
  EyeOff,
  FileText,
  Mic,
  Plus,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import type { SupportedLocale } from "@/lib/contracts";
import type { MemoryKind, YaadeinMemory } from "@/lib/yaadein-contracts";
import {
  filterYaadeinMemories,
  getLocalDateKey,
  getOnThisDayCandidate,
} from "@/lib/yaadein-selectors";
import { MemoryStudio } from "./MemoryStudio";
import { BrandLogo } from "@/components/BrandLogo";
import { BottomSheet } from "@/components/BottomSheet";

interface YaadeinViewProps {
  familyName: string;
  isPrivateMode: boolean;
  viewerId: string;
  locale: SupportedLocale;
  memories: YaadeinMemory[];
  showMiniPlayer: boolean;
  /** Optional household-specific art & caption for the featured sample card. */
  storyArt?: React.ReactNode;
  storyCaption?: string;
  sampleTitle?: string;
  scene?: string;
  showPickleSamples?: boolean;
  onOpenMemory: (memory: YaadeinMemory) => void;
  onStartCreate: (
    kind: MemoryKind,
    preset?: { imageUrl: string; title?: string; locale?: SupportedLocale },
  ) => void;
  onHideForToday: (memoryId: string, todayKey: string) => void;
  onOptOutResurface: (memoryId: string) => void;
}

export function YaadeinView({
  familyName,
  isPrivateMode,
  viewerId,
  locale,
  memories,
  showMiniPlayer,
  storyArt,
  storyCaption,
  sampleTitle,
  scene,
  showPickleSamples = true,
  onOpenMemory,
  onStartCreate,
  onHideForToday,
  onOptOutResurface,
}: YaadeinViewProps) {
  const words = stories[locale];
  const [oldest, setOldest] = useState(false);
  const [filter, setFilter] = useState<MemoryKind | null>(null);
  const dateLabel = (m: YaadeinMemory) =>
    m.confirmedDate
      ? new Intl.DateTimeFormat(locale, {
          dateStyle: "medium",
          timeZone: "UTC",
        }).format(new Date(m.confirmedDate + "T00:00:00Z"))
      : words.undated;
  const titleOf = (m: YaadeinMemory) =>
    m.isSample && sampleTitle ? sampleTitle : m.title;
  const hindi = locale === "hi-IN";
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const todayKey = useMemo(() => getLocalDateKey(new Date()), []);
  const onThisDay = useMemo(
    () => getOnThisDayCandidate(memories, viewerId, new Date()),
    [memories, viewerId],
  );
  const allowed = useMemo(
    () => filterYaadeinMemories(memories, viewerId, ""),
    [memories, viewerId],
  );
  const matches = new Set(
    filterYaadeinMemories(allowed, viewerId, searchQuery),
  );
  const visible = allowed.filter(
    (m) =>
      (!filter || filter === m.kind) &&
      (matches.has(m) ||
        titleOf(m)
          .toLocaleLowerCase(locale)
          .includes(searchQuery.trim().toLocaleLowerCase(locale))),
  );
  const showSearch = allowed.length > 1 || !!searchQuery.trim();
  const featuredSample =
    !isPrivateMode && allowed.length === 1 && visible[0]?.isSample
      ? visible[0]
      : null;
  const listItems = featuredSample ? [] : visible;
  const kinds = Array.from(new Set(allowed.map((m) => m.kind)));
  const sampleActions =
    showPickleSamples && !isPrivateMode && visible.some((m) => m.isSample) ? (
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "8px",
          padding: "8px 16px 14px",
        }}
      >
        <button
          type="button"
          className="apna-btn-secondary"
          style={{
            width: "auto",
            minHeight: "40px",
            padding: "0 12px",
            fontSize: "13px",
          }}
          onClick={() =>
            onStartCreate("photo", {
              imageUrl: "/samples/mango-pickle-jar.jpg",
              title: getUiCatalog(locale).home.pickleTitle,
              locale,
            })
          }
        >
          <Camera size={15} />
          {words.tryPhoto}
        </button>
        <button
          type="button"
          className="apna-btn-secondary"
          style={{
            width: "auto",
            minHeight: "40px",
            padding: "0 12px",
            fontSize: "13px",
          }}
          onClick={() =>
            onStartCreate("document", {
              imageUrl: "/samples/handwritten-pickle-recipe.jpg",
              title: getUiCatalog(locale).home.pickleTitle,
              locale: "hi-IN",
            })
          }
        >
          <FileText size={15} />
          {words.tryRecipe}
        </button>
      </div>
    ) : null;
  const filtered = !!searchQuery.trim() || !!filter;
  const clear = () => {
    setFilter(null);
    setSearchQuery("");
  };
  return (
    <div
      className={`apna-content apna-trans-tab ${showMiniPlayer ? "has-mini" : ""}`}
      style={{ gap: "18px" }}
    >
      <header className="apna-header">
        <BrandLogo variant="dark" height={28} />
        <span className="apna-sandbox-note">
          {isPrivateMode
            ? familyName
            : `${familyName} · ${getUiCatalog(locale).home.demoSuffix}`}
        </span>
      </header>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
        }}
      >
        <div>
          <h1 className="apna-heading">{getUiCatalog(locale).nav.yaadein}</h1>
          {!isPrivateMode && (
            <p
              className="apna-muted"
              style={{ fontSize: "12.5px", marginTop: "2px" }}
            >
              {words.reset}
            </p>
          )}
        </div>

        {!isPrivateMode && (
          <button
            type="button"
            className="apna-btn-primary"
            style={{
              width: "auto",
              minHeight: "44px",
              padding: "0 14px",
              fontSize: "14px",
              gap: "6px",
            }}
            onClick={() => setAddSheetOpen(true)}
          >
            <Plus size={17} />
            <span>{getUiCatalog(locale).home.addMemory}</span>
          </button>
        )}
      </div>

      {!isPrivateMode && <MemoryStudio key={familyName + viewerId} locale={locale} />}

      {isPrivateMode && (
        <div
          className="apna-callout"
          role="status"
          style={{ fontSize: "13.5px", lineHeight: 1.45 }}
        >
          {hindi
            ? "निजी परिवार के लिए स्थायी Yaadein संग्रह अभी इस सर्वर पर चालू नहीं है। आप 'घर' से सुरक्षित आवाज़ संदेश भेज सकते हैं।"
            : "Private Yaadein storage isn’t enabled on this server yet. You can continue sending private voice updates from Ghar."}
        </div>
      )}

      {onThisDay && (
        <section
          className="apna-callout"
          aria-label={words.today}
          style={{ display: "grid", gap: "10px" }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "8px",
            }}
          >
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                fontWeight: 700,
                fontSize: "13px",
                color: "var(--primary)",
              }}
            >
              <Calendar size={15} />
              {words.today} · {onThisDay.confirmedDate?.slice(0, 4)}
            </span>
            <div style={{ display: "flex", gap: "10px" }}>
              <button
                type="button"
                className="apna-text-link"
                style={{ fontSize: "12.5px", minHeight: "32px" }}
                onClick={() => onHideForToday(onThisDay.id, todayKey)}
              >
                <EyeOff size={13} />
                {words.hide}
              </button>
            </div>
          </div>
          <button
            type="button"
            className="apna-person-row"
            style={{
              padding: "4px 0",
              minHeight: "52px",
              background: "transparent",
            }}
            onClick={() => onOpenMemory(onThisDay)}
          >
            {onThisDay.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={onThisDay.imageUrl}
                alt={onThisDay.title}
                style={{
                  width: "52px",
                  height: "52px",
                  objectFit: "cover",
                  borderRadius: "12px",
                  flexShrink: 0,
                }}
              />
            )}
            <div className="apna-person-body">
              <p className="apna-person-name">{onThisDay.title}</p>
              <p className="apna-person-text">
                {onThisDay.storytellerName} · {onThisDay.confirmedDate}
              </p>
            </div>
            <ChevronRight size={18} className="apna-chevron" />
          </button>
          <button
            type="button"
            className="apna-text-link"
            style={{
              fontSize: "12px",
              color: "var(--ink-muted)",
              justifySelf: "start",
              minHeight: "28px",
            }}
            onClick={() => onOptOutResurface(onThisDay.id)}
          >
            {words.never}
          </button>
        </section>
      )}

      {!!allowed.length && (
        <div className="album-tools">
          <div className="story-heading">
            <Pihu
              scene={scene}
              size={58}
              mood={
                filtered
                  ? "thinking"
                  : allowed.some((m) => !m.isSample)
                    ? "delighted"
                    : "idle"
              }
            />
            <strong>
              {words.album} · {visible.length}
            </strong>
            {allowed.length > 1 && (
              <select
                aria-label={words.album}
                value={oldest ? "old" : "new"}
                onChange={(e) => setOldest(e.target.value === "old")}
              >
                <option value="new">{words.recent}</option>
                <option value="old">{words.oldest}</option>
              </select>
            )}
          </div>
          {kinds.length > 1 && (
            <div className="story-filters">
              {kinds.map((k) => (
                <button
                  key={k}
                  aria-pressed={filter === k}
                  onClick={() => setFilter(filter === k ? null : k)}
                >
                  {words[k]} · {allowed.filter((m) => m.kind === k).length}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {showSearch && (
        <div style={{ position: "relative" }}>
          <Search
            size={16}
            aria-hidden="true"
            style={{
              position: "absolute",
              left: "12px",
              top: "50%",
              transform: "translateY(-50%)",
              color: "var(--ink-muted)",
            }}
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={words.search}
            aria-label={words.search}
            className="apna-textarea"
            style={{
              minHeight: "44px",
              padding: "10px 38px 10px 36px",
              resize: "none",
            }}
          />
          {searchQuery && (
            <button
              type="button"
              className="apna-icon-btn"
              aria-label={words.clear}
              onClick={() => setSearchQuery("")}
              style={{
                position: "absolute",
                right: "4px",
                top: "50%",
                transform: "translateY(-50%)",
                width: "36px",
                height: "36px",
              }}
            >
              <X size={16} />
            </button>
          )}
        </div>
      )}

      {featuredSample && (
        <article className="memory-print">
          <button
            type="button"
            data-saathi-memory={featuredSample.id}
            onClick={() => onOpenMemory(featuredSample)}
            style={{
              display: "block",
              width: "100%",
              padding: 0,
              border: 0,
              background: "transparent",
              textAlign: "left",
              cursor: "pointer",
            }}
          >
            {featuredSample.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={featuredSample.imageUrl}
                alt={titleOf(featuredSample)}
                style={{
                  width: "100%",
                  aspectRatio: "4 / 3",
                  objectFit: "cover",
                  display: "block",
                }}
              />
            ) : storyArt ? (
              <div
                style={{
                  width: "100%",
                  padding: "20px",
                  display: "flex",
                  justifyContent: "center",
                  background: "var(--sunlight-soft)",
                }}
              >
                {storyArt}
              </div>
            ) : null}
            <div style={{ padding: "14px 16px 8px" }}>
              <p className="apna-kicker" style={{ marginBottom: "4px" }}>
                {reading[locale].sample +
                  " · " +
                  getUiCatalog(locale).home.demoSuffix}
              </p>
              <h2
                className="apna-section-title"
                style={{ margin: 0, fontSize: "20px" }}
              >
                {titleOf(featuredSample)}
              </h2>
              <span className="story-date">
                {featuredSample.storytellerName} · {dateLabel(featuredSample)}
              </span>
              <p
                className="apna-muted"
                style={{
                  fontSize: "13.5px",
                  marginTop: "4px",
                  lineHeight: 1.45,
                }}
              >
                {storyCaption ??
                  (hindi
                    ? "तस्वीर में जार दिखता है। मसाला कब डालना है, ये सिर्फ़ दादी जानती हैं।"
                    : "The photo shows the jar. Only Dadi knows when the masala goes in.")}
              </p>
            </div>
          </button>

          {!listItems.length && !searchQuery && (
            <button
              type="button"
              className="apna-btn-secondary"
              onClick={() => onStartCreate("voice")}
            >
              <Mic size={18} />
              {getUiCatalog(locale).nav.recordAria}
            </button>
          )}
          {sampleActions}
        </article>
      )}

      {visible.length === 0 ? (
        <div className="apna-empty-card">
          <div className="apna-empty-icon-wrap" aria-hidden="true">
            <BookHeart size={36} strokeWidth={1.65} />
          </div>
          <h2 className="apna-empty-title">
            {filtered ? words.empty : words.album}
          </h2>
          <p className="apna-empty-body">
            {filtered
              ? words.search
              : [words.photo, words.document, words.voice].join(" · ")}
          </p>
          {!isPrivateMode && (
            <button
              type="button"
              className="apna-btn-primary"
              style={{ marginTop: "8px", maxWidth: "240px" }}
              onClick={() => (filtered ? clear() : setAddSheetOpen(true))}
            >
              {filtered ? (
                words.clear
              ) : (
                <>
                  <Plus size={18} />
                  {getUiCatalog(locale).home.addMemory}
                </>
              )}
            </button>
          )}
        </div>
      ) : (
        listItems.length > 0 && (
          <section className="story-years" aria-label={words.album}>
            {albumGroups(listItems, oldest).map(([year, group]) => (
              <section key={year}>
                <h2>
                  <Calendar size={17} />
                  {year || words.undated}
                </h2>
                <div className="story-grid">
                  {group.map((m) => (
                    <button
                      key={m.id}
                      className="story-print"
                      data-saathi-memory={m.id}
                      onClick={() => onOpenMemory(m)}
                    >
                      {m.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={m.imageUrl} alt="" loading="lazy" />
                      ) : (
                        <span className="story-art">
                          {m.isSample && storyArt ? (
                            storyArt
                          ) : m.kind === "voice" ? (
                            <Mic size={30} />
                          ) : m.kind === "photo" ? (
                            <Camera size={30} />
                          ) : (
                            <FileText size={30} />
                          )}
                        </span>
                      )}
                      <small>
                        {words[m.kind]}
                        {m.isSample ? " · " + reading[locale].sample : ""}
                      </small>
                      <strong>{titleOf(m)}</strong>
                      <span>{m.storytellerName}</span>
                      {m.confirmedDate && (
                        <time dateTime={m.confirmedDate}>{dateLabel(m)}</time>
                      )}
                      {(m.confirmedPlace || m.occasion) && (
                        <span>
                          {[m.confirmedPlace, m.occasion]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </section>
        )
      )}

      {listItems.length > 0 && sampleActions}
      <BottomSheet
        open={addSheetOpen}
        title={getUiCatalog(locale).home.addMemory}
        onClose={() => setAddSheetOpen(false)}
      >
        <p className="apna-muted" style={{ fontSize: "14px", margin: 0 }}>
          {words.consent}
        </p>
        <div className="apna-row-list">
          <button
            type="button"
            className="apna-person-row"
            onClick={() => {
              setAddSheetOpen(false);
              onStartCreate("photo");
            }}
          >
            <Camera size={22} color="var(--primary)" />
            <div className="apna-person-body">
              <p className="apna-person-name">{words.photo}</p>
              <p className="apna-person-text">
                {hindi
                  ? "तस्वीर के पीछे की कहानी लिखें या बोलें"
                  : locale === "en-IN"
                    ? "Add a photo and tell the story behind it"
                    : getUiCatalog(locale).home.addMemory}
              </p>
            </div>
            <ChevronRight size={18} className="apna-chevron" />
          </button>

          <button
            type="button"
            className="apna-person-row"
            onClick={() => {
              setAddSheetOpen(false);
              onStartCreate("document");
            }}
          >
            <FileText size={22} color="var(--primary)" />
            <div className="apna-person-body">
              <p className="apna-person-name">{words.document}</p>
              <p className="apna-person-text">
                {hindi
                  ? "हाथ से लिखे पन्ने को पढ़ें, जाँचें और सहेजें"
                  : locale === "en-IN"
                    ? "Read a handwritten page, check every word, and keep it"
                    : reading[locale].check}
              </p>
            </div>
            <ChevronRight size={18} className="apna-chevron" />
          </button>

          <button
            type="button"
            className="apna-person-row"
            onClick={() => {
              setAddSheetOpen(false);
              onStartCreate("voice");
            }}
          >
            <Sparkles size={22} color="var(--record)" />
            <div className="apna-person-body">
              <p className="apna-person-name">{words.voice}</p>
              <p className="apna-person-text">
                {hindi
                  ? "असली आवाज़ में कोई किस्सा सहेजें"
                  : locale === "en-IN"
                    ? "Record or type a family story to keep in Yaadein"
                    : getUiCatalog(locale).nav.recordAria}
              </p>
            </div>
            <ChevronRight size={18} className="apna-chevron" />
          </button>
        </div>
      </BottomSheet>
    </div>
  );
}
