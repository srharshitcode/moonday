"use client";
import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createClient } from "@/utils/supabase/client";
import { readInstantCache, writeInstantCache } from "@/utils/sanctuaryCache";
import { format, isToday, isYesterday } from "date-fns";
import {
  AlertCircle,
  ArrowDown,
  Check,
  CheckCheck,
  Clock,
  Copy,
  CornerUpLeft,
  KeyRound,
  Loader2,
  MessageCircleHeart,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Type,
  UserPlus,
  X,
} from "lucide-react";
import PartnerRichTextEditor, {
  DEFAULT_DISPATCH_STYLE,
  DispatchStyleMeta,
  PartnerEditorHandle,
  RICH_PROSE_CLASSES,
  ensureDispatchFontLoaded,
  htmlToPlainText,
  normalizeFontId,
  resolveDispatchFontCss,
  resolveDispatchSizePx,
  sanitizeRichHtml,
} from "@/components/PartnerRichTextEditor";
export interface ChatPrefillDraft {
  bodyHtml: string;
  nonce: number;
}
interface PartnerIdentity {
  user_id: string;
  partner_code: string;
  display_name: string;
}
interface PartnerContact {
  partner_user_id: string;
  partner_code: string;
  partner_name: string;
}
interface PartnerMessageRow {
  id: string;
  sender_id: string;
  sender_name: string;
  sender_code: string;
  receiver_id: string;
  receiver_name: string;
  receiver_code: string;
  body_html: string;
  body_text: string;
  style_meta?: Partial<DispatchStyleMeta> | null;
  is_read: boolean;
  read_at?: string | null;
  deleted_by_sender?: boolean;
  deleted_by_receiver?: boolean;
  created_at: string;
  _optimistic?: boolean;
  _failed?: boolean;
}
interface CachedChatState {
  identity: PartnerIdentity | null;
  contacts: PartnerContact[];
  messages: PartnerMessageRow[];
}
interface PartnerDispatchPanelProps {
  prefillDraft?: ChatPrefillDraft | null;
  onConsumePrefill?: () => void;
  notesRailOpen?: boolean;
  onToggleNotesRail?: () => void;
  notesCount?: number;
}
const CHAT_CACHE_KEY = "partner_chat_state_v1";
const STYLE_PREF_KEY = "moonday_partner_chat_style_v1";
const SEND_MODE_KEY = "moonday_partner_enter_to_send_v1";
const TOOLBAR_PREF_KEY = "moonday_partner_toolbar_visible_v1";
const EDITOR_HEIGHT_KEY = "moonday_partner_editor_height_v1";
const INITIAL_FETCH_LIMIT = 80;
const OLDER_BATCH_LIMIT = 60;
const MIN_EDITOR_HEIGHT = 44;
const MAX_EDITOR_HEIGHT = 280;
const DEFAULT_DESKTOP_EDITOR_HEIGHT = 68;
const DEFAULT_MOBILE_EDITOR_HEIGHT = 46;
const MESSAGE_SELECT_COLS =
  "id, sender_id, sender_name, sender_code, receiver_id, receiver_name, receiver_code, body_html, body_text, style_meta, is_read, read_at, deleted_by_sender, deleted_by_receiver, created_at";
