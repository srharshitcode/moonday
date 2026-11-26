"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createClient } from "@/utils/supabase/client";
import { format, isToday, isYesterday } from "date-fns";
import {
  AlertCircle,
  Check,
  CheckCheck,
  Copy,
  KeyRound,
  Loader2,
  MessageCircleHeart,
  Plus,
  Send,
  Sparkles,
  Trash2,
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
}

interface PartnerDispatchPanelProps {
  prefillDraft?: ChatPrefillDraft | null;
  onConsumePrefill?: () => void;
}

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

export default function PartnerDispatchPanel({
  prefillDraft,
  onConsumePrefill,
}: PartnerDispatchPanelProps) {
  const supabase = useMemo(() => createClient(), []);

  const [booting, setBooting] = useState(true);
  const [identity, setIdentity] = useState<PartnerIdentity | null>(null);
  const [contacts, setContacts] = useState<PartnerContact[]>([]);
  const [activePartnerId, setActivePartnerId] = useState<string | null>(null);
  const [messages, setMessages] = useState<PartnerMessageRow[]>([]);
  const [realtimeStatus, setRealtimeStatus] = useState<"connecting" | "live">(
    "connecting",
  );

  // Pairing bar
  const [showAddPartner, setShowAddPartner] = useState(false);
  const [partnerCodeInput, setPartnerCodeInput] = useState("");
  const [pairingLoading, setPairingLoading] = useState(false);
  const [pairingError, setPairingError] = useState("");
  const [copiedCode, setCopiedCode] = useState(false);

  // Composer
  const editorRef = useRef<PartnerEditorHandle | null>(null);
  const [editorEmpty, setEditorEmpty] = useState(true);
  const [styleMeta, setStyleMeta] = useState<DispatchStyleMeta>(
    DEFAULT_DISPATCH_STYLE,
  );
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");

  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const activePartnerRef = useRef<string | null>(null);
  const identityRef = useRef<PartnerIdentity | null>(null);

  useEffect(() => {
    activePartnerRef.current = activePartnerId;
  }, [activePartnerId]);

  useEffect(() => {
    identityRef.current = identity;
  }, [identity]);


  useEffect(() => {
    if (!prefillDraft) return;
    editorRef.current?.setHtml(prefillDraft.bodyHtml);
    setSendError("");
    onConsumePrefill?.();
  }, [prefillDraft, onConsumePrefill]);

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

  // Initial load: Identity (unique code), contacts, and messages

  useEffect(() => {
    let mounted = true;

    async function initChat() {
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
            .select(
              "id, sender_id, sender_name, sender_code, receiver_id, receiver_name, receiver_code, body_html, body_text, style_meta, is_read, read_at, deleted_by_sender, deleted_by_receiver, created_at",
            )
            .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
            .order("created_at", { ascending: true })
            .limit(200),
        ]);

        if (!mounted) return;

        const idRow = Array.isArray(identityRes.data)
          ? identityRes.data[0]
          : identityRes.data;
        if (idRow) setIdentity(idRow as PartnerIdentity);

        const loadedMessages = (
          (messagesRes.data || []) as PartnerMessageRow[]
        ).filter((m) =>
          m.sender_id === user.id
            ? !m.deleted_by_sender
            : !m.deleted_by_receiver,
        );

        // Preload any extended fonts used in existing messages

        loadedMessages.forEach((m) => {
          if (m.style_meta?.fontId)
            ensureDispatchFontLoaded(m.style_meta.fontId);
        });
        setMessages(loadedMessages);

        const contactMap = new Map<string, PartnerContact>();
        for (const c of (contactsRes.data || []) as PartnerContact[]) {
          contactMap.set(c.partner_user_id, c);
        }
        for (const m of loadedMessages) {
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

        const merged = Array.from(contactMap.values());
        setContacts(merged);
        if (merged.length > 0) {
          setActivePartnerId(merged[0].partner_user_id);
          setShowAddPartner(false);
        } else {
          setShowAddPartner(true);
        }
      } catch (err) {
        console.error("Partner chat init error:", err);
      } finally {
        if (mounted) setBooting(false);
      }
    }

    initChat();
    return () => {
      mounted = false;
    };
  }, [supabase]);

  // Low-latency Realtime subscription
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

        setMessages((prev) => {
          if (prev.some((m) => m.id === incoming.id)) return prev;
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

        if (isFromOther && activePartnerRef.current === otherId) {
          markThreadRead(otherId);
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
        setRealtimeStatus(status === "SUBSCRIBED" ? "live" : "connecting");
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [identity?.user_id, supabase, markThreadRead]);

  useEffect(() => {
    if (!activePartnerId || !identity?.user_id) return;
    const hasUnread = messages.some(
      (m) =>
        m.sender_id === activePartnerId &&
        m.receiver_id === identity.user_id &&
        !m.is_read,
    );
    if (hasUnread) markThreadRead(activePartnerId);
  }, [activePartnerId, identity?.user_id, messages, markThreadRead]);

  const activePartner = useMemo(
    () => contacts.find((c) => c.partner_user_id === activePartnerId) || null,
    [contacts, activePartnerId],
  );

  const threadMessages = useMemo(() => {
    if (!activePartnerId || !identity?.user_id) return [];
    const myId = identity.user_id;
    return messages.filter(
      (m) =>
        (m.sender_id === myId && m.receiver_id === activePartnerId) ||
        (m.sender_id === activePartnerId && m.receiver_id === myId),
    );
  }, [messages, activePartnerId, identity?.user_id]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [threadMessages.length, activePartnerId]);

  const unreadByPartner = useMemo(() => {
    const counts: Record<string, number> = {};
    if (!identity?.user_id) return counts;
    for (const m of messages) {
      if (m.receiver_id === identity.user_id && !m.is_read) {
        counts[m.sender_id] = (counts[m.sender_id] || 0) + 1;
      }
    }
    return counts;
  }, [messages, identity?.user_id]);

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

  const handleSend = async () => {
    if (!identity || !activePartner || sending) return;

    const rawHtml = editorRef.current?.getHtml() || "";
    const sanitizedHtml = sanitizeRichHtml(rawHtml);
    const plainText = htmlToPlainText(sanitizedHtml);
    if (!plainText) return;

    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const optimisticMsg: PartnerMessageRow = {
      id: tempId,
      sender_id: identity.user_id,
      sender_name: identity.display_name,
      sender_code: identity.partner_code,
      receiver_id: activePartner.partner_user_id,
      receiver_name: activePartner.partner_name,
      receiver_code: activePartner.partner_code,
      body_html: sanitizedHtml,
      body_text: plainText,
      style_meta: styleMeta,
      is_read: false,
      created_at: new Date().toISOString(),
      _optimistic: true,
    };

    setSending(true);
    setSendError("");
    setMessages((prev) => [...prev, optimisticMsg]);
    editorRef.current?.clear();

    try {
      const { data, error } = await supabase
        .from("partner_messages")
        .insert({
          sender_id: identity.user_id,
          sender_name: identity.display_name,
          sender_code: identity.partner_code,
          receiver_id: activePartner.partner_user_id,
          receiver_name: activePartner.partner_name,
          receiver_code: activePartner.partner_code,
          body_html: sanitizedHtml,
          body_text: plainText,
          style_meta: styleMeta,
        })
        .select(
          "id, sender_id, sender_name, sender_code, receiver_id, receiver_name, receiver_code, body_html, body_text, style_meta, is_read, read_at, deleted_by_sender, deleted_by_receiver, created_at",
        )
        .single();

      if (error || !data) throw error || new Error("Insert failed");

      const saved = data as PartnerMessageRow;
      setMessages((prev) => {
        if (prev.some((m) => m.id === saved.id)) {
          return prev.filter((m) => m.id !== tempId);
        }
        return prev.map((m) => (m.id === tempId ? saved : m));
      });

      supabase
        .from("partner_contacts")
        .upsert(
          {
            owner_id: identity.user_id,
            partner_user_id: activePartner.partner_user_id,
            partner_code: activePartner.partner_code,
            partner_name: activePartner.partner_name,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "owner_id,partner_user_id" },
        )
        .then(() => {});
    } catch {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      editorRef.current?.setHtml(sanitizedHtml);
      setSendError("Could not send message. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const handleDeleteMessage = async (msg: PartnerMessageRow) => {
    if (!identity || msg._optimistic) return;
    if (!window.confirm("Remove this message from the chat?")) return;

    setMessages((prev) => prev.filter((m) => m.id !== msg.id));

    try {
      if (msg.sender_id === identity.user_id) {
        await supabase.from("partner_messages").delete().eq("id", msg.id);
      } else {
        await supabase
          .from("partner_messages")
          .update({ deleted_by_receiver: true })
          .eq("id", msg.id);
      }
    } catch {}
  };

  if (booting) {
    return (
      <div className="h-full min-h-[560px] bg-white flex flex-col items-center justify-center gap-3 p-8">
        <Loader2 className="w-6 h-6 animate-spin text-[#d990a8]" />
        <p className="text-[12px] font-semibold text-muted">
          Connecting partner chat...
        </p>
      </div>
    );
  }

  return (
    <div className="h-full bg-white flex flex-col">
 
      <div className="px-5 sm:px-6 py-4 bg-white border-b border-line/80 space-y-3 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
   
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative w-10 h-10 rounded-2xl bg-[#fff0f3] border border-[#f4c2c2] flex items-center justify-center text-[#a55f78] font-bold text-[13px] shrink-0">
              {activePartner ? (
                <span>{getInitials(activePartner.partner_name)}</span>
              ) : (
                <MessageCircleHeart className="w-4.5 h-4.5" />
              )}
              <span
                title={
                  realtimeStatus === "live"
                    ? "Real-time sync connected"
                    : "Connecting..."
                }
                className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-white ${
                  realtimeStatus === "live" ? "bg-emerald-500" : "bg-amber-400"
                }`}
              />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2
                  style={{
                    fontFamily:
                      "'Georgia', 'Cambria', 'Times New Roman', serif",
                  }}
                  className="text-[19px] font-normal text-ink leading-tight truncate"
                >
                  {activePartner ? activePartner.partner_name : "Partner Chat"}
                </h2>
                {activePartner && (
                  <code className="px-2 py-0.5 rounded-md bg-[#fcf9fa] border border-line text-[10.5px] font-mono font-bold text-[#a55f78]">
                    {activePartner.partner_code}
                  </code>
                )}
              </div>
              <p className="text-[11px] text-muted mt-0.5">
                {activePartner
                  ? realtimeStatus === "live"
                    ? "Live private thread • End-to-end code pairing"
                    : "Reconnecting live sync..."
                  : "Share your code or connect your partner's code to begin"}
              </p>
            </div>
          </div>

          {/* Right: Your Unique Code Badge + 1-Click Copy */}

          <div className="flex items-center gap-2 pl-3 pr-1.5 py-1.5 rounded-2xl bg-[#fff8fa] border border-[#f4c2c2] max-w-full">
            <div className="flex items-center gap-1.5 min-w-0">
              <KeyRound className="w-3.5 h-3.5 text-[#a55f78] shrink-0" />
              <div className="leading-none min-w-0">
                <span className="block text-[9px] font-extrabold uppercase tracking-[0.14em] text-muted">
                  Your Code
                </span>
                <code className="block text-[12px] font-mono font-extrabold text-[#a55f78] tracking-wide select-all mt-0.5 truncate">
                  {identity?.partner_code || "..."}
                </code>
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopyCode}
              disabled={!identity?.partner_code}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer shrink-0 ${
                copiedCode
                  ? "bg-[#a55f78] text-white"
                  : "bg-white border border-line text-[#a55f78] hover:border-[#d990a8]"
              }`}
            >
              {copiedCode ? (
                <>
                  <Check className="w-3 h-3" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Partner Pills Strip + Pair Code Toggle */}

        <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-line/60">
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
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-[11.5px] font-bold border transition-all cursor-pointer ${
                  isSelected
                    ? "bg-[#a55f78] text-white border-[#a55f78] shadow-2xs"
                    : "bg-[#fcf9fa] text-ink border-line hover:border-[#d990a8]"
                }`}
              >
                <span>{c.partner_name}</span>
                <span
                  className={`text-[10px] font-mono ${
                    isSelected ? "text-white/80" : "text-muted"
                  }`}
                >
                  {c.partner_code}
                </span>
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

          <button
            type="button"
            onClick={() => {
              setShowAddPartner((prev) => !prev);
              setPairingError("");
            }}
            className={`inline-flex items-center gap-1 px-3 py-1 rounded-xl text-[11.5px] font-bold border transition-colors cursor-pointer ${
              showAddPartner
                ? "bg-[#fff0f3] text-[#a55f78] border-[#f4c2c2]"
                : "bg-white text-[#a55f78] border-dashed border-[#d990a8] hover:bg-[#fff0f3]"
            }`}
          >
            {showAddPartner ? (
              <>
                <X className="w-3.5 h-3.5" />
                <span>Close</span>
              </>
            ) : (
              <>
                <UserPlus className="w-3.5 h-3.5" />
                <span>
                  {contacts.length > 0 ? "Pair Another" : "Pair Partner Code"}
                </span>
              </>
            )}
          </button>
        </div>


        {/* Sleek Slide-Down Code Pairing Bar */}

        {showAddPartner && (
          <form
            onSubmit={handlePairPartner}
            className="p-3 rounded-2xl bg-[#fcf9fa] border border-line space-y-2 animate-in fade-in duration-150"
          >
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={partnerCodeInput}
                onChange={(e) => setPartnerCodeInput(e.target.value)}
                placeholder="Paste partner's unique code (e.g. MD-8k!Q4#mR9$xP)"
                autoComplete="off"
                spellCheck={false}
                className="flex-1 px-3.5 py-2 rounded-xl border border-line text-[12.5px] font-mono outline-none focus:border-[#d990a8]"
              />
              <button
                type="submit"
                disabled={pairingLoading || !partnerCodeInput.trim()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#d990a8] hover:brightness-95 text-white text-[12px] font-bold transition-all cursor-pointer disabled:opacity-50 shrink-0"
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

      {/* 2. SPACIOUS REAL-TIME CHAT CANVAS */}

      <div className="flex-1 bg-[#fcf9fa] px-4 sm:px-6 py-5 overflow-y-auto min-h-[260px] space-y-3.5">
        {!activePartner ? (
          <div className="h-full min-h-[230px] flex flex-col items-center justify-center text-center px-6">
            <div className="w-12 h-12 rounded-2xl bg-[#fff0f3] border border-[#f4c2c2] flex items-center justify-center text-[#a55f78] mb-3.5">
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
              enter their code to exchange rich-text messages in real time.
            </p>
          </div>
        ) : threadMessages.length === 0 ? (
          <div className="h-full min-h-[230px] flex flex-col items-center justify-center text-center px-6">
            <div className="w-11 h-11 rounded-2xl bg-white border border-line flex items-center justify-center text-[#a55f78] mb-3">
              <MessageCircleHeart className="w-5 h-5" />
            </div>
            <p
              style={{
                fontFamily: "'Georgia', 'Cambria', 'Times New Roman', serif",
              }}
              className="text-[18px] text-ink italic"
            >
              Connected with {activePartner.partner_name}
            </p>
            <p className="text-[12px] text-muted mt-1 max-w-[310px] leading-relaxed">
              Write your first note below, or click{" "}
              <strong className="text-ink">Send to Chat</strong> on any saved
              note in the left panel.
            </p>
          </div>
        ) : (
          threadMessages.map((msg, idx) => {
            const isMine = msg.sender_id === identity?.user_id;
            const msgFontCss = resolveDispatchFontCss(msg.style_meta?.fontId);
            const msgFontSize = resolveDispatchSizePx(msg.style_meta);

            const currentDayLabel = formatDayDivider(msg.created_at);
            const prevDayLabel =
              idx > 0
                ? formatDayDivider(threadMessages[idx - 1].created_at)
                : "";
            const showDatePill = currentDayLabel !== prevDayLabel;

            return (
              <React.Fragment key={msg.id}>
                {showDatePill && currentDayLabel && (
                  <div className="flex justify-center py-1.5">
                    <span className="px-3 py-0.5 rounded-full bg-white border border-line text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
                      {currentDayLabel}
                    </span>
                  </div>
                )}

                <div
                  className={`flex flex-col ${
                    isMine ? "items-end" : "items-start"
                  }`}
                >
                  <article
                    className={`max-w-[90%] sm:max-w-[82%] rounded-2xl border px-4 py-3 shadow-2xs transition-opacity group ${
                      isMine
                        ? "bg-[#fff8fa] border-[#f4c2c2] rounded-br-sm"
                        : "bg-white border-line rounded-bl-sm"
                    } ${msg._optimistic ? "opacity-70" : "opacity-100"}`}
                  >
                    {/* Minimal Name + Code Header */}

                    <div className="flex items-center justify-between gap-3 mb-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[11.5px] font-bold text-ink truncate">
                          {msg.sender_name}
                        </span>
                        <code className="text-[10px] font-mono text-[#a55f78] bg-[#fff0f3] px-1.5 py-0.5 rounded leading-none shrink-0">
                          {msg.sender_code}
                        </code>
                      </div>

                      {!msg._optimistic && (
                        <button
                          type="button"
                          onClick={() => handleDeleteMessage(msg)}
                          title="Delete message"
                          className="text-muted/50 hover:text-red-500 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Rich Formatted Message Body */}

                    <div
                      style={{
                        fontFamily: msgFontCss,
                        fontSize: `${msgFontSize}px`,
                      }}
                      className={`text-ink ${RICH_PROSE_CLASSES}`}
                      dangerouslySetInnerHTML={{
                        __html: sanitizeRichHtml(msg.body_html),
                      }}
                    />

                    {/* Timestamp + Delivery / Read Receipt */}
                    <div className="mt-2 flex items-center justify-end gap-1.5 text-[10px] text-muted tabular-nums">
                      <span>
                        {msg._optimistic
                          ? "Sending..."
                          : formatClock(msg.created_at)}
                      </span>
                      {isMine && !msg._optimistic && (
                        <span
                          className={
                            msg.is_read ? "text-[#a55f78]" : "text-muted"
                          }
                          title={msg.is_read ? "Read" : "Delivered"}
                        >
                          {msg.is_read ? (
                            <CheckCheck className="w-3.5 h-3.5" />
                          ) : (
                            <Check className="w-3.5 h-3.5" />
                          )}
                        </span>
                      )}
                    </div>
                  </article>
                </div>
              </React.Fragment>
            );
          })
        )}
        <div ref={threadEndRef} />
      </div>

      {/* 3. REFINED RICH-TEXT COMPOSER DOCK */}

      <div className="p-4 sm:p-5 bg-white border-t border-line space-y-2.5 shrink-0">
        <PartnerRichTextEditor
          ref={editorRef}
          styleMeta={styleMeta}
          onStyleMetaChange={setStyleMeta}
          onEmptyChange={setEditorEmpty}
          onSubmitShortcut={handleSend}
          disabled={!activePartner || sending}
          placeholder={
            activePartner
              ? `Message ${activePartner.partner_name}...`
              : "Pair a partner code above to unlock messaging..."
          }
        />

        {sendError && (
          <p className="text-[11px] font-semibold text-red-500 flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{sendError}</span>
          </p>
        )}

        <div className="flex items-center justify-between gap-3">
          <div className="text-[11px] text-muted truncate">
            {activePartner ? (
              <span>
                Sending as{" "}
                <strong className="text-ink">{identity?.display_name}</strong>{" "}
                <span className="font-mono text-[10.5px] text-[#a55f78]">
                  ({identity?.partner_code})
                </span>{" "}
                <span className="hidden sm:inline">• Ctrl+Enter</span>
              </span>
            ) : (
              <span>Private code-to-code chat • Ctrl+Enter to send</span>
            )}
          </div>

          <button
            type="button"
            disabled={!activePartner || sending || editorEmpty}
            onClick={handleSend}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#d990a8] hover:brightness-95 text-white text-[12px] font-bold shadow-2xs transition-all cursor-pointer disabled:opacity-45 shrink-0"
          >
            {sending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5" />
            )}
            <span>{sending ? "Sending" : "Send"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
