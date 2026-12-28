"use client";
import Link from "next/link";
import {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import { createClient } from "@/utils/supabase/client";
import { readInstantCache, writeInstantCache } from "@/utils/sanctuaryCache";
import SanctuaryLoading from "@/app/(app)/loading";
import PartnerDispatchPanel, {
  ChatPrefillDraft,
} from "@/components/PartnerDispatchPanel";
import { format, parseISO } from "date-fns";
import {
  HeartHandshake,
  ShieldCheck,
  Trash2,
  Pencil,
  Search,
  Plus,
  Send,
  MessageCircleHeart,
  BookOpen,
  X,
  Copy,
  Check,
  PanelLeftClose,
} from "lucide-react";
interface HusbandNoteItem {
  id: string;
  noteDate: string;
  content: string;
}
const LOCAL_NOTES_KEY = "moonday_partner_notes";
function getLocalNotesMap(userId: string): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(`${LOCAL_NOTES_KEY}_${userId}`);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}
function removeLocalNote(userId: string, dateStr: string) {
  if (typeof window === "undefined") return;
  try {
    const map = getLocalNotesMap(userId);
    delete map[dateStr];
    localStorage.setItem(`${LOCAL_NOTES_KEY}_${userId}`, JSON.stringify(map));
  } catch {}
}
function formatSafeDate(dateStr: string, pattern: string): string {
  try {
    const parsed = parseISO(dateStr);
    if (Number.isNaN(parsed.getTime())) return dateStr;
    return format(parsed, pattern);
  } catch {
    return dateStr;
  }
}
function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
export default function HusbandNotesPage() {
  const supabase = useMemo(() => createClient(), []);
  const [notes, setNotes] = useState<HusbandNoteItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeUserId, setActiveUserId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [mobileTab, setMobileTab] = useState<"notes" | "chat">("chat");
  const [notesRailOpen, setNotesRailOpen] = useState(true);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [copiedNoteId, setCopiedNoteId] = useState<string | null>(null);
  const [chatDraft, setChatDraft] = useState<ChatPrefillDraft | null>(null);
  const [viewportStyle, setViewportStyle] = useState<React.CSSProperties>({
    height: "calc(100dvh - 132px)",
  });
  const shellRef = useRef<HTMLDivElement | null>(null);
  // Scoped non-scrollable viewport lock + pink background purge (cleaned up on route exit)
  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.classList.add("moonday-notes-locked");
    document.body.classList.add("moonday-notes-locked");
    const styleId = "moonday-notes-viewport-lock-style";
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    styleEl.innerHTML = `
      html.moonday-notes-locked,
      body.moonday-notes-locked {
        overflow: hidden !important;
        height: 100dvh !important;
      }
      body.moonday-notes-locked main {
        overflow: hidden !important;
        padding-top: 8px !important;
        padding-bottom: 8px !important;
      }
      /* Eliminate any unwanted pink fill on editable box & message blocks without breaking dark mode */
      html body.moonday-notes-locked .moonday-chat-editor-box,
      html body.moonday-notes-locked .moonday-chat-editor-box:hover,
      html body.moonday-notes-locked .moonday-chat-editor-box:focus,
      html body.moonday-notes-locked .moonday-chat-editor-box:active,
      html body.moonday-notes-locked .moonday-chat-editor-box p,
      html body.moonday-notes-locked .moonday-chat-editor-box div,
      html body.moonday-notes-locked .moonday-chat-prose,
      html body.moonday-notes-locked .moonday-chat-prose > p,
      html body.moonday-notes-locked .moonday-chat-prose > div,
      html body.moonday-notes-locked .moonday-chat-prose ul,
      html body.moonday-notes-locked .moonday-chat-prose ol,
      html body.moonday-notes-locked .moonday-chat-prose li {
        background: transparent !important;
        background-color: transparent !important;
        background-image: none !important;
      }
      .no-scrollbar {
        scrollbar-width: none;
        -ms-overflow-style: none;
      }
      .no-scrollbar::-webkit-scrollbar {
        display: none;
      }
      .notes-scroll {
        scrollbar-width: thin;
        scrollbar-color: rgba(217, 144, 168, 0.34) transparent;
      }
      .notes-scroll::-webkit-scrollbar {
        width: 5px;
        height: 5px;
      }
      .notes-scroll::-webkit-scrollbar-track {
        background: transparent;
      }
      .notes-scroll::-webkit-scrollbar-thumb {
        background: rgba(217, 144, 168, 0.34);
        border-radius: 9999px;
      }
      .notes-scroll::-webkit-scrollbar-thumb:hover {
        background: rgba(217, 144, 168, 0.56);
      }
    `;
    return () => {
      document.documentElement.classList.remove("moonday-notes-locked");
      document.body.classList.remove("moonday-notes-locked");
      const el = document.getElementById(styleId);
      if (el) el.remove();
    };
  }, []);
  // Dynamically lock container height using visualViewport so mobile keyboard never hides messages
  useEffect(() => {
    if (typeof window === "undefined") return;
    const recalcHeight = () => {
      const el = shellRef.current;
      if (!el) return;
      const top = Math.max(0, Math.round(el.getBoundingClientRect().top));
      const isDesktop = window.innerWidth >= 768;
      const vvHeight = window.visualViewport?.height || window.innerHeight;
      const keyboardOpen = !isDesktop && window.innerHeight - vvHeight > 120;
      // Clears desktop copyright badge (48px), mobile bottom nav + badge (112px), or shrinks smoothly above keyboard (8px)
      const bottomReserve = isDesktop ? 58 : keyboardOpen ? 8 : 116;
      const nextHeight = Math.max(300, Math.round(vvHeight - top - bottomReserve));
      setViewportStyle({ height: `${nextHeight}px` });
    };
    const rafId = window.requestAnimationFrame(recalcHeight);
    const header = document.querySelector("header");
    const ro =
      header && typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(recalcHeight)
        : null;
    if (ro && header) ro.observe(header);
    window.addEventListener("resize", recalcHeight);
    window.visualViewport?.addEventListener("resize", recalcHeight);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener("resize", recalcHeight);
      window.visualViewport?.removeEventListener("resize", recalcHeight);
    };
  }, [loading]);
  const fetchNotes = useCallback(async () => {
    await Promise.resolve();
    const cached = readInstantCache<HusbandNoteItem[]>("husband_notes_list");
    if (cached) {
      setNotes(cached);
      setLoading(false);
    }
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }
      setActiveUserId(user.id);
      const { data } = await supabase
        .from("husband_notes")
        .select("*")
        .eq("user_id", user.id);
      const localMap = getLocalNotesMap(user.id);
      const mergedByDate = new Map<string, HusbandNoteItem>();
      if (Array.isArray(data)) {
        data.forEach((row: Record<string, unknown>) => {
          const d = String(
            row.date ||
              row.entry_date ||
              row.log_date ||
              (row.created_at ? String(row.created_at).slice(0, 10) : ""),
          );
          const content = String(row.content || row.note || "").trim();
          if (d && content) {
            mergedByDate.set(d, {
              id: String(row.id || `db-${d}`),
              noteDate: d,
              content,
            });
          }
        });
      }
      Object.entries(localMap).forEach(([dateStr, content]) => {
        const trimmed = (content || "").trim();
        if (trimmed && !mergedByDate.has(dateStr)) {
          mergedByDate.set(dateStr, {
            id: `local-${dateStr}`,
            noteDate: dateStr,
            content: trimmed,
          });
        } else if (trimmed && mergedByDate.has(dateStr)) {
          const existing = mergedByDate.get(dateStr)!;
          mergedByDate.set(dateStr, { ...existing, content: trimmed });
        }
      });
      const sorted = Array.from(mergedByDate.values()).sort((a, b) =>
        b.noteDate.localeCompare(a.noteDate),
      );
      setNotes(sorted);
      writeInstantCache("husband_notes_list", sorted);
    } catch (err) {
      console.error("Failed to fetch partner notes:", err);
    } finally {
      setLoading(false);
    }
  }, [supabase]);
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void fetchNotes();
    });
    return () => {
      active = false;
    };
  }, [fetchNotes]);
  // Live Realtime sync for Saved Notes
  useEffect(() => {
    if (!activeUserId) return;
    const channel = supabase
      .channel(`moonday-husband-notes-${activeUserId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "husband_notes",
          filter: `user_id=eq.${activeUserId}`,
        },
        () => {
          void fetchNotes();
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeUserId, supabase, fetchNotes]);
  const handleDelete = async (note: HusbandNoteItem) => {
    if (!window.confirm("Are you sure you want to delete this note?")) return;
    const snapshot = notes;
    const nextNotes = notes.filter((n) => n.id !== note.id);
    setNotes(nextNotes);
    writeInstantCache("husband_notes_list", nextNotes);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        removeLocalNote(user.id, note.noteDate);
        if (note.id && !String(note.id).startsWith("local-")) {
          const { error } = await supabase
            .from("husband_notes")
            .delete()
            .eq("id", note.id);
          if (error) throw error;
        }
      }
    } catch {
      setNotes(snapshot);
      writeInstantCache("husband_notes_list", snapshot);
    }
  };
  const handleCopyNote = async (note: HusbandNoteItem) => {
    try {
      await navigator.clipboard.writeText(note.content);
      setCopiedNoteId(note.id);
      setTimeout(() => setCopiedNoteId(null), 1600);
    } catch {}
  };
  const handleShareToChat = (note: HusbandNoteItem) => {
    const htmlParagraphs = note.content
      .split(/\n+/)
      .map((line) => `<p>${escapeHtml(line)}</p>`)
      .join("");
    setChatDraft({
      bodyHtml: htmlParagraphs,
      nonce: Date.now(),
    });
    setMobileTab("chat");
  };
  const filteredNotes = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) =>
        n.content.toLowerCase().includes(q) ||
        formatSafeDate(n.noteDate, "EEEE, MMMM d, yyyy")
          .toLowerCase()
          .includes(q),
    );
  }, [notes, searchTerm]);
  if (loading) {
    return <SanctuaryLoading />;
  }
  return (
    <div
      ref={shellRef}
      style={viewportStyle}
      className="animate-in fade-in duration-200 max-w-[1320px] mx-auto text-ink flex flex-col gap-2 overflow-hidden"
    >
      {/* 1. DESKTOP STUDIO HEADER */}
      <header className="hidden lg:flex shrink-0 items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-3 min-w-0">
          <h1
            style={{
              fontFamily: "'Georgia', 'Cambria', 'Times New Roman', serif",
            }}
            className="text-[22px] font-normal text-ink tracking-tight leading-none truncate"
          >
            Notes for Your{" "}
            <span className="italic font-semibold text-[#a55f78]">Husband</span>
          </h1>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-line text-[11px] font-medium text-muted shrink-0">
            <ShieldCheck className="w-3.5 h-3.5 text-[#a55f78] shrink-0" />
            <span>Private until shared in chat</span>
          </span>
        </div>
        <Link
          href="/log"
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#d990a8] hover:brightness-95 text-white text-[12px] font-bold transition-all shadow-2xs shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Note</span>
        </Link>
      </header>
      {/* 1B. ULTRA-COMPACT MOBILE BAR (SAVES ~56px FOR SIMULTANEOUS READING + TYPING) */}
      <div className="lg:hidden shrink-0 flex items-center gap-1.5">
        <div className="flex-1 grid grid-cols-2 gap-1 p-1 rounded-2xl bg-white border border-line shadow-2xs">
          <button
            type="button"
            onClick={() => setMobileTab("chat")}
            className={`flex items-center justify-center gap-1.5 py-1.5 rounded-xl text-[11.5px] font-bold transition-all cursor-pointer ${
              mobileTab === "chat"
                ? "bg-[#fff0f3] text-[#a55f78] border border-[#f4c2c2]"
                : "text-muted hover:text-ink"
            }`}
          >
            <MessageCircleHeart className="w-3.5 h-3.5" />
            <span>Chat</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab("notes")}
            className={`flex items-center justify-center gap-1.5 py-1.5 rounded-xl text-[11.5px] font-bold transition-all cursor-pointer ${
              mobileTab === "notes"
                ? "bg-[#fff0f3] text-[#a55f78] border border-[#f4c2c2]"
                : "text-muted hover:text-ink"
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Notes ({notes.length})</span>
          </button>
        </div>
        <Link
          href="/log"
          title="New Private Note"
          className="inline-flex items-center justify-center gap-1 px-3 h-[38px] rounded-2xl bg-[#d990a8] hover:brightness-95 text-white text-[11.5px] font-bold transition-all shadow-2xs shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Note</span>
        </Link>
      </div>
      {/* 2. VIEWPORT-LOCKED TWO-PANE STUDIO */}
      <section className="flex-1 min-h-0 bg-white border border-line rounded-[22px] sm:rounded-[24px] shadow-soft overflow-hidden flex">
        {/* LEFT RAIL: PRIVATE SAVED NOTES ARCHIVE */}
        <aside
          className={`h-full min-h-0 bg-[#fcf9fa] border-r border-line flex-col overflow-hidden transition-all duration-200 ${
            mobileTab === "chat"
              ? notesRailOpen
                ? "hidden lg:flex lg:w-[320px] xl:w-[350px] shrink-0"
                : "hidden"
              : "flex w-full lg:w-[320px] xl:w-[350px] shrink-0"
          }`}
        >
          <div className="px-4 py-3 border-b border-line/80 space-y-2.5 shrink-0 bg-[#fcf9fa]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-[#fff0f3] border border-[#f4c2c2] flex items-center justify-center text-[#a55f78] shrink-0">
                  <BookOpen className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <span className="text-[9.5px] font-extrabold uppercase tracking-[0.16em] text-[#a55f78] block leading-none">
                    Private Archive
                  </span>
                  <h2
                    style={{
                      fontFamily:
                        "'Georgia', 'Cambria', 'Times New Roman', serif",
                    }}
                    className="text-[16px] font-normal text-ink leading-tight mt-0.5 truncate"
                  >
                    Saved Notes
                  </h2>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="px-2 py-0.5 rounded-full bg-white border border-line text-[10.5px] font-bold text-[#a55f78] tabular-nums">
                  {notes.length}
                </span>
                <button
                  type="button"
                  onClick={() => setNotesRailOpen(false)}
                  title="Collapse Saved Notes sidebar"
                  className="hidden lg:flex w-7 h-7 rounded-lg items-center justify-center text-muted hover:text-ink hover:bg-white border border-transparent hover:border-line transition-colors cursor-pointer"
                >
                  <PanelLeftClose className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            {notes.length > 0 && (
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-2.5 pointer-events-none" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Filter saved notes..."
                  className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-white border border-line text-[12px] outline-none focus:border-[#d990a8] transition-colors"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm("")}
                    aria-label="Clear filter"
                    className="absolute right-2.5 top-2 text-muted hover:text-ink cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-2.5 notes-scroll">
            {filteredNotes.length > 0 ? (
              filteredNotes.map((note) => {
                const isLong = note.content.length > 180;
                const isExpanded = Boolean(expandedIds[note.id]);
                return (
                  <article
                    key={note.id || note.noteDate}
                    style={{
                      contentVisibility: "auto",
                      containIntrinsicSize: "auto 120px",
                    }}
                    className="bg-white border border-line hover:border-[#d990a8] rounded-2xl p-3.5 shadow-2xs hover:shadow-soft transition-all group"
                  >
                    <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-line/60">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-2 h-2 rounded-full bg-[#d990a8] shrink-0" />
                        <h3 className="text-[12px] font-bold text-ink truncate">
                          {formatSafeDate(note.noteDate, "MMM d, yyyy")}
                        </h3>
                        <span className="text-[10.5px] text-muted hidden sm:inline">
                          • {formatSafeDate(note.noteDate, "EEE")}
                        </span>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleCopyNote(note)}
                          className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-[#fcf9fa] transition-colors cursor-pointer"
                          title="Copy Note"
                        >
                          {copiedNoteId === note.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <Link
                          href={`/log?date=${note.noteDate}`}
                          className="p-1.5 rounded-lg text-muted hover:text-[#a55f78] hover:bg-[#fff0f3] transition-colors"
                          title="Edit Note"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => void handleDelete(note)}
                          className="p-1.5 rounded-lg text-muted hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
                          title="Delete Note"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p
                      className={`text-[13px] text-ink/90 leading-[1.6] whitespace-pre-wrap break-words [overflow-wrap:anywhere] ${
                        isLong && !isExpanded ? "line-clamp-4" : ""
                      }`}
                    >
                      {note.content}
                    </p>
                    <div className="mt-2.5 pt-2 border-t border-line/50 flex items-center justify-between gap-2">
                      {isLong ? (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedIds((prev) => ({
                              ...prev,
                              [note.id]: !prev[note.id],
                            }))
                          }
                          className="text-[11px] font-bold text-muted hover:text-[#a55f78] cursor-pointer"
                        >
                          {isExpanded ? "Show less" : "Read more"}
                        </button>
                      ) : (
                        <span className="text-[10.5px] text-muted">
                          {formatSafeDate(note.noteDate, "EEEE")}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleShareToChat(note)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#fff0f3] border border-[#f4c2c2] text-[11px] font-bold text-[#a55f78] hover:brightness-95 transition-all cursor-pointer"
                      >
                        <Send className="w-3 h-3" />
                        <span>Send to Chat</span>
                      </button>
                    </div>
                  </article>
                );
              })
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center p-5 rounded-2xl bg-white border border-dashed border-line space-y-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#fff0f3] border border-[#f4c2c2] flex items-center justify-center text-[#a55f78]">
                  <HeartHandshake className="w-4 h-4" />
                </div>
                <p className="text-[12px] text-muted max-w-[220px] leading-relaxed">
                  {notes.length === 0
                    ? 'No private partner notes yet. Log one anytime from "Log your MoonDay".'
                    : "No saved notes match your search."}
                </p>
                {notes.length === 0 && (
                  <Link
                    href="/log"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#d990a8] text-white text-[11.5px] font-bold"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Write First Note</span>
                  </Link>
                )}
              </div>
            )}
          </div>
        </aside>
        {/* RIGHT PANE: REAL-TIME PARTNER CHAT */}
        <div
          className={`flex-1 min-w-0 h-full min-h-0 overflow-hidden ${
            mobileTab === "notes" ? "hidden lg:block" : "block"
          }`}
        >
          <PartnerDispatchPanel
            prefillDraft={chatDraft}
            onConsumePrefill={() => setChatDraft(null)}
            notesRailOpen={notesRailOpen}
            onToggleNotesRail={() => setNotesRailOpen((v) => !v)}
            notesCount={notes.length}
          />
        </div>
      </section>
    </div>
  );
}