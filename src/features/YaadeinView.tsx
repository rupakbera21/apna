"use client";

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
  showPickleSamples?: boolean;
  onOpenMemory: (memory: YaadeinMemory) => void;
  onStartCreate: (kind: MemoryKind, preset?: { imageUrl: string; title?: string; locale?: SupportedLocale }) => void;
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
  showPickleSamples = true,
  onOpenMemory,
  onStartCreate,
  onHideForToday,
  onOptOutResurface,
}: YaadeinViewProps) {
  const hindi = locale === "hi-IN";
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const todayKey = useMemo(() => getLocalDateKey(new Date()), []);
  const onThisDay = useMemo(
    () => getOnThisDayCandidate(memories, viewerId, new Date()),
    [memories, viewerId]
  );
  const visible = useMemo(
    () => filterYaadeinMemories(memories, viewerId, searchQuery),
    [memories, viewerId, searchQuery]
  );
  const showSearch = visible.length > 1 || memories.length > 1 || searchQuery.trim().length > 0;
  const featuredSample = !isPrivateMode ? visible.find((m) => m.isSample) ?? null : null;
  const listItems = featuredSample ? visible.filter((m) => m.id !== featuredSample.id) : visible;

  return (
    <div
      className={`apna-content apna-trans-tab ${showMiniPlayer ? "has-mini" : ""}`}
      style={{ gap: "18px" }}
    >
      <header className="apna-header">
        <BrandLogo variant="dark" height={28} />
        <span className="apna-sandbox-note">
          {isPrivateMode ? familyName : `${familyName} · Demo`}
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
          <h1 className="apna-heading">{hindi ? "यादें" : "Yaadein"}</h1>
          {!isPrivateMode && (
            <p className="apna-muted" style={{ fontSize: "12.5px", marginTop: "2px" }}>
              {hindi ? "डेमो · रीलोड तक सुरक्षित" : "Demo · Saved until refresh"}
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
            <span>{hindi ? "याद जोड़ें" : "Add a memory"}</span>
          </button>
        )}
      </div>

      {!isPrivateMode && <MemoryStudio key={familyName + viewerId} locale={locale} />}

      {isPrivateMode && (
        <div className="apna-callout" role="status" style={{ fontSize: "13.5px", lineHeight: 1.45 }}>
          {hindi
            ? "निजी परिवार के लिए स्थायी Yaadein संग्रह अभी इस सर्वर पर चालू नहीं है। आप 'घर' से सुरक्षित आवाज़ संदेश भेज सकते हैं।"
            : "Private Yaadein storage isn’t enabled on this server yet. You can continue sending private voice updates from Ghar."}
        </div>
      )}

      {onThisDay && (
        <section
          className="apna-callout"
          aria-label={hindi ? "आज के दिन" : "On this day"}
          style={{ display: "grid", gap: "10px" }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontWeight: 700, fontSize: "13px", color: "var(--primary)" }}>
              <Calendar size={15} />
              {hindi ? "आज के दिन" : "On this day"} · {onThisDay.confirmedDate?.slice(0, 4)}
            </span>
            <div style={{ display: "flex", gap: "10px" }}>
              <button
                type="button"
                className="apna-text-link"
                style={{ fontSize: "12.5px", minHeight: "32px" }}
                onClick={() => onHideForToday(onThisDay.id, todayKey)}
              >
                <EyeOff size={13} />
                {hindi ? "आज छुपाएँ" : "Hide for today"}
              </button>
            </div>
          </div>
          <button
            type="button"
            className="apna-person-row"
            style={{ padding: "4px 0", minHeight: "52px", background: "transparent" }}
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
            style={{ fontSize: "12px", color: "var(--ink-muted)", justifySelf: "start", minHeight: "28px" }}
            onClick={() => onOptOutResurface(onThisDay.id)}
          >
            {hindi ? "इसे फिर से न दिखाएँ" : "Don’t show this again"}
          </button>
        </section>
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
            placeholder={hindi ? "यादें, नाम या तारीख खोजें…" : "Search title, person, or date…"}
            aria-label={hindi ? "यादें खोजें" : "Search memories"}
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
              aria-label={hindi ? "खोज साफ़ करें" : "Clear search"}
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
        <article
          style={{
            background: "#fff",
            border: "1px solid var(--rule)",
            borderRadius: "20px",
            overflow: "hidden",
            boxShadow: "0 6px 20px rgba(32, 60, 50, 0.06)",
          }}
        >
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
                alt={featuredSample.title}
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
                {hindi ? "उदाहरण · काल्पनिक परिवार" : "Prepared sample · Fictional"}
              </p>
              <h2 className="apna-section-title" style={{ margin: 0, fontSize: "20px" }}>
                {featuredSample.title}
              </h2>
              <p className="apna-muted" style={{ fontSize: "13.5px", marginTop: "4px", lineHeight: 1.45 }}>
                {storyCaption ??
                  (hindi
                    ? "तस्वीर में जार दिखता है। मसाला कब डालना है, ये सिर्फ़ दादी जानती हैं।"
                    : "The photo shows the jar. Only Dadi knows when the masala goes in.")}
              </p>
            </div>
          </button>

          {showPickleSamples && (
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
              style={{ width: "auto", minHeight: "40px", padding: "0 12px", fontSize: "13px" }}
              onClick={() =>
                onStartCreate("photo", {
                  imageUrl: "/samples/mango-pickle-jar.jpg",
                  title: "Mango pickle jar",
                  locale,
                })
              }
            >
              <Camera size={15} />
              {hindi ? "यह तस्वीर परखें" : "Try this photo"}
            </button>
            <button
              type="button"
              className="apna-btn-secondary"
              style={{ width: "auto", minHeight: "40px", padding: "0 12px", fontSize: "13px" }}
              onClick={() =>
                onStartCreate("document", {
                  imageUrl: "/samples/handwritten-pickle-recipe.jpg",
                  title: "आम का अचार (recipe)",
                  locale: "hi-IN",
                })
              }
            >
              <FileText size={15} />
              {hindi ? "यह नुस्ख़ा पढ़ें" : "Try this recipe"}
            </button>
          </div>
          )}
        </article>
      )}

      {visible.length === 0 ? (
        <div className="apna-empty-card">
          <div className="apna-empty-icon-wrap" aria-hidden="true">
            <BookHeart size={36} strokeWidth={1.65} />
          </div>
          <h2 className="apna-empty-title">
            {searchQuery.trim()
              ? hindi
                ? "कोई मिलती-जुलती याद नहीं मिली।"
                : "No memories match your search."
              : hindi
                ? "कुछ आवाज़ें हमेशा के लिए रहनी चाहिए।"
                : "Some voices deserve to stay forever."}
          </h2>
          <p className="apna-empty-body">
            {searchQuery.trim()
              ? hindi
                ? "दूसरा शब्द आज़माएँ या खोज साफ़ करें।"
                : "Try another word or clear the search."
              : hindi
                ? "कोई पुरानी तस्वीर, आवाज़ या हाथ से लिखा पन्ना सहेजें।"
                : "Save a family photo, voice story, or handwritten page to keep it close."}
          </p>
          {!isPrivateMode && (
            <button
              type="button"
              className="apna-btn-primary"
              style={{ marginTop: "8px", maxWidth: "240px" }}
              onClick={() => (searchQuery.trim() ? setSearchQuery("") : setAddSheetOpen(true))}
            >
              {searchQuery.trim() ? (
                hindi ? "खोज साफ़ करें" : "Clear search"
              ) : (
                <>
                  <Plus size={18} />
                  {hindi ? "याद जोड़ें" : "Add a memory"}
                </>
              )}
            </button>
          )}
        </div>
      ) : (
        listItems.length > 0 && (
          <section aria-label={hindi ? "सहेजी गई यादें" : "Saved memories"}>
            <div className="apna-row-list">
              {listItems.map((memory) => (
                <button
                  key={memory.id}
                  type="button"
                  className="apna-person-row"
                  data-saathi-memory={memory.id}
                  onClick={() => onOpenMemory(memory)}
                >
                  {memory.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={memory.imageUrl}
                      alt={memory.title}
                      style={{
                        width: "52px",
                        height: "52px",
                        objectFit: "cover",
                        borderRadius: "12px",
                        flexShrink: 0,
                      }}
                    />
                  ) : (
                    <div
                      aria-hidden="true"
                      style={{
                        width: "52px",
                        height: "52px",
                        borderRadius: "12px",
                        background: "var(--accent-soft, #f3e8d2)",
                        display: "grid",
                        placeItems: "center",
                        flexShrink: 0,
                        color: "var(--primary)",
                      }}
                    >
                      {memory.kind === "document" ? <FileText size={22} /> : <Mic size={22} />}
                    </div>
                  )}
                  <div className="apna-person-body">
                    <div className="apna-person-head">
                      <p className="apna-person-name">{memory.title}</p>
                      {memory.confirmedDate && (
                        <span className="apna-person-time">{memory.confirmedDate}</span>
                      )}
                    </div>
                    <p className="apna-person-text">
                      {memory.storytellerName}
                      {memory.kind === "document"
                        ? hindi ? " · लिखा पन्ना" : " · Virasat page"
                        : memory.kind === "voice"
                          ? hindi ? " · आवाज़" : " · Voice story"
                          : ""}
                    </p>
                  </div>
                  <ChevronRight size={18} className="apna-chevron" />
                </button>
              ))}
            </div>
          </section>
        )
      )}

      <BottomSheet
        open={addSheetOpen}
        title={hindi ? "याद जोड़ें" : "Add a memory"}
        onClose={() => setAddSheetOpen(false)}
      >
        <p className="apna-muted" style={{ fontSize: "14px", margin: 0 }}>
          {hindi
            ? "चुनें कि आप क्या सहेजना चाहते हैं। कुछ भी अपने आप नहीं भेजा जाता।"
            : "Choose what to keep. Nothing is uploaded or analysed until you tap continue."}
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
              <p className="apna-person-name">{hindi ? "तस्वीर" : "Photo"}</p>
              <p className="apna-person-text">
                {hindi ? "तस्वीर के पीछे की कहानी लिखें या बोलें" : "Add a photo and tell the story behind it"}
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
              <p className="apna-person-name">{hindi ? "नुस्ख़ा या चिट्ठी (विरासत)" : "Recipe or letter (Virasat)"}</p>
              <p className="apna-person-text">
                {hindi ? "हाथ से लिखे पन्ने को पढ़ें, जाँचें और सहेजें" : "Read a handwritten page, check every word, and keep it"}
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
              <p className="apna-person-name">{hindi ? "आवाज़ की कहानी" : "Voice story"}</p>
              <p className="apna-person-text">
                {hindi ? "असली आवाज़ में कोई किस्सा सहेजें" : "Record or type a family story to keep in Yaadein"}
              </p>
            </div>
            <ChevronRight size={18} className="apna-chevron" />
          </button>
        </div>
      </BottomSheet>
    </div>
  );
}
