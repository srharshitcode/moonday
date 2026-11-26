"use client";

import Link from "next/link";
import { useState, useEffect, useCallback, useMemo } from "react";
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
  Sparkles,
  Search,
  Plus,
  Send,
  MessageCircleHeart,
  BookOpen,
  X,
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
  const [searchTerm, setSearchTerm] = useState("");
  const [mobileTab, setMobileTab] = useState<"notes" | "chat">("chat");
  const [chatDraft, setChatDraft] = useState<ChatPrefillDraft | null>(null);

  const fetchNotes = useCallback(async () => {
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
    fetchNotes();
  }, [fetchNotes]);

  const handleDelete = async (note: HusbandNoteItem) => {
    if (!window.confirm("Are you sure you want to delete this note?")) return;

    const nextNotes = notes.filter((n) => n.id !== note.id);
    setNotes(nextNotes);
    writeInstantCache("husband_notes_list", nextNotes);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      removeLocalNote(user.id, note.noteDate);
      if (note.id && !String(note.id).startsWith("local-")) {
        await supabase.from("husband_notes").delete().eq("id", note.id);
      }
    }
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
    <div className="animate-in fade-in duration-300 max-w-[1280px] mx-auto pb-12 text-ink space-y-5">
        
        {/* 1. REFINED EDITORIAL PAGE HEADER */}

      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 px-1">
        <div>
          <div className="inline-flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#a55f78] mb-1">
            <Sparkles className="w-3 h-3 text-[#d990a8]" strokeWidth={1.75} />
            <span>Personal Sanctuary • Partner Space</span>
          </div>
          <h1
            style={{
              fontFamily: "'Georgia', 'Cambria', 'Times New Roman', serif",
            }}
            className="text-[28px] sm:text-[32px] font-normal text-ink tracking-tight leading-tight"
          >
            Notes for Your <span className="italic font-semibold">Husband</span>
          </h1>
          <p className="inline-flex items-center gap-1.5 text-[12px] text-muted mt-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#a55f78] shrink-0" />
            <span>
              Your logged notes remain completely private until you explicitly
              share them in chat.
            </span>
          </p>
        </div>

        <Link
          href="/log"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#d990a8] hover:brightness-95 text-white text-[12.5px] font-bold transition-all shadow-2xs shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New Partner Note</span>
        </Link>
      </header>

      {/* MOBILE / TABLET TAB SWITCHER */}

      <div className="lg:hidden grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-white border border-line shadow-2xs">
        <button
          type="button"
          onClick={() => setMobileTab("chat")}
          className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-[12px] font-bold transition-all cursor-pointer ${
            mobileTab === "chat"
              ? "bg-[#fff0f3] text-[#a55f78] border border-[#f4c2c2]"
              : "text-muted hover:text-ink"
          }`}
        >
          <MessageCircleHeart className="w-4 h-4" />
          <span>Partner Chat</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileTab("notes")}
          className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-[12px] font-bold transition-all cursor-pointer ${
            mobileTab === "notes"
              ? "bg-[#fff0f3] text-[#a55f78] border border-[#f4c2c2]"
              : "text-muted hover:text-ink"
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>Private Notes ({notes.length})</span>
        </button>
      </div>

      {/* 2. UNIFIED ARCHITECTURAL TWO-PANE STUDIO */}

      <section className="bg-white border border-line rounded-[28px] shadow-soft overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 lg:divide-x divide-line lg:h-[calc(100vh-195px)] lg:min-h-[640px] lg:max-h-[860px]">
         
          {/* LEFT RAIL PRIVATE SAVED NOTES ARCHIVE */}
          
          <aside
            className={`lg:col-span-4 h-full bg-[#fcf9fa] flex flex-col overflow-hidden ${
              mobileTab === "chat" ? "hidden lg:flex" : "flex"
            }`}
          >
            <div className="px-5 py-4 border-b border-line/80 space-y-3 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#a55f78] block">
                    Private Archive
                  </span>
                  <h2
                    style={{
                      fontFamily:
                        "'Georgia', 'Cambria', 'Times New Roman', serif",
                    }}
                    className="text-[19px] font-normal text-ink leading-tight mt-0.5"
                  >
                    Saved Notes
                  </h2>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-white border border-line text-[11px] font-bold text-[#a55f78] tabular-nums">
                  {notes.length}
                </span>
              </div>

              {notes.length > 0 && (
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-2.5 pointer-events-none" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Filter private notes..."
                    className="w-full pl-9 pr-8 py-2 rounded-xl border border-line text-[12px] outline-none focus:border-[#d990a8]"
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => setSearchTerm("")}
                      aria-label="Clear filter"
                      className="absolute right-2.5 top-2.5 text-muted hover:text-ink cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {filteredNotes.length > 0 ? (
                filteredNotes.map((note) => (
                  <article
                    key={note.id || note.noteDate}
                    className="moonday-cv-card bg-white border border-line hover:border-[#d990a8] rounded-2xl p-4 shadow-2xs transition-all group"
                  >
                    <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-line/60">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-2 h-2 rounded-full bg-[#d990a8] shrink-0" />
                        <h3 className="text-[12.5px] font-bold text-ink truncate">
                          {formatSafeDate(note.noteDate, "MMM d, yyyy")}
                        </h3>
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <Link
                          href={`/log?date=${note.noteDate}`}
                          className="p-1.5 rounded-lg text-muted hover:text-[#a55f78] hover:bg-[#fff0f3] transition-colors"
                          title="Edit Note"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDelete(note)}
                          className="p-1.5 rounded-lg text-muted hover:text-red-500 hover:bg-red-50/70 transition-colors cursor-pointer"
                          title="Delete Note"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="text-[13px] text-ink/90 leading-relaxed whitespace-pre-wrap">
                      {note.content}
                    </p>

                    <div className="mt-3 pt-2.5 border-t border-line/50 flex items-center justify-between gap-2">
                      <span className="text-[10.5px] text-muted">
                        {formatSafeDate(note.noteDate, "EEEE")}
                      </span>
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
                ))
              ) : (
                <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center p-6 rounded-2xl bg-white border border-dashed border-line space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-[#fff0f3] border border-[#f4c2c2] flex items-center justify-center text-[#a55f78]">
                    <HeartHandshake className="w-4.5 h-4.5" />
                  </div>
                  <p className="text-[12.5px] text-muted max-w-[230px] leading-relaxed">
                    {notes.length === 0
                      ? 'No private partner notes yet. Log one anytime from "Log your MoonDay".'
                      : "No saved notes match your search."}
                  </p>
                  {notes.length === 0 && (
                    <Link
                      href="/log"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#d990a8] text-white text-[11.5px] font-bold"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Write First Note</span>
                    </Link>
                  )}
                </div>
              )}
            </div>
          </aside>

          {/* RIGHT STUDIO ROWS + COL COMBINE REAL-TIME PARTNER CHAT */}

          <div
            className={`lg:col-span-8 h-full overflow-hidden ${
              mobileTab === "notes" ? "hidden lg:block" : "block"
            }`}
          >
            <PartnerDispatchPanel
              prefillDraft={chatDraft}
              onConsumePrefill={() => setChatDraft(null)}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