function formatClock(iso: string): string {
  try {
    return format(new Date(iso), "h:mm a");
  } catch {
    return "";
  }
}
function formatDayDivider(iso: string): string {
  try {
    const d = new Date(iso);
    if (isToday(d)) return "Today";
    if (isYesterday(d)) return "Yesterday";
    return format(d, "EEEE, MMM d");
  } catch {
    return "";
  }
}
function getInitials(name?: string): string {
  const clean = (name || "P").trim();
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}
function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
function shouldGroupWithPrevious(
  prev: PartnerMessageRow | undefined,
  curr: PartnerMessageRow,
): boolean {
  if (!prev) return false;
  if (prev.sender_id !== curr.sender_id) return false;
  const prevMs = new Date(prev.created_at).getTime();
  const currMs = new Date(curr.created_at).getTime();
  if (Number.isNaN(prevMs) || Number.isNaN(currMs)) return false;
  return currMs - prevMs <= 5 * 60 * 1000;
}
const ChatBubble = memo(function ChatBubble({
  msg,
  isMine,
  isGrouped,
  isCopied,
  onReply,
  onCopy,
  onRetry,
}: {
  msg: PartnerMessageRow;
  isMine: boolean;
  isGrouped: boolean;
  isCopied: boolean;
  onReply: (msg: PartnerMessageRow) => void;
  onCopy: (msg: PartnerMessageRow) => void;
  onRetry: (msg: PartnerMessageRow) => void;
}) {
  const msgFontCss = resolveDispatchFontCss(msg.style_meta?.fontId);
  const msgFontSize = resolveDispatchSizePx(msg.style_meta);
  const cleanHtml = useMemo(
    () => sanitizeRichHtml(msg.body_html),
    [msg.body_html],
  );
  return (
    <div
      style={{
        contentVisibility: "auto",
        containIntrinsicSize: "auto 68px",
      }}
      className={`flex flex-col ${isMine ? "items-end" : "items-start"} ${
        isGrouped ? "mt-1.5" : "mt-4"
      }`}
    >
      {/* Show sender label ONLY on first bubble of an incoming burst */}
      {!isGrouped && !isMine && (
        <span className="text-[11px] font-bold text-muted pl-1.5 mb-1 tracking-wide">
          {msg.sender_name}
        </span>
      )}
      <div
        className={`group relative flex items-end gap-1.5 max-w-[92%] sm:max-w-[78%] ${
          isMine ? "flex-row-reverse" : "flex-row"
        }`}
      >
        <article
          className={`rounded-[20px] border px-4 py-2.5 shadow-2xs transition-opacity min-w-[88px] ${
            isMine
              ? `bg-[#fff8fa] border-[#f4c2c2] ${
                  isGrouped ? "rounded-tr-md" : "rounded-br-md"
                }`
              : `bg-white border-line ${
                  isGrouped ? "rounded-tl-md" : "rounded-bl-md"
                }`
          } ${msg._optimistic && !msg._failed ? "opacity-80" : "opacity-100"} ${
            msg._failed ? "border-red-400/70" : ""
          }`}
        >
          <div
            style={{
              fontFamily: msgFontCss,
              fontSize: `${msgFontSize}px`,
            }}
            className={`moonday-chat-prose text-ink ${RICH_PROSE_CLASSES}`}
            dangerouslySetInnerHTML={{ __html: cleanHtml }}
          />
          <div className="mt-1.5 flex items-center justify-end gap-1.5 text-[10px] text-muted tabular-nums select-none">
            {msg._failed ? (
              <button
                type="button"
                onClick={() => onRetry(msg)}
                className="inline-flex items-center gap-1 text-red-500 hover:text-red-400 font-bold cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Failed • Retry</span>
              </button>
            ) : (
              <>
                <span>
                  {msg._optimistic ? "Sending" : formatClock(msg.created_at)}
                </span>
                {isMine && (
                  <span
                    className={
                      msg._optimistic
                        ? "text-muted"
                        : msg.is_read
                          ? "text-[#a55f78]"
                          : "text-muted"
                    }
                    title={
                      msg._optimistic
                        ? "Sending..."
                        : msg.is_read
                          ? "Read"
                          : "Delivered"
                    }
                  >
                    {msg._optimistic ? (
                      <Clock className="w-3 h-3" />
                    ) : msg.is_read ? (
                      <CheckCheck className="w-3.5 h-3.5" />
                    ) : (
                      <Check className="w-3.5 h-3.5" />
                    )}
                  </span>
                )}
              </>
            )}
          </div>
        </article>
        {/* Subtle Hover Quick Actions (Quote-Reply & Copy only — Delete removed) */}
        {!msg._optimistic && (
          <div className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0 mb-1">
            <button
              type="button"
              onClick={() => onReply(msg)}
              title="Quote & Reply"
              className="p-1.5 rounded-lg text-muted/70 hover:text-[#a55f78] hover:bg-white border border-transparent hover:border-line transition-colors cursor-pointer"
            >
              <CornerUpLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onCopy(msg)}
              title="Copy message"
              className="p-1.5 rounded-lg text-muted/70 hover:text-ink hover:bg-white border border-transparent hover:border-line transition-colors cursor-pointer"
            >
              {isCopied ? (
                <Check className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
});
export default function PartnerDispatchPanel({
  prefillDraft,
  onConsumePrefill,
  notesRailOpen,
  onToggleNotesRail,
  notesCount,
}: PartnerDispatchPanelProps) {
  const supabase = useMemo(() => createClient(), []);
  const [booting, setBooting] = useState(true);
  const [identity, setIdentity] = useState<PartnerIdentity | null>(null);
  const [contacts, setContacts] = useState<PartnerContact[]>([]);
  const [activePartnerId, setActivePartnerId] = useState<string | null>(null);
  const [messages, setMessages] = useState<PartnerMessageRow[]>([]);
  const [hasMoreHistory, setHasMoreHistory] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [realtimeStatus, setRealtimeStatus] = useState<"connecting" | "live">(
    "connecting",
  );
  // Header utilities
  const [showAddPartner, setShowAddPartner] = useState(false);
  const [partnerCodeInput, setPartnerCodeInput] = useState("");
  const [pairingLoading, setPairingLoading] = useState(false);
  const [pairingError, setPairingError] = useState("");
  const [copiedCode, setCopiedCode] = useState(false);
  const [showChatSearch, setShowChatSearch] = useState(false);
  const [chatSearch, setChatSearch] = useState("");
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  // Composer, resizable box height & reply state
  const editorRef = useRef<PartnerEditorHandle | null>(null);
  const [editorEmpty, setEditorEmpty] = useState(true);
  const [styleMeta, setStyleMeta] = useState<DispatchStyleMeta>(
    DEFAULT_DISPATCH_STYLE,
  );
  const [enterToSend, setEnterToSend] = useState(true);
  const [toolbarVisible, setToolbarVisible] = useState(false);
  const [editorHeightPx, setEditorHeightPx] = useState<number>(
    DEFAULT_DESKTOP_EDITOR_HEIGHT,
  );
  const [isDraggingResize, setIsDraggingResize] = useState(false);
  const [replyTarget, setReplyTarget] = useState<PartnerMessageRow | null>(
    null,
  );
  const [sendError, setSendError] = useState("");
  // Scroll & Jump-to-latest state
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const isNearBottomRef = useRef(true);
  const [showJumpButton, setShowJumpButton] = useState(false);
  const [pendingBelowCount, setPendingBelowCount] = useState(0);
  // Stable refs for zero-lag async sync
  const activePartnerRef = useRef<string | null>(null);
  const identityRef = useRef<PartnerIdentity | null>(null);
  const messagesRef = useRef<PartnerMessageRow[]>([]);
  const editorHeightRef = useRef<number>(DEFAULT_DESKTOP_EDITOR_HEIGHT);
  const syncedContactsSetRef = useRef<Set<string>>(new Set());
  const sendQueueRef = useRef<Promise<void>>(Promise.resolve());
  const readTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    activePartnerRef.current = activePartnerId;
  }, [activePartnerId]);
  useEffect(() => {
    identityRef.current = identity;
  }, [identity]);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);
  useEffect(() => {
    editorHeightRef.current = editorHeightPx;
  }, [editorHeightPx]);
  // Hydrate saved preferences cleanly (mobile defaults to collapsed toolbar & compact box)
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (!active || typeof window === "undefined") return;
      const isDesktop = window.innerWidth >= 768;
      try {
        const savedStyle = localStorage.getItem(STYLE_PREF_KEY);
        if (savedStyle) {
          const parsed = JSON.parse(savedStyle) as Partial<DispatchStyleMeta>;
          const nextFont = normalizeFontId(parsed.fontId);
          const nextSize =
            parsed.sizePreset === "sm" ||
            parsed.sizePreset === "md" ||
            parsed.sizePreset === "lg" ||
            parsed.sizePreset === "xl"
              ? parsed.sizePreset
              : "md";
          ensureDispatchFontLoaded(nextFont);
          setStyleMeta({ fontId: nextFont, sizePreset: nextSize });
        }
        const savedSendMode = localStorage.getItem(SEND_MODE_KEY);
        if (savedSendMode === "0") setEnterToSend(false);
        const savedToolbar = localStorage.getItem(TOOLBAR_PREF_KEY);
        if (isDesktop) {
          setToolbarVisible(savedToolbar !== "0");
        } else {
          // Always start mobile clean so messages + composer are both immediately visible
          setToolbarVisible(false);
        }
        const savedHeight = Number(localStorage.getItem(EDITOR_HEIGHT_KEY));
        if (
          isDesktop &&
          Number.isFinite(savedHeight) &&
          savedHeight >= MIN_EDITOR_HEIGHT &&
          savedHeight <= MAX_EDITOR_HEIGHT
        ) {
          setEditorHeightPx(savedHeight);
        } else {
          setEditorHeightPx(
            isDesktop
              ? DEFAULT_DESKTOP_EDITOR_HEIGHT
              : DEFAULT_MOBILE_EDITOR_HEIGHT,
          );
        }
      } catch {
        setToolbarVisible(isDesktop);
        setEditorHeightPx(
          isDesktop
            ? DEFAULT_DESKTOP_EDITOR_HEIGHT
            : DEFAULT_MOBILE_EDITOR_HEIGHT,
        );
      }
    });
    return () => {
      active = false;
    };
  }, []);
  const handleStyleMetaChange = useCallback((next: DispatchStyleMeta) => {
    setStyleMeta(next);
    try {
      localStorage.setItem(STYLE_PREF_KEY, JSON.stringify(next));
    } catch {}
  }, []);
  const toggleEnterToSend = useCallback(() => {
    setEnterToSend((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SEND_MODE_KEY, next ? "1" : "0");
      } catch {}
      return next;
    });
  }, []);
  const toggleToolbarVisible = useCallback(() => {
    setToolbarVisible((prev) => {
      const next = !prev;
      if (typeof window !== "undefined" && window.innerWidth >= 768) {
        try {
          localStorage.setItem(TOOLBAR_PREF_KEY, next ? "1" : "0");
        } catch {}
      }
      return next;
    });
  }, []);
  // Drag handle for resizing chat message box smoothly (mouse & touch)
  const handleResizePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      const startY = e.clientY;
      const startHeight = editorHeightRef.current;
      const isDesktop =
        typeof window !== "undefined" ? window.innerWidth >= 768 : true;
      const maxAllowed = isDesktop ? MAX_EDITOR_HEIGHT : 170;
      setIsDraggingResize(true);
      document.body.style.userSelect = "none";
      document.body.style.cursor = "ns-resize";
      let latestHeight = startHeight;
      const onPointerMove = (moveEvt: PointerEvent) => {
        const delta = startY - moveEvt.clientY;
        latestHeight = Math.max(
          MIN_EDITOR_HEIGHT,
          Math.min(maxAllowed, Math.round(startHeight + delta)),
        );
        setEditorHeightPx(latestHeight);
      };
      const onPointerUp = () => {
        setIsDraggingResize(false);
        document.body.style.userSelect = "";
        document.body.style.cursor = "";
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
        window.removeEventListener("pointercancel", onPointerUp);
        if (isDesktop) {
          try {
            localStorage.setItem(EDITOR_HEIGHT_KEY, String(latestHeight));
          } catch {}
        }
      };
      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerUp);
      window.addEventListener("pointercancel", onPointerUp);
    },
    [],
  );
  const handleResetEditorHeight = useCallback(() => {
    const isDesktop =
      typeof window !== "undefined" ? window.innerWidth >= 768 : true;
    const defaultH = isDesktop
      ? DEFAULT_DESKTOP_EDITOR_HEIGHT
      : DEFAULT_MOBILE_EDITOR_HEIGHT;
    setEditorHeightPx(defaultH);
    if (isDesktop) {
      try {
        localStorage.setItem(EDITOR_HEIGHT_KEY, String(defaultH));
      } catch {}
    }
  }, []);
  // Persist chat cache safely (latest 80 confirmed messages)
  const persistChatCache = useCallback(
    (
      nextIdentity: PartnerIdentity | null,
      nextContacts: PartnerContact[],
      nextMessages: PartnerMessageRow[],
    ) => {
      if (!nextIdentity) return;
      const confirmed = nextMessages.filter((m) => !m._optimistic).slice(-80);
      writeInstantCache<CachedChatState>(CHAT_CACHE_KEY, {
        identity: nextIdentity,
        contacts: nextContacts,
        messages: confirmed,
      });
    },
    [],
  );
  // Handle prefill draft from Saved Notes rail
  useEffect(() => {
    if (!prefillDraft) return;
    const t = window.setTimeout(() => {
      editorRef.current?.setHtml(prefillDraft.bodyHtml);
      editorRef.current?.focus();
      setSendError("");
      onConsumePrefill?.();
    }, 0);
    return () => window.clearTimeout(t);
  }, [prefillDraft, onConsumePrefill]);
  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior });
    } else {
      threadEndRef.current?.scrollIntoView({ behavior, block: "end" });
    }
    isNearBottomRef.current = true;
    setShowJumpButton(false);
    setPendingBelowCount(0);
  }, []);
  const markThreadRead = useCallback(
    async (partnerId: string) => {
      const me = identityRef.current;
      if (!me || !partnerId) return;
      setMessages((prev) =>
        prev.map((m) =>
          m.sender_id === partnerId &&
          m.receiver_id === me.user_id &&
          !m.is_read
            ? { ...m, is_read: true, read_at: new Date().toISOString() }
            : m,
        ),
      );
      try {
        await supabase.rpc("mark_partner_messages_read", {
          p_partner_id: partnerId,
        });
      } catch {}
    },
    [supabase],
  );
  // Delta catch-up sync: fetches ONLY rows newer than our newest confirmed message
  const syncDeltaMessages = useCallback(async () => {
    const me = identityRef.current;
    if (!me?.user_id) return;
    const confirmed = messagesRef.current.filter((m) => !m._optimistic);
    const latestCreatedAt = confirmed[confirmed.length - 1]?.created_at;
    try {
      let query = supabase
        .from("partner_messages")
        .select(MESSAGE_SELECT_COLS)
        .or(`sender_id.eq.${me.user_id},receiver_id.eq.${me.user_id}`);
      if (latestCreatedAt) {
        query = query
          .gt("created_at", latestCreatedAt)
          .order("created_at", { ascending: true })
          .limit(80);
      } else {
        query = query
          .order("created_at", { ascending: false })
          .limit(INITIAL_FETCH_LIMIT);
      }
      const { data } = await query;
      if (!Array.isArray(data) || data.length === 0) return;
      const rawList = latestCreatedAt
        ? (data as PartnerMessageRow[])
        : [...(data as PartnerMessageRow[])].reverse();
      const visible = rawList.filter((m) =>
        m.sender_id === me.user_id
          ? !m.deleted_by_sender
          : !m.deleted_by_receiver,
      );
      if (visible.length === 0) return;
      visible.forEach((m) => {
        if (m.style_meta?.fontId) ensureDispatchFontLoaded(m.style_meta.fontId);
      });
      setMessages((prev) => {
        const existingIds = new Set(prev.map((m) => m.id));
        const toAdd = visible.filter((m) => !existingIds.has(m.id));
        if (toAdd.length === 0) return prev;
        const cleaned = prev.filter(
          (m) =>
            !(
              m._optimistic &&
              toAdd.some(
                (inc) =>
                  inc.sender_id === m.sender_id &&
                  inc.receiver_id === m.receiver_id &&
                  inc.body_text === m.body_text,
              )
            ),
        );
        return [...cleaned, ...toAdd].sort((a, b) =>
          a.created_at.localeCompare(b.created_at),
        );
      });
    } catch {}
  }, [supabase]);
  // Initial load: Instant cache paint + parallel Supabase refresh (latest 80 messages)
  useEffect(() => {
    let mounted = true;
    async function initChat() {
      await Promise.resolve();
      if (!mounted) return;
      const cached = readInstantCache<CachedChatState>(CHAT_CACHE_KEY);
      if (cached?.identity) {
        setIdentity(cached.identity);
        setContacts(cached.contacts || []);
        const cachedMsgs = cached.messages || [];
        cachedMsgs.forEach((m) => {
          if (m.style_meta?.fontId) {
            ensureDispatchFontLoaded(m.style_meta.fontId);
          }
        });
        setMessages(cachedMsgs);
        if (cached.contacts?.length > 0) {
          setActivePartnerId(cached.contacts[0].partner_user_id);
          setShowAddPartner(false);
        }
        setBooting(false);
      }
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user || !mounted) {
          if (mounted) setBooting(false);
          return;
        }
        const { data: profile } = await supabase
          .from("profiles")
          .select("display_name")
          .eq("id", user.id)
          .maybeSingle();
        const resolvedName =
          profile?.display_name?.trim() ||
          user.user_metadata?.display_name ||
          user.user_metadata?.full_name ||
          user.email?.split("@")[0] ||
          "Sanctuary Member";
        const [identityRes, contactsRes, messagesRes] = await Promise.all([
          supabase.rpc("ensure_partner_identity", {
            p_display_name: resolvedName,
          }),
          supabase
            .from("partner_contacts")
            .select("partner_user_id, partner_code, partner_name")
            .eq("owner_id", user.id)
            .order("updated_at", { ascending: false }),
          supabase
            .from("partner_messages")
            .select(MESSAGE_SELECT_COLS)
            .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
            .order("created_at", { ascending: false })
            .limit(INITIAL_FETCH_LIMIT),
        ]);
        if (!mounted) return;
        const idRow = Array.isArray(identityRes.data)
          ? identityRes.data[0]
          : identityRes.data;
        const nextIdentity = (idRow as PartnerIdentity | null) || null;
        if (nextIdentity) setIdentity(nextIdentity);
        const rawDesc = (messagesRes.data || []) as PartnerMessageRow[];
        setHasMoreHistory(rawDesc.length >= INITIAL_FETCH_LIMIT);
        const loadedMessages = [...rawDesc]
          .reverse()
          .filter((m) =>
            m.sender_id === user.id
              ? !m.deleted_by_sender
              : !m.deleted_by_receiver,
          );
        loadedMessages.forEach((m) => {
          if (m.style_meta?.fontId) {
            ensureDispatchFontLoaded(m.style_meta.fontId);
          }
        });
        setMessages(loadedMessages);
        const contactMap = new Map<string, PartnerContact>();
        for (const c of (contactsRes.data || []) as PartnerContact[]) {
          contactMap.set(c.partner_user_id, c);
        }
        for (let i = loadedMessages.length - 1; i >= 0; i--) {
          const m = loadedMessages[i];
          const isMeSender = m.sender_id === user.id;
          const otherId = isMeSender ? m.receiver_id : m.sender_id;
          if (!contactMap.has(otherId)) {
            contactMap.set(otherId, {
              partner_user_id: otherId,
              partner_code: isMeSender ? m.receiver_code : m.sender_code,
              partner_name: isMeSender ? m.receiver_name : m.sender_name,
            });
          }
        }
        const mergedContacts = Array.from(contactMap.values());
        setContacts(mergedContacts);
        if (mergedContacts.length > 0) {
          setActivePartnerId((prev) =>
            prev && mergedContacts.some((c) => c.partner_user_id === prev)
              ? prev
              : mergedContacts[0].partner_user_id,
          );
          setShowAddPartner(false);
        } else {
          setShowAddPartner(true);
        }
        persistChatCache(nextIdentity, mergedContacts, loadedMessages);
      } catch (err) {
        console.error("Partner chat init error:", err);
      } finally {
        if (mounted) setBooting(false);
      }
    }
    void initChat();
    return () => {
      mounted = false;
    };
  }, [supabase, persistChatCache]);
  // Low-latency Realtime subscription + reconnect / tab-focus catch-up
  useEffect(() => {
    if (!identity?.user_id) return;
    const myId = identity.user_id;
    const handleChange = (payload: {
      eventType: string;
      new: Record<string, unknown>;
      old: Record<string, unknown>;
    }) => {
      if (payload.eventType === "INSERT" && payload.new) {
        const incoming = payload.new as unknown as PartnerMessageRow;
        const hiddenForMe =
          incoming.sender_id === myId
            ? Boolean(incoming.deleted_by_sender)
            : Boolean(incoming.deleted_by_receiver);
        if (hiddenForMe) return;
        if (incoming.style_meta?.fontId) {
          ensureDispatchFontLoaded(incoming.style_meta.fontId);
        }
        let wasNew = false;
        setMessages((prev) => {
          if (prev.some((m) => m.id === incoming.id)) return prev;
          wasNew = true;
          const cleaned = prev.filter(
            (m) =>
              !(
                m._optimistic &&
                m.sender_id === incoming.sender_id &&
                m.receiver_id === incoming.receiver_id &&
                m.body_text === incoming.body_text
              ),
          );
          return [...cleaned, incoming];
        });
        const isFromOther = incoming.sender_id !== myId;
        const otherId = isFromOther ? incoming.sender_id : incoming.receiver_id;
        const otherCode = isFromOther
          ? incoming.sender_code
          : incoming.receiver_code;
        const otherName = isFromOther
          ? incoming.sender_name
          : incoming.receiver_name;
        setContacts((prev) => {
          if (prev.some((c) => c.partner_user_id === otherId)) return prev;
          return [
            {
              partner_user_id: otherId,
              partner_code: otherCode,
              partner_name: otherName,
            },
            ...prev,
          ];
        });
        if (!activePartnerRef.current) {
          setActivePartnerId(otherId);
          setShowAddPartner(false);
        }
        if (wasNew && activePartnerRef.current === otherId) {
          if (isNearBottomRef.current) {
            window.requestAnimationFrame(() => scrollToBottom("smooth"));
          } else if (isFromOther) {
            setPendingBelowCount((c) => c + 1);
            setShowJumpButton(true);
          }
          if (isFromOther) {
            void markThreadRead(otherId);
          }
        }
      } else if (payload.eventType === "UPDATE" && payload.new) {
        const updated = payload.new as unknown as PartnerMessageRow;
        const hiddenForMe =
          updated.sender_id === myId
            ? Boolean(updated.deleted_by_sender)
            : Boolean(updated.deleted_by_receiver);
        setMessages((prev) =>
          hiddenForMe
            ? prev.filter((m) => m.id !== updated.id)
            : prev.map((m) => (m.id === updated.id ? updated : m)),
        );
      } else if (payload.eventType === "DELETE" && payload.old?.id) {
        const deletedId = String(payload.old.id);
        setMessages((prev) => prev.filter((m) => m.id !== deletedId));
      }
    };
    const channel = supabase
      .channel(`moonday-partner-chat-${myId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "partner_messages",
          filter: `receiver_id=eq.${myId}`,
        },
        handleChange,
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "partner_messages",
          filter: `sender_id=eq.${myId}`,
        },
        handleChange,
      )
      .subscribe((status) => {
        const isLive = status === "SUBSCRIBED";
        setRealtimeStatus(isLive ? "live" : "connecting");
        if (isLive) {
          void syncDeltaMessages();
        }
      });
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void syncDeltaMessages();
      }
    };
    const handleOnline = () => {
      void syncDeltaMessages();
    };
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("online", handleOnline);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("online", handleOnline);
      supabase.removeChannel(channel);
    };
  }, [
    identity?.user_id,
    supabase,
    markThreadRead,
    scrollToBottom,
    syncDeltaMessages,
  ]);
  // Keep instant cache synced when confirmed messages/contacts change
  useEffect(() => {
    if (!identity) return;
    const t = window.setTimeout(() => {
      persistChatCache(identity, contacts, messages);
    }, 400);
    return () => window.clearTimeout(t);
  }, [identity, contacts, messages, persistChatCache]);
  // Debounced read receipt sync
  useEffect(() => {
    if (!activePartnerId || !identity?.user_id) return;
    const hasUnread = messages.some(
      (m) =>
        m.sender_id === activePartnerId &&
        m.receiver_id === identity.user_id &&
        !m.is_read,
    );
    if (!hasUnread) return;
    if (readTimerRef.current) clearTimeout(readTimerRef.current);
    readTimerRef.current = setTimeout(() => {
      void markThreadRead(activePartnerId);
    }, 250);
    return () => {
      if (readTimerRef.current) clearTimeout(readTimerRef.current);
    };
  }, [activePartnerId, identity?.user_id, messages, markThreadRead]);
  const activePartner = useMemo(
    () => contacts.find((c) => c.partner_user_id === activePartnerId) || null,
    [contacts, activePartnerId],
  );
  const threadMessages = useMemo(() => {
    if (!activePartnerId || !identity?.user_id) return [];
    const myId = identity.user_id;
    const q = chatSearch.trim().toLowerCase();
    return messages.filter((m) => {
      const inThread =
        (m.sender_id === myId && m.receiver_id === activePartnerId) ||
        (m.sender_id === activePartnerId && m.receiver_id === myId);
      if (!inThread) return false;
      if (!q) return true;
      return (
        m.body_text.toLowerCase().includes(q) ||
        m.sender_name.toLowerCase().includes(q)
      );
    });
  }, [messages, activePartnerId, identity, chatSearch]);
  // Snap to bottom when switching partner or initial load completes
  useEffect(() => {
    if (booting || !activePartnerId) return;
    const id = window.requestAnimationFrame(() => scrollToBottom("auto"));
    return () => window.cancelAnimationFrame(id);
  }, [activePartnerId, booting, scrollToBottom]);
  const unreadByPartner = useMemo(() => {
    const counts: Record<string, number> = {};
    if (!identity?.user_id) return counts;
    for (const m of messages) {
      if (m.receiver_id === identity.user_id && !m.is_read) {
        counts[m.sender_id] = (counts[m.sender_id] || 0) + 1;
      }
    }
    return counts;
  }, [messages, identity]);
  const handleThreadScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distFromBottom < 140;
    isNearBottomRef.current = nearBottom;
    if (nearBottom) {
      setShowJumpButton(false);
      setPendingBelowCount(0);
    } else if (distFromBottom > 240) {
      setShowJumpButton(true);
    }
  }, []);
  const handleLoadOlderMessages = useCallback(async () => {
    const me = identityRef.current;
    if (!me?.user_id || loadingOlder || !hasMoreHistory) return;
    const confirmed = messagesRef.current.filter((m) => !m._optimistic);
    const oldest = confirmed[0];
    if (!oldest?.created_at) return;
    setLoadingOlder(true);
    const container = scrollContainerRef.current;
    const prevScrollHeight = container?.scrollHeight || 0;
    try {
      const { data } = await supabase
        .from("partner_messages")
        .select(MESSAGE_SELECT_COLS)
        .or(`sender_id.eq.${me.user_id},receiver_id.eq.${me.user_id}`)
        .lt("created_at", oldest.created_at)
        .order("created_at", { ascending: false })
        .limit(OLDER_BATCH_LIMIT);
      const rawDesc = (data || []) as PartnerMessageRow[];
      setHasMoreHistory(rawDesc.length >= OLDER_BATCH_LIMIT);
      const olderVisible = [...rawDesc]
        .reverse()
        .filter((m) =>
          m.sender_id === me.user_id
            ? !m.deleted_by_sender
            : !m.deleted_by_receiver,
        );
      olderVisible.forEach((m) => {
        if (m.style_meta?.fontId) ensureDispatchFontLoaded(m.style_meta.fontId);
      });
      if (olderVisible.length > 0) {
        setMessages((prev) => {
          const existingIds = new Set(prev.map((m) => m.id));
          const uniqueOlder = olderVisible.filter((m) => !existingIds.has(m.id));
          return [...uniqueOlder, ...prev];
        });
        window.requestAnimationFrame(() => {
          if (container) {
            const delta = container.scrollHeight - prevScrollHeight;
            container.scrollTop += delta;
          }
        });
      }
    } catch (err) {
      console.error("Load older messages failed:", err);
    } finally {
      setLoadingOlder(false);
    }
  }, [supabase, loadingOlder, hasMoreHistory]);
  const handleCopyCode = async () => {
    if (!identity?.partner_code) return;
    try {
      await navigator.clipboard.writeText(identity.partner_code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {}
  };
  const handlePairPartner = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = partnerCodeInput.trim();
    if (!clean || !identity) return;
    setPairingLoading(true);
    setPairingError("");
    try {
      const { data, error } = await supabase.rpc("resolve_partner_by_code", {
        p_code: clean,
      });
      if (error) {
        setPairingError("Unable to verify code right now. Please try again.");
        return;
      }
      const found = Array.isArray(data) ? data[0] : data;
      if (!found) {
        setPairingError(
          "No account found for that exact code (codes are case-sensitive).",
        );
        return;
      }
      if (found.is_self) {
        setPairingError(
          "That is your own code—share it with your partner and paste theirs here.",
        );
        return;
      }
      const nextContact: PartnerContact = {
        partner_user_id: found.user_id,
        partner_code: found.partner_code,
        partner_name: found.display_name,
      };
      await supabase.from("partner_contacts").upsert(
        {
          owner_id: identity.user_id,
          partner_user_id: nextContact.partner_user_id,
          partner_code: nextContact.partner_code,
          partner_name: nextContact.partner_name,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "owner_id,partner_user_id" },
      );
      syncedContactsSetRef.current.add(nextContact.partner_user_id);
      setContacts((prev) => [
        nextContact,
        ...prev.filter(
          (c) => c.partner_user_id !== nextContact.partner_user_id,
        ),
      ]);
      setActivePartnerId(nextContact.partner_user_id);
      setPartnerCodeInput("");
      setShowAddPartner(false);
    } catch {
      setPairingError("Connection error while pairing. Please try again.");
    } finally {
      setPairingLoading(false);
    }
  };
  const dispatchMessageToDb = useCallback(
    (
      tempId: string,
      me: PartnerIdentity,
      partner: PartnerContact,
      sanitizedHtml: string,
      plainText: string,
      meta: DispatchStyleMeta,
    ) => {
      sendQueueRef.current = sendQueueRef.current.then(async () => {
        try {
          const { data, error } = await supabase
            .from("partner_messages")
            .insert({
              sender_id: me.user_id,
              sender_name: me.display_name,
              sender_code: me.partner_code,
              receiver_id: partner.partner_user_id,
              receiver_name: partner.partner_name,
              receiver_code: partner.partner_code,
              body_html: sanitizedHtml,
              body_text: plainText,
              style_meta: meta,
            })
            .select(MESSAGE_SELECT_COLS)
            .single();
          if (error || !data) throw error || new Error("Insert failed");
          const saved = data as PartnerMessageRow;
          setMessages((prev) => {
            if (prev.some((m) => m.id === saved.id)) {
              return prev.filter((m) => m.id !== tempId);
            }
            return prev.map((m) => (m.id === tempId ? saved : m));
          });
          if (!syncedContactsSetRef.current.has(partner.partner_user_id)) {
            syncedContactsSetRef.current.add(partner.partner_user_id);
            supabase
              .from("partner_contacts")
              .upsert(
                {
                  owner_id: me.user_id,
                  partner_user_id: partner.partner_user_id,
                  partner_code: partner.partner_code,
                  partner_name: partner.partner_name,
                  updated_at: new Date().toISOString(),
                },
                { onConflict: "owner_id,partner_user_id" },
              )
              .then(
                () => {},
                () => {},
              );
          }
        } catch {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempId ? { ...m, _failed: true } : m,
            ),
          );
          setSendError("A message failed to send — click Retry on the bubble.");
        }
      });
    },
    [supabase],
  );
  const handleSend = useCallback(() => {
    const me = identityRef.current;
    if (!me || !activePartner) return;
    const rawHtml = editorRef.current?.getHtml() || "";
    const cleanedBodyHtml = sanitizeRichHtml(rawHtml);
    const corePlainText = htmlToPlainText(cleanedBodyHtml);
    if (!corePlainText) return;
    let finalHtml = cleanedBodyHtml;
    let finalPlain = corePlainText;
    if (replyTarget) {
      const snippet =
        replyTarget.body_text.length > 110
          ? `${replyTarget.body_text.slice(0, 110).trim()}…`
          : replyTarget.body_text;
      const quoteBlock = `<blockquote><strong>${escapeHtml(
        replyTarget.sender_name,
      )}:</strong> ${escapeHtml(snippet)}</blockquote>`;
      finalHtml = sanitizeRichHtml(`${quoteBlock}${cleanedBodyHtml}`);
      finalPlain = `${replyTarget.sender_name}: ${snippet} ${corePlainText}`;
    }
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const snapshotMeta: DispatchStyleMeta = { ...styleMeta };
    const optimisticMsg: PartnerMessageRow = {
      id: tempId,
      sender_id: me.user_id,
      sender_name: me.display_name,
      sender_code: me.partner_code,
      receiver_id: activePartner.partner_user_id,
      receiver_name: activePartner.partner_name,
      receiver_code: activePartner.partner_code,
      body_html: finalHtml,
      body_text: finalPlain,
      style_meta: snapshotMeta,
      is_read: false,
      created_at: new Date().toISOString(),
      _optimistic: true,
    };
    setSendError("");
    setReplyTarget(null);
    setMessages((prev) => [...prev, optimisticMsg]);
    editorRef.current?.clear();
    editorRef.current?.focus();
    window.requestAnimationFrame(() => scrollToBottom("smooth"));
    dispatchMessageToDb(
      tempId,
      me,
      activePartner,
      finalHtml,
      finalPlain,
      snapshotMeta,
    );
  }, [
    activePartner,
    replyTarget,
    styleMeta,
    scrollToBottom,
    dispatchMessageToDb,
  ]);
  const handleRetryMessage = useCallback(
    (msg: PartnerMessageRow) => {
      const me = identityRef.current;
      if (!me || !activePartner) return;
      setSendError("");
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, _failed: false } : m)),
      );
      dispatchMessageToDb(
        msg.id,
        me,
        activePartner,
        msg.body_html,
        msg.body_text,
        {
          fontId: normalizeFontId(msg.style_meta?.fontId),
          sizePreset: msg.style_meta?.sizePreset || "md",
        },
      );
    },
    [activePartner, dispatchMessageToDb],
  );
  const handleReplyMessage = useCallback((msg: PartnerMessageRow) => {
    setReplyTarget(msg);
    editorRef.current?.focus();
  }, []);
  const handleCopyMessage = useCallback(async (msg: PartnerMessageRow) => {
    try {
      await navigator.clipboard.writeText(msg.body_text);
      setCopiedMsgId(msg.id);
      setTimeout(() => setCopiedMsgId(null), 1600);
    } catch {}
  }, []);
  if (booting) {
    return (
      <div className="h-full bg-white flex flex-col items-center justify-center gap-3 p-8">
        <Loader2 className="w-6 h-6 animate-spin text-[#d990a8]" />
        <p className="text-[12px] font-semibold text-muted">
          Connecting partner chat...
        </p>
      </div>
    );
  }
  return (
    <div className="h-full min-h-0 bg-white flex flex-col overflow-hidden">
      {/* 1. COMPACT, HIGH-CLARITY CHAT HEADER */}
      <div className="px-3.5 sm:px-5 py-2.5 sm:py-3 bg-white border-b border-line/80 space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          {/* Left: Expand Notes Button (Desktop) + Active Partner Info */}
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            {onToggleNotesRail && !notesRailOpen && (
              <button
                type="button"
                onClick={onToggleNotesRail}
                title="Show Saved Notes sidebar"
                className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-[#fcf9fa] border border-line hover:border-[#d990a8] text-muted hover:text-[#a55f78] text-[11px] font-bold transition-colors cursor-pointer shrink-0"
              >
                <PanelLeftOpen className="w-3.5 h-3.5" />
                <span>
                  Notes{typeof notesCount === "number" ? ` (${notesCount})` : ""}
                </span>
              </button>
            )}
            <div className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#fff0f3] border border-[#f4c2c2] flex items-center justify-center text-[#a55f78] font-bold text-[12px] shrink-0">
              {activePartner ? (
                <span>{getInitials(activePartner.partner_name)}</span>
              ) : (
                <MessageCircleHeart className="w-4 h-4" />
              )}
              <span
                title={
                  realtimeStatus === "live"
                    ? "Real-time sync connected"
                    : "Connecting..."
                }
                className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-[#1f171b] ${
                  realtimeStatus === "live" ? "bg-emerald-500" : "bg-amber-400"
                }`}
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h2
                  style={{
                    fontFamily:
                      "'Georgia', 'Cambria', 'Times New Roman', serif",
                  }}
                  className="text-[16px] sm:text-[18px] font-normal text-ink leading-tight truncate"
                >
                  {activePartner ? activePartner.partner_name : "Partner Chat"}
                </h2>
                {activePartner && (
                  <code className="hidden xl:inline-block px-1.5 py-0.5 rounded-md bg-[#fcf9fa] border border-line text-[10px] font-mono font-bold text-[#a55f78]">
                    {activePartner.partner_code}
                  </code>
                )}
              </div>
              <p className="text-[10.5px] text-muted leading-none mt-0.5 truncate">
                {activePartner
                  ? realtimeStatus === "live"
                    ? "Live encrypted thread"
                    : "Reconnecting..."
                  : "Pair a code to message"}
              </p>
            </div>
          </div>
          {/* Right: Search + Pair + Responsive Code Copy Pill */}
          <div className="flex items-center gap-1.5 shrink-0">
            {activePartner && (
              <button
                type="button"
                onClick={() => {
                  setShowChatSearch((prev) => {
                    if (prev) setChatSearch("");
                    return !prev;
                  });
                }}
                title="Search messages"
                className={`w-8 h-8 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                  showChatSearch
                    ? "bg-[#fff0f3] border-[#f4c2c2] text-[#a55f78]"
                    : "bg-[#fcf9fa] border-line text-muted hover:text-ink hover:border-[#d990a8]"
                }`}
              >
                <Search className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setShowAddPartner((prev) => !prev);
                setPairingError("");
              }}
              title={
                contacts.length > 0 ? "Pair another partner" : "Pair partner code"
              }
              className={`inline-flex items-center gap-1 px-2 sm:px-2.5 h-8 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                showAddPartner
                  ? "bg-[#fff0f3] text-[#a55f78] border-[#f4c2c2]"
                  : "bg-[#fcf9fa] text-[#a55f78] border-line hover:border-[#d990a8]"
              }`}
            >
              {showAddPartner ? (
                <X className="w-3.5 h-3.5" />
              ) : (
                <UserPlus className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
                {showAddPartner ? "Close" : "Pair"}
              </span>
            </button>
            <div className="flex items-center gap-1.5 pl-2 pr-1 py-1 rounded-xl bg-[#fff8fa] border border-[#f4c2c2]">
              <KeyRound className="w-3 h-3 text-[#a55f78] shrink-0 hidden sm:block" />
              <code className="hidden sm:block text-[11px] font-mono font-bold text-[#a55f78] select-all max-w-[130px] truncate">
                {identity?.partner_code || "..."}
              </code>
              <button
                type="button"
                onClick={handleCopyCode}
                disabled={!identity?.partner_code}
                title={`Copy your code: ${identity?.partner_code || ""}`}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10.5px] font-bold transition-all cursor-pointer shrink-0 ${
                  copiedCode
                    ? "bg-[#a55f78] text-white"
                    : "bg-white border border-line text-[#a55f78] hover:border-[#d990a8]"
                }`}
              >
                {copiedCode ? (
                  <Check className="w-3 h-3" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
                <span>{copiedCode ? "Copied" : "Code"}</span>
              </button>
            </div>
          </div>
        </div>
        {/* Multi-Partner Switcher (only shown when > 1 paired partner) */}
        {contacts.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-line/60 pb-0.5 no-scrollbar">
            {contacts.map((c) => {
              const isSelected = c.partner_user_id === activePartnerId;
              const unread = unreadByPartner[c.partner_user_id] || 0;
              return (
                <button
                  key={c.partner_user_id}
                  type="button"
                  onClick={() => {
                    setActivePartnerId(c.partner_user_id);
                    setShowAddPartner(false);
                    setReplyTarget(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer shrink-0 ${
                    isSelected
                      ? "bg-[#a55f78] text-white border-[#a55f78] shadow-2xs"
                      : "bg-[#fcf9fa] text-ink border-line hover:border-[#d990a8]"
                  }`}
                >
                  <span>{c.partner_name}</span>
                  {unread > 0 && (
                    <span
                      className={`px-1.5 rounded-full text-[10px] font-extrabold ${
                        isSelected
                          ? "bg-white text-[#a55f78]"
                          : "bg-[#d990a8] text-white"
                      }`}
                    >
                      {unread}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
        {/* Slide-down Search Bar */}
        {showChatSearch && activePartner && (
          <div className="relative animate-in fade-in duration-150">
            <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              autoFocus
              value={chatSearch}
              onChange={(e) => setChatSearch(e.target.value)}
              placeholder={`Search messages with ${activePartner.partner_name}...`}
              className="w-full pl-9 pr-16 py-1.5 rounded-xl bg-[#fcf9fa] border border-line text-[12px] outline-none focus:border-[#d990a8]"
            />
            {chatSearch && (
              <div className="absolute right-2.5 top-1.5 flex items-center gap-1.5">
                <span className="text-[10.5px] font-bold text-muted tabular-nums">
                  {threadMessages.length}
                </span>
                <button
                  type="button"
                  onClick={() => setChatSearch("")}
                  aria-label="Clear message search"
                  className="text-muted hover:text-ink cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}
        {/* Slide-down Code Pairing Bar */}
        {showAddPartner && (
          <form
            onSubmit={handlePairPartner}
            className="p-2.5 rounded-2xl bg-[#fcf9fa] border border-line space-y-2 animate-in fade-in duration-150"
          >
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={partnerCodeInput}
                onChange={(e) => setPartnerCodeInput(e.target.value)}
                placeholder="Paste partner's unique code (e.g. MD-8k!Q4#mR9$xP)"
                autoComplete="off"
                spellCheck={false}
                className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-line text-[12px] font-mono outline-none focus:border-[#d990a8]"
              />
              <button
                type="submit"
                disabled={pairingLoading || !partnerCodeInput.trim()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#d990a8] hover:brightness-95 text-white text-[12px] font-bold transition-all cursor-pointer disabled:opacity-50 shrink-0"
              >
                {pairingLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                <span>Connect</span>
              </button>
            </div>
            {pairingError && (
              <p className="text-[11px] font-semibold text-red-500 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{pairingError}</span>
              </p>
            )}
          </form>
        )}
      </div>
      {/* 2. SPACIOUS, EASY-TO-READ MESSAGE STREAM */}
      <div className="relative flex-1 min-h-0 bg-[#fcf9fa] overflow-hidden">
        <div
          ref={scrollContainerRef}
          onScroll={handleThreadScroll}
          className="h-full overflow-y-auto px-3.5 sm:px-6 py-3.5 notes-scroll"
        >
          {!activePartner ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-6">
              <div className="w-12 h-12 rounded-2xl bg-[#fff0f3] border border-[#f4c2c2] flex items-center justify-center text-[#a55f78] mb-3">
                <Sparkles className="w-5 h-5" />
              </div>
              <h3
                style={{
                  fontFamily: "'Georgia', 'Cambria', 'Times New Roman', serif",
                }}
                className="text-[19px] text-ink italic"
              >
                Your Private Partner Channel
              </h3>
              <p className="text-[12.5px] text-muted max-w-[330px] mt-1.5 leading-relaxed">
                Copy your unique code above and share it with your partner, or
                click <strong className="text-ink">Pair</strong> to exchange
                rich-text messages in real time.
              </p>
            </div>
          ) : threadMessages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-6">
              <div className="w-11 h-11 rounded-2xl bg-white border border-line flex items-center justify-center text-[#a55f78] mb-3">
                <MessageCircleHeart className="w-5 h-5" />
              </div>
              <p
                style={{
                  fontFamily: "'Georgia', 'Cambria', 'Times New Roman', serif",
                }}
                className="text-[18px] text-ink italic"
              >
                {chatSearch
                  ? "No matching messages"
                  : `Connected with ${activePartner.partner_name}`}
              </p>
              <p className="text-[12px] text-muted mt-1 max-w-[310px] leading-relaxed">
                {chatSearch ? (
                  "Try a different keyword or clear the search filter."
                ) : (
                  <>
                    Write your first message below, or click{" "}
                    <strong className="text-ink">Send to Chat</strong> on any
                    saved note in the left panel.
                  </>
                )}
              </p>
            </div>
          ) : (
            <div className="max-w-[820px] mx-auto pb-2">
              {hasMoreHistory && !chatSearch && (
                <div className="flex justify-center pb-3">
                  <button
                    type="button"
                    disabled={loadingOlder}
                    onClick={() => void handleLoadOlderMessages()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-line hover:border-[#d990a8] text-[11px] font-bold text-muted hover:text-[#a55f78] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {loadingOlder ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3 h-3" />
                    )}
                    <span>
                      {loadingOlder
                        ? "Loading earlier..."
                        : "Load earlier messages"}
                    </span>
                  </button>
                </div>
              )}
              {threadMessages.map((msg, idx) => {
                const isMine = msg.sender_id === identity?.user_id;
                const prevMsg = idx > 0 ? threadMessages[idx - 1] : undefined;
                const currentDayLabel = formatDayDivider(msg.created_at);
                const prevDayLabel = prevMsg
                  ? formatDayDivider(prevMsg.created_at)
                  : "";
                const showDatePill = currentDayLabel !== prevDayLabel;
                const isGrouped =
                  !showDatePill && shouldGroupWithPrevious(prevMsg, msg);
                return (
                  <React.Fragment key={msg.id}>
                    {showDatePill && currentDayLabel && (
                      <div className="flex items-center justify-center gap-3 my-3.5">
                        <span className="h-px flex-1 bg-line/60 max-w-[90px]" />
                        <span className="px-3 py-0.5 rounded-full bg-white border border-line text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
                          {currentDayLabel}
                        </span>
                        <span className="h-px flex-1 bg-line/60 max-w-[90px]" />
                      </div>
                    )}
                    <ChatBubble
                      msg={msg}
                      isMine={isMine}
                      isGrouped={isGrouped}
                      isCopied={copiedMsgId === msg.id}
                      onReply={handleReplyMessage}
                      onCopy={handleCopyMessage}
                      onRetry={handleRetryMessage}
                    />
                  </React.Fragment>
                );
              })}
              <div ref={threadEndRef} />
            </div>
          )}
        </div>
        {/* Floating Jump-to-Latest Pill */}
        {showJumpButton && (
          <button
            type="button"
            onClick={() => scrollToBottom("smooth")}
            className="absolute bottom-3 right-4 z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#d990a8] text-[#a55f78] text-[11px] font-bold shadow-md hover:bg-[#fff0f3] transition-all cursor-pointer animate-in fade-in zoom-in-95 duration-150"
          >
            <ArrowDown className="w-3.5 h-3.5" />
            <span>
              {pendingBelowCount > 0 ? `${pendingBelowCount} new` : "Latest"}
            </span>
          </button>
        )}
      </div>
      {/* 3. DRAG-RESIZABLE RICH-TEXT COMPOSER DOCK */}
      <div className="bg-white border-t border-line shrink-0">
        {/* Ergonomic Top Drag Handle (drag up/down to resize, double-click to reset) */}
        <div
          role="separator"
          aria-orientation="horizontal"
          aria-label="Drag to resize message box"
          title="Drag up or down to resize message box (double-click to reset)"
          onPointerDown={handleResizePointerDown}
          onDoubleClick={handleResetEditorHeight}
          className="group flex items-center justify-center py-2 cursor-ns-resize touch-none select-none hover:bg-[#fcf9fa] transition-colors"
        >
          <span
            className={`h-1 rounded-full transition-all ${
              isDraggingResize
                ? "w-16 bg-[#a55f78]"
                : "w-11 bg-[#d990a8]/55 group-hover:w-14 group-hover:bg-[#a55f78]"
            }`}
          />
        </div>
        <div className="px-3.5 sm:px-5 pt-2 pb-3 sm:pb-3.5 space-y-2">
          {/* Active Quote-Reply Preview Banner */}
          {replyTarget && (
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[#fff8fa] border border-[#f4c2c2] text-[11.5px] animate-in fade-in duration-150">
              <div className="flex items-center gap-2 min-w-0">
                <CornerUpLeft className="w-3.5 h-3.5 text-[#a55f78] shrink-0" />
                <div className="min-w-0 truncate">
                  <span className="font-bold text-[#a55f78] mr-1.5">
                    Replying to {replyTarget.sender_name}:
                  </span>
                  <span className="text-muted">{replyTarget.body_text}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReplyTarget(null)}
                aria-label="Cancel reply"
                className="p-1 text-muted hover:text-ink cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          <PartnerRichTextEditor
            ref={editorRef}
            styleMeta={styleMeta}
            onStyleMetaChange={handleStyleMetaChange}
            onEmptyChange={setEditorEmpty}
            onSubmitShortcut={handleSend}
            enterToSend={enterToSend}
            toolbarVisible={toolbarVisible}
            onToggleToolbar={toggleToolbarVisible}
            editorHeightPx={editorHeightPx}
            disabled={!activePartner}
            placeholder={
              activePartner
                ? `Message ${activePartner.partner_name}...`
                : "Pair a partner code above to unlock messaging..."
            }
            sendButtonSlot={
              <button
                type="button"
                disabled={!activePartner || editorEmpty}
                onClick={handleSend}
                title={enterToSend ? "Send (Enter)" : "Send (Ctrl+Enter)"}
                className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 h-9 rounded-xl bg-[#d990a8] hover:brightness-95 text-white text-[12px] font-bold shadow-2xs transition-all active:scale-[0.98] cursor-pointer disabled:opacity-40"
              >
                <Send className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Send</span>
              </button>
            }
          />
          {sendError && (
            <p className="text-[11px] font-semibold text-red-500 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{sendError}</span>
            </p>
          )}
          {/* Footer Options Below Chat Box (Intact & Cleanly Spaced) */}
          <div className="flex items-center justify-between gap-2 text-[10.5px] text-muted px-0.5 pt-0.5">
            <div className="flex items-center gap-1.5 min-w-0 truncate">
              {activePartner ? (
                <span className="truncate">
                  <span className="hidden sm:inline">Sending as </span>
                  <strong className="text-ink">{identity?.display_name}</strong>
                </span>
              ) : (
                <span className="truncate">Private code-to-code chat</span>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleToolbarVisible}
                className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-muted hover:text-[#a55f78] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Type className="w-3 h-3 shrink-0" />
                <span>{toolbarVisible ? "Hide Format" : "Format"}</span>
              </button>
              <span className="opacity-40">•</span>
              <button
                type="button"
                onClick={toggleEnterToSend}
                title="Switch keyboard send shortcut"
                className="text-[10.5px] font-semibold text-muted hover:text-[#a55f78] transition-colors cursor-pointer whitespace-nowrap"
              >
                {enterToSend ? (
                  <>
                    <span className="sm:hidden">Enter: send</span>
                    <span className="hidden sm:inline">
                      Enter to send • Shift+Enter newline
                    </span>
                  </>
                ) : (
                  <span>Ctrl+Enter to send</span>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}