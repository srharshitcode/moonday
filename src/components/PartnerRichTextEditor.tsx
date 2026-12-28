"use client";
import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Heading2,
  List,
  ListOrdered,
  Quote,
  Code,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Highlighter,
  Palette,
  Link2,
  RemoveFormatting,
  Undo2,
  Redo2,
  Check,
  X,
  Pipette,
  SlidersHorizontal,
  Type,
} from "lucide-react";
export type DispatchSizePreset = "sm" | "md" | "lg" | "xl";
export interface DispatchStyleMeta {
  fontId: DispatchFontId;
  sizePreset: DispatchSizePreset;
  /** Legacy compatibility for older messages */
  fontSizePx?: number;
}
export const DISPATCH_SIZE_OPTIONS: ReadonlyArray<{
  id: DispatchSizePreset;
  label: string;
  px: number;
}> = [
  { id: "sm", label: "Small", px: 13 },
  { id: "md", label: "Normal", px: 15 },
  { id: "lg", label: "Large", px: 18 },
  { id: "xl", label: "Extra Large", px: 21 },
];
export const DISPATCH_FONTS = [
  // Core fonts
  { id: "lora", label: "Lora Serif", css: "'Lora', Georgia, serif" },
  { id: "inter", label: "Inter Sans", css: "'Inter', system-ui, sans-serif" },
  {
    id: "libre_baskerville",
    label: "Baskerville",
    css: "'Libre Baskerville', Georgia, serif",
  },
  {
    id: "cormorant_garamond",
    label: "Cormorant",
    css: "'Cormorant Garamond', Georgia, serif",
  },
  {
    id: "caveat",
    label: "Caveat Script",
    css: "'Caveat', 'Segoe Script', cursive",
  },
  {
    id: "jetbrains_mono",
    label: "Typewriter",
    css: "'JetBrains Mono', ui-monospace, monospace",
  },
  // Extended fonts (lazy-loaded on demand)
  {
    id: "playfair_display",
    label: "Playfair Display",
    css: "'Playfair Display', Georgia, serif",
  },
  {
    id: "merriweather",
    label: "Merriweather",
    css: "'Merriweather', Georgia, serif",
  },
  {
    id: "eb_garamond",
    label: "EB Garamond",
    css: "'EB Garamond', Georgia, serif",
  },
  { id: "spectral", label: "Spectral", css: "'Spectral', Georgia, serif" },
  {
    id: "nunito",
    label: "Nunito Soft",
    css: "'Nunito', system-ui, sans-serif",
  },
  {
    id: "montserrat",
    label: "Montserrat",
    css: "'Montserrat', system-ui, sans-serif",
  },
  {
    id: "comfortaa",
    label: "Comfortaa",
    css: "'Comfortaa', system-ui, sans-serif",
  },
  {
    id: "lexend",
    label: "Lexend Clean",
    css: "'Lexend', system-ui, sans-serif",
  },
  {
    id: "dancing_script",
    label: "Dancing Script",
    css: "'Dancing Script', cursive",
  },
  { id: "pacifico", label: "Pacifico Brush", css: "'Pacifico', cursive" },
  { id: "amatic_sc", label: "Amatic Hand", css: "'Amatic SC', cursive" },
  {
    id: "roboto_mono",
    label: "Roboto Mono",
    css: "'Roboto Mono', ui-monospace, monospace",
  },
] as const;
export type DispatchFontId = (typeof DISPATCH_FONTS)[number]["id"];
const LEGACY_FONT_ALIASES: Record<string, DispatchFontId> = {
  baskerville: "libre_baskerville",
  garamond: "cormorant_garamond",
  mono: "jetbrains_mono",
};
const CORE_GOOGLE_FONTS_URL =
  "https://fonts.googleapis.com/css2?family=Caveat:wght@400;600;700&family=Cormorant+Garamond:ital,wght@0,400;0,600;0,700;1,400&family=Inter:wght@400;600;700&family=JetBrains+Mono:wght@400;600;700&family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&family=Lora:ital,wght@0,400;0,600;0,700;1,400&display=swap";
const EXTENDED_FONT_QUERIES: Record<string, string> = {
  playfair_display: "Playfair+Display:ital,wght@0,400;0,600;0,700;1,400",
  merriweather: "Merriweather:ital,wght@0,400;0,700;1,400",
  eb_garamond: "EB+Garamond:ital,wght@0,400;0,600;0,700;1,400",
  spectral: "Spectral:ital,wght@0,400;0,600;0,700;1,400",
  nunito: "Nunito:ital,wght@0,400;0,600;0,700;1,400",
  montserrat: "Montserrat:ital,wght@0,400;0,600;0,700;1,400",
  comfortaa: "Comfortaa:wght@400;600;700",
  lexend: "Lexend:wght@400;600;700",
  dancing_script: "Dancing+Script:wght@500;600;700",
  pacifico: "Pacifico",
  amatic_sc: "Amatic+SC:wght@400;700",
  roboto_mono: "Roboto+Mono:ital,wght@0,400;0,600;0,700;1,400",
};
const loadedDispatchFonts = new Set<string>();
export const DEFAULT_DISPATCH_STYLE: DispatchStyleMeta = {
  fontId: "lora",
  sizePreset: "md",
};
export const RICH_PROSE_CLASSES = [
  "break-words [overflow-wrap:anywhere] leading-[1.68] tracking-[0.004em]",
  "[&_p]:my-1 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0",
  "[&_div]:my-0.5",
  "[&_h2]:text-[1.2em] [&_h2]:font-bold [&_h2]:tracking-tight [&_h2]:mt-2 [&_h2]:mb-1 [&_h2]:leading-snug",
  "[&_h3]:text-[1.06em] [&_h3]:font-bold [&_h3]:mt-1.5 [&_h3]:mb-0.5",
  "[&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-1.5 [&_ul]:space-y-0.5",
  "[&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:my-1.5 [&_ol]:space-y-0.5",
  "[&_li]:pl-0.5",
  "[&_blockquote]:border-l-2 [&_blockquote]:border-[#d990a8] [&_blockquote]:pl-3 [&_blockquote]:py-0.5 [&_blockquote]:my-1.5 [&_blockquote]:italic [&_blockquote]:opacity-85 [&_blockquote]:rounded-r-lg [&_blockquote]:bg-[#fcf9fa]",
  "[&_code]:font-mono [&_code]:text-[0.88em] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded-md [&_code]:bg-[#fcf9fa] [&_code]:border [&_code]:border-line",
  "[&_hr]:my-2.5 [&_hr]:border-line",
  "[&_a]:text-[#a55f78] [&_a]:underline [&_a]:underline-offset-2",
  "[&_b]:font-bold [&_strong]:font-bold [&_i]:italic [&_em]:italic [&_u]:underline [&_s]:line-through [&_strike]:line-through",
].join(" ");
const INK_PALETTE = [
  { label: "Espresso", value: "#2b2126" },
  { label: "Warm Ivory", value: "#f6eff2" },
  { label: "Muted Taupe", value: "#7a6670" },
  { label: "Rosewood", value: "#a55f78" },
  { label: "Cameo Pink", value: "#d990a8" },
  { label: "Crimson Rose", value: "#c0395c" },
  { label: "Deep Wine", value: "#7b1e3b" },
  { label: "Terracotta", value: "#c2634b" },
  { label: "Warm Amber", value: "#b87928" },
  { label: "Gold Ochre", value: "#a8872a" },
  { label: "Olive Sage", value: "#4d7752" },
  { label: "Emerald", value: "#247a63" },
  { label: "Ocean Teal", value: "#2c738a" },
  { label: "Slate Blue", value: "#3f5f8f" },
  { label: "Royal Plum", value: "#6e478c" },
  { label: "Orchid", value: "#a14c8c" },
];
const HIGHLIGHT_PALETTE = [
  { label: "Rose Blush", value: "rgba(217, 144, 168, 0.30)", swatch: "#ebb8ca" },
  { label: "Peach Cream", value: "rgba(245, 183, 155, 0.34)", swatch: "#f5c4ae" },
  { label: "Champagne", value: "rgba(244, 214, 146, 0.36)", swatch: "#f5dea4" },
  { label: "Buttercup", value: "rgba(250, 232, 130, 0.36)", swatch: "#fae996" },
  { label: "Sage Leaf", value: "rgba(155, 212, 173, 0.32)", swatch: "#b8e0c5" },
  { label: "Mint Mist", value: "rgba(136, 214, 204, 0.30)", swatch: "#a9e0d9" },
  { label: "Sky Wash", value: "rgba(147, 197, 245, 0.30)", swatch: "#b5d6f5" },
  { label: "Periwinkle", value: "rgba(176, 178, 242, 0.30)", swatch: "#c9cbf2" },
  { label: "Lavender", value: "rgba(205, 172, 238, 0.32)", swatch: "#ddc5f2" },
  { label: "Berry Tint", value: "rgba(224, 128, 168, 0.30)", swatch: "#e8a0be" },
  { label: "Warm Sand", value: "rgba(214, 194, 174, 0.34)", swatch: "#decbbd" },
  { label: "Soft Ash", value: "rgba(168, 162, 174, 0.28)", swatch: "#c9c4ce" },
];
export function normalizeFontId(raw?: string): DispatchFontId {
  if (!raw) return "lora";
  if (raw in LEGACY_FONT_ALIASES) return LEGACY_FONT_ALIASES[raw];
  const found = DISPATCH_FONTS.find((f) => f.id === raw);
  return found ? found.id : "lora";
}
export function ensureDispatchFontLoaded(fontId?: string) {
  if (typeof document === "undefined") return;
  const normalized = normalizeFontId(fontId);
  if (loadedDispatchFonts.has(normalized)) return;
  loadedDispatchFonts.add(normalized);
  if (!document.getElementById("moonday-journal-base-fonts")) {
    const link = document.createElement("link");
    link.id = "moonday-journal-base-fonts";
    link.rel = "stylesheet";
    link.href = CORE_GOOGLE_FONTS_URL;
    document.head.appendChild(link);
  }
  const query = EXTENDED_FONT_QUERIES[normalized];
  if (query) {
    const linkId = `moonday-preset-font-${normalized}`;
    if (!document.getElementById(linkId)) {
      const link = document.createElement("link");
      link.id = linkId;
      link.rel = "stylesheet";
      link.href = `https://fonts.googleapis.com/css2?family=${query}&display=swap`;
      document.head.appendChild(link);
    }
  }
}
export function resolveDispatchFontCss(fontId?: string): string {
  const normalized = normalizeFontId(fontId);
  return (
    DISPATCH_FONTS.find((f) => f.id === normalized)?.css ||
    DISPATCH_FONTS[0].css
  );
}
export function resolveDispatchSizePx(
  meta?: Partial<DispatchStyleMeta> | null,
): number {
  if (meta?.sizePreset) {
    const match = DISPATCH_SIZE_OPTIONS.find((s) => s.id === meta.sizePreset);
    if (match) return match.px;
  }
  if (typeof meta?.fontSizePx === "number" && meta.fontSizePx >= 11) {
    return meta.fontSizePx;
  }
  return 15;
}
function hexToSoftRgba(hex: string, alpha = 0.34): string {
  const clean = hex.replace("#", "").trim();
  if (clean.length !== 6) return `rgba(217, 144, 168, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
export function htmlToPlainText(html: string): string {
  if (!html) return "";
  return html
    .replace(/<\/(?:p|div|li|h[1-6]|blockquote)>/gi, " ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\u200B/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
const ALLOWED_TAGS = new Set([
  "p",
  "br",
  "div",
  "span",
  "b",
  "strong",
  "i",
  "em",
  "u",
  "s",
  "strike",
  "code",
  "h2",
  "h3",
  "blockquote",
  "ul",
  "ol",
  "li",
  "hr",
  "a",
]);
const INLINE_HIGHLIGHT_TAGS = new Set(["span", "mark"]);
export function sanitizeRichHtml(dirty: string): string {
  if (!dirty || !dirty.trim()) return "";
  if (typeof window === "undefined" || typeof DOMParser === "undefined") {
    return dirty
      .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
      .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, "")
      .replace(/\son\w+="[^"]*"/gi, "")
      .replace(/\son\w+='[^']*'/gi, "")
      .replace(/javascript:/gi, "");
  }
  const doc = new DOMParser().parseFromString(dirty, "text/html");
  const cleanNode = (node: Node) => {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType !== Node.ELEMENT_NODE) continue;
      let el = child as HTMLElement;
      let tag = el.tagName.toLowerCase();
      if (tag === "font") {
        const span = doc.createElement("span");
        const colorAttr = el.getAttribute("color")?.trim();
        if (
          colorAttr &&
          /^(#[0-9a-f]{3,8}|rgba?\([\d.,\s%]+\)|[a-z]+)$/i.test(colorAttr)
        ) {
          span.setAttribute("style", `color: ${colorAttr}`);
        }
        while (el.firstChild) span.appendChild(el.firstChild);
        el.replaceWith(span);
        el = span;
        tag = "span";
      }
      if (!ALLOWED_TAGS.has(tag)) {
        if (
          tag === "script" ||
          tag === "style" ||
          tag === "iframe" ||
          tag === "object" ||
          tag === "embed"
        ) {
          el.remove();
          continue;
        }
        cleanNode(el);
        const frag = doc.createDocumentFragment();
        while (el.firstChild) frag.appendChild(el.firstChild);
        el.replaceWith(frag);
        continue;
      }
      const attrs = Array.from(el.attributes);
      for (const attr of attrs) {
        const name = attr.name.toLowerCase();
        if (name === "href" && tag === "a") {
          const href = attr.value.trim();
          if (!/^https?:\/\//i.test(href) && !/^mailto:/i.test(href)) {
            el.removeAttribute(attr.name);
          } else {
            el.setAttribute("target", "_blank");
            el.setAttribute("rel", "noopener noreferrer");
          }
        } else if (name === "style") {
          const safeParts: string[] = [];
          for (const decl of attr.value.split(";")) {
            const colonIdx = decl.indexOf(":");
            if (colonIdx === -1) continue;
            const prop = decl.slice(0, colonIdx).trim().toLowerCase();
            const val = decl.slice(colonIdx + 1).trim();
            if (!val || /url\(|expression\(|javascript:/i.test(val)) continue;
            // Only keep background-color on inline spans (intentional Highlights), never on block tags
            if (prop === "background-color") {
              if (INLINE_HIGHLIGHT_TAGS.has(tag)) {
                safeParts.push(`${prop}: ${val}`);
              }
              continue;
            }
            if (
              prop === "color" ||
              prop === "text-align" ||
              prop === "font-weight" ||
              prop === "font-style" ||
              prop === "text-decoration"
            ) {
              safeParts.push(`${prop}: ${val}`);
            }
          }
          if (safeParts.length > 0) {
            el.setAttribute("style", safeParts.join("; "));
          } else {
            el.removeAttribute("style");
          }
        } else if (!(tag === "a" && (name === "target" || name === "rel"))) {
          el.removeAttribute(attr.name);
        }
      }
      cleanNode(el);
    }
  };
  cleanNode(doc.body);
  return doc.body.innerHTML;
}
export interface PartnerEditorHandle {
  getHtml: () => string;
  setHtml: (html: string) => void;
  clear: () => void;
  focus: () => void;
}
interface PartnerRichTextEditorProps {
  styleMeta: DispatchStyleMeta;
  onStyleMetaChange: (next: DispatchStyleMeta) => void;
  onEmptyChange?: (isEmpty: boolean) => void;
  onSubmitShortcut?: () => void;
  enterToSend?: boolean;
  toolbarVisible?: boolean;
  onToggleToolbar?: () => void;
  editorHeightPx?: number;
  placeholder?: string;
  disabled?: boolean;
  sendButtonSlot?: React.ReactNode;
}
interface ActiveFormats {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  code: boolean;
  h2: boolean;
  quote: boolean;
  ul: boolean;
  ol: boolean;
  alignCenter: boolean;
  alignRight: boolean;
}
const EMPTY_FORMATS: ActiveFormats = {
  bold: false,
  italic: false,
  underline: false,
  strike: false,
  code: false,
  h2: false,
  quote: false,
  ul: false,
  ol: false,
  alignCenter: false,
  alignRight: false,
};
const PartnerRichTextEditor = forwardRef<
  PartnerEditorHandle,
  PartnerRichTextEditorProps
>(function PartnerRichTextEditor(
  {
    styleMeta,
    onStyleMetaChange,
    onEmptyChange,
    onSubmitShortcut,
    enterToSend = true,
    toolbarVisible = true,
    onToggleToolbar,
    editorHeightPx = 64,
    placeholder = "Write a message...",
    disabled = false,
    sendButtonSlot,
  },
  ref,
) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const [isEmpty, setIsEmpty] = useState(true);
  const [isFocused, setIsFocused] = useState(false);
  const [showMoreTools, setShowMoreTools] = useState(false);
  const [activeFormats, setActiveFormats] =
    useState<ActiveFormats>(EMPTY_FORMATS);
  const [openDrawer, setOpenDrawer] = useState<
    "color" | "highlight" | "link" | null
  >(null);
  const [customInk, setCustomInk] = useState("#a55f78");
  const [customHighlight, setCustomHighlight] = useState("#f2c2d4");
  const [linkUrl, setLinkUrl] = useState("");
  useEffect(() => {
    ensureDispatchFontLoaded(styleMeta.fontId);
  }, [styleMeta.fontId]);
  const syncEmptyState = useCallback(() => {
    const html = editorRef.current?.innerHTML || "";
    const empty = htmlToPlainText(html).length === 0;
    setIsEmpty(empty);
    onEmptyChange?.(empty);
  }, [onEmptyChange]);
  const isInsideTag = useCallback((tagName: string): boolean => {
    const root = editorRef.current;
    const sel = window.getSelection();
    if (!root || !sel || sel.rangeCount === 0) return false;
    let node: Node | null = sel.anchorNode;
    while (node && node !== root) {
      if (
        node.nodeType === Node.ELEMENT_NODE &&
        (node as HTMLElement).tagName.toLowerCase() === tagName
      ) {
        return true;
      }
      node = node.parentNode;
    }
    return false;
  }, []);
  const syncActiveFormats = useCallback(() => {
    const root = editorRef.current;
    const sel = window.getSelection();
    if (!root || !sel || sel.rangeCount === 0) return;
    if (!root.contains(sel.anchorNode)) return;
    savedRangeRef.current = sel.getRangeAt(0).cloneRange();
    try {
      setActiveFormats({
        bold: document.queryCommandState("bold"),
        italic: document.queryCommandState("italic"),
        underline: document.queryCommandState("underline"),
        strike: document.queryCommandState("strikeThrough"),
        code: isInsideTag("code"),
        h2: isInsideTag("h2"),
        quote: isInsideTag("blockquote"),
        ul: document.queryCommandState("insertUnorderedList"),
        ol: document.queryCommandState("insertOrderedList"),
        alignCenter: document.queryCommandState("justifyCenter"),
        alignRight: document.queryCommandState("justifyRight"),
      });
    } catch {}
  }, [isInsideTag]);
  useEffect(() => {
    document.addEventListener("selectionchange", syncActiveFormats);
    return () =>
      document.removeEventListener("selectionchange", syncActiveFormats);
  }, [syncActiveFormats]);
  useImperativeHandle(
    ref,
    () => ({
      getHtml: () => editorRef.current?.innerHTML || "",
      setHtml: (html: string) => {
        const el = editorRef.current;
        if (!el) return;
        el.innerHTML = sanitizeRichHtml(html);
        syncEmptyState();
        el.focus();
        const range = document.createRange();
        range.selectNodeContents(el);
        range.collapse(false);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
        syncActiveFormats();
      },
      clear: () => {
        const el = editorRef.current;
        if (el) el.innerHTML = "";
        savedRangeRef.current = null;
        setActiveFormats(EMPTY_FORMATS);
        setOpenDrawer(null);
        setIsEmpty(true);
        onEmptyChange?.(true);
      },
      focus: () => {
        editorRef.current?.focus();
      },
    }),
    [onEmptyChange, syncActiveFormats, syncEmptyState],
  );
  const restoreEditorSelection = () => {
    const el = editorRef.current;
    if (!el) return false;
    el.focus();
    const sel = window.getSelection();
    if (!sel) return false;
    if (savedRangeRef.current) {
      try {
        sel.removeAllRanges();
        sel.addRange(savedRangeRef.current);
        return true;
      } catch {}
    }
    if (sel.rangeCount === 0 || !el.contains(sel.anchorNode)) {
      const range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
    }
    return true;
  };
  const runCommand = (command: string, value?: string) => {
    if (disabled) return;
    if (!restoreEditorSelection()) return;
    try {
      document.execCommand("styleWithCSS", false, "true");
      document.execCommand(command, false, value);
    } catch {}
    syncEmptyState();
    syncActiveFormats();
  };
  const toggleBlock = (tag: "h2" | "blockquote") => {
    if (disabled) return;
    if (!restoreEditorSelection()) return;
    const target = isInsideTag(tag) ? "p" : tag;
    try {
      document.execCommand("formatBlock", false, `<${target}>`);
    } catch {
      try {
        document.execCommand("formatBlock", false, target);
      } catch {}
    }
    syncEmptyState();
    syncActiveFormats();
  };
  const toggleInlineCode = () => {
    if (disabled) return;
    if (!restoreEditorSelection()) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    if (isInsideTag("code")) {
      const range = sel.getRangeAt(0);
      let node: Node | null = range.commonAncestorContainer;
      while (node && node !== editorRef.current) {
        if (
          node.nodeType === Node.ELEMENT_NODE &&
          (node as HTMLElement).tagName.toLowerCase() === "code"
        ) {
          const text = node.textContent || "";
          const textNode = document.createTextNode(text);
          node.parentNode?.replaceChild(textNode, node);
          const nextRange = document.createRange();
          nextRange.setStartAfter(textNode);
          nextRange.collapse(true);
          sel.removeAllRanges();
          sel.addRange(nextRange);
          break;
        }
        node = node.parentNode;
      }
    } else if (!sel.isCollapsed) {
      const selected = sel.toString();
      const escaped = selected
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
      document.execCommand("insertHTML", false, `<code>${escaped}</code>&nbsp;`);
    } else {
      document.execCommand("insertHTML", false, "<code>code</code>&nbsp;");
    }
    syncEmptyState();
    syncActiveFormats();
  };
  const applyInkColor = (val: string) => {
    if (disabled) return;
    if (!restoreEditorSelection()) return;
    try {
      document.execCommand("styleWithCSS", false, "true");
      if (val === "reset") {
        document.execCommand("removeFormat");
      } else {
        document.execCommand("foreColor", false, val);
      }
    } catch {}
    syncEmptyState();
    syncActiveFormats();
  };
  const applyHighlightColor = (val: string) => {
    if (disabled) return;
    if (!restoreEditorSelection()) return;
    try {
      document.execCommand("styleWithCSS", false, "true");
      const target = val === "reset" ? "transparent" : val;
      const ok = document.execCommand("hiliteColor", false, target);
      if (!ok) {
        document.execCommand("backColor", false, target);
      }
    } catch {}
    syncEmptyState();
    syncActiveFormats();
  };
  const handleApplyLink = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = linkUrl.trim();
    if (!raw || disabled) {
      setOpenDrawer(null);
      return;
    }
    const safeUrl = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    if (restoreEditorSelection()) {
      const sel = window.getSelection();
      if (sel && sel.isCollapsed) {
        document.execCommand(
          "insertHTML",
          false,
          `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer">${raw}</a>&nbsp;`,
        );
      } else {
        document.execCommand("createLink", false, safeUrl);
      }
    }
    setLinkUrl("");
    setOpenDrawer(null);
    syncEmptyState();
    syncActiveFormats();
  };
  const handleClearFormatting = () => {
    if (disabled) return;
    if (!restoreEditorSelection()) return;
    try {
      document.execCommand("removeFormat");
      document.execCommand("formatBlock", false, "<p>");
    } catch {}
    setOpenDrawer(null);
    syncEmptyState();
    syncActiveFormats();
  };
  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const htmlData = e.clipboardData.getData("text/html");
    const plainData = e.clipboardData.getData("text/plain");
    if (htmlData) {
      document.execCommand("insertHTML", false, sanitizeRichHtml(htmlData));
    } else if (plainData) {
      document.execCommand("insertText", false, plainData);
    }
    syncEmptyState();
  };
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      onSubmitShortcut?.();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "x") {
      e.preventDefault();
      runCommand("strikeThrough");
      return;
    }
    // Lightweight Markdown triggers at line start on Space
    if (e.key === " " && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const sel = window.getSelection();
      if (
        sel &&
        sel.isCollapsed &&
        sel.anchorNode?.nodeType === Node.TEXT_NODE
      ) {
        const textBefore = (sel.anchorNode.textContent || "").slice(
          0,
          sel.anchorOffset,
        );
        if (textBefore === "-" || textBefore === "*") {
          e.preventDefault();
          const range = document.createRange();
          range.setStart(sel.anchorNode, 0);
          range.setEnd(sel.anchorNode, sel.anchorOffset);
          sel.removeAllRanges();
          sel.addRange(range);
          document.execCommand("delete");
          runCommand("insertUnorderedList");
          return;
        }
        if (textBefore === "1.") {
          e.preventDefault();
          const range = document.createRange();
          range.setStart(sel.anchorNode, 0);
          range.setEnd(sel.anchorNode, sel.anchorOffset);
          sel.removeAllRanges();
          sel.addRange(range);
          document.execCommand("delete");
          runCommand("insertOrderedList");
          return;
        }
        if (textBefore === ">") {
          e.preventDefault();
          const range = document.createRange();
          range.setStart(sel.anchorNode, 0);
          range.setEnd(sel.anchorNode, sel.anchorOffset);
          sel.removeAllRanges();
          sel.addRange(range);
          document.execCommand("delete");
          toggleBlock("blockquote");
          return;
        }
      }
    }
    if (e.key === "Enter" && !e.shiftKey) {
      if (isInsideTag("blockquote")) {
        const sel = window.getSelection();
        const lineText = sel?.anchorNode?.textContent?.trim() || "";
        if (!lineText) {
          e.preventDefault();
          toggleBlock("blockquote");
          return;
        }
        if (enterToSend) return;
      }
      if (isInsideTag("li")) {
        return;
      }
      if (enterToSend && !e.nativeEvent.isComposing) {
        e.preventDefault();
        onSubmitShortcut?.();
      }
    }
  };
  const activeFontCss = resolveDispatchFontCss(styleMeta.fontId);
  const activeSizePx = resolveDispatchSizePx(styleMeta);
  const toolBtn = (active = false) =>
    `w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 shrink-0 ${
      active
        ? "bg-[#a55f78] text-white shadow-2xs"
        : "text-muted hover:text-[#a55f78] hover:bg-[#fff0f3]"
    }`;
  return (
    <div
      className={`rounded-2xl border bg-white transition-all overflow-hidden ${
        isFocused
          ? "border-[#d990a8] shadow-[0_0_0_3px_rgba(217,144,168,0.12)]"
          : "border-line"
      }`}
    >
      {/* COMPACT, SINGLE-ROW SCROLLABLE FORMATTING BAR ON MOBILE */}
      {toolbarVisible && (
        <div className="px-2.5 py-1.5 bg-[#fcf9fa] border-b border-line/80 space-y-1.5">
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5 flex-1 min-w-0">
              {/* Font Family */}
              <div className="inline-flex items-center px-2 py-0.5 rounded-lg bg-white border border-line hover:border-[#d990a8] transition-colors shrink-0">
                <select
                  aria-label="Choose font family"
                  value={styleMeta.fontId}
                  disabled={disabled}
                  onChange={(e) => {
                    const nextFont = e.target.value as DispatchFontId;
                    ensureDispatchFontLoaded(nextFont);
                    onStyleMetaChange({ ...styleMeta, fontId: nextFont });
                  }}
                  style={{ fontFamily: activeFontCss }}
                  className="bg-transparent text-[11.5px] font-semibold text-ink outline-none cursor-pointer pr-0.5 max-w-[110px]"
                >
                  {DISPATCH_FONTS.map((f) => (
                    <option key={f.id} value={f.id} className="bg-white text-ink">
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
              {/* Size Preset */}
              <div className="inline-flex items-center px-2 py-0.5 rounded-lg bg-white border border-line hover:border-[#d990a8] transition-colors shrink-0">
                <select
                  aria-label="Choose text size"
                  value={styleMeta.sizePreset}
                  disabled={disabled}
                  onChange={(e) =>
                    onStyleMetaChange({
                      ...styleMeta,
                      sizePreset: e.target.value as DispatchSizePreset,
                    })
                  }
                  className="bg-transparent text-[11px] font-bold text-ink outline-none cursor-pointer pr-0.5"
                >
                  {DISPATCH_SIZE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id} className="bg-white text-ink">
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <span className="w-px h-4 bg-line/70 mx-0.5 shrink-0" />
              {/* Core Inline Styles */}
              <button
                type="button"
                disabled={disabled}
                onMouseDown={(e) => {
                  e.preventDefault();
                  runCommand("bold");
                }}
                title="Bold (Ctrl+B)"
                className={toolBtn(activeFormats.bold)}
              >
                <Bold className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={disabled}
                onMouseDown={(e) => {
                  e.preventDefault();
                  runCommand("italic");
                }}
                title="Italic (Ctrl+I)"
                className={toolBtn(activeFormats.italic)}
              >
                <Italic className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={disabled}
                onMouseDown={(e) => {
                  e.preventDefault();
                  runCommand("underline");
                }}
                title="Underline (Ctrl+U)"
                className={toolBtn(activeFormats.underline)}
              >
                <Underline className="w-3.5 h-3.5" />
              </button>
              <span className="w-px h-4 bg-line/70 mx-0.5 shrink-0" />
              {/* Ink & Highlight */}
              <button
                type="button"
                disabled={disabled}
                onMouseDown={(e) => {
                  e.preventDefault();
                  setOpenDrawer((prev) => (prev === "color" ? null : "color"));
                }}
                title="Font Ink Color"
                className={`inline-flex items-center gap-1 px-2 h-7 rounded-lg text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-35 shrink-0 ${
                  openDrawer === "color"
                    ? "bg-[#a55f78] text-white"
                    : "text-muted hover:text-[#a55f78] hover:bg-[#fff0f3]"
                }`}
              >
                <Palette className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Ink</span>
              </button>
              <button
                type="button"
                disabled={disabled}
                onMouseDown={(e) => {
                  e.preventDefault();
                  setOpenDrawer((prev) =>
                    prev === "highlight" ? null : "highlight",
                  );
                }}
                title="Text Highlight"
                className={`inline-flex items-center gap-1 px-2 h-7 rounded-lg text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-35 shrink-0 ${
                  openDrawer === "highlight"
                    ? "bg-[#a55f78] text-white"
                    : "text-muted hover:text-[#a55f78] hover:bg-[#fff0f3]"
                }`}
              >
                <Highlighter className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Highlight</span>
              </button>
            </div>
            {/* Right: More Formatting Tools + Collapse */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={disabled}
                onMouseDown={(e) => {
                  e.preventDefault();
                  setShowMoreTools((prev) => !prev);
                }}
                title="More formatting options (Lists, Quote, Heading, Link, Align)"
                className={`inline-flex items-center gap-1 px-2 h-7 rounded-lg text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-35 ${
                  showMoreTools || openDrawer === "link"
                    ? "bg-[#fff0f3] text-[#a55f78] border border-[#f4c2c2]"
                    : "text-muted hover:text-[#a55f78] hover:bg-[#fff0f3]"
                }`}
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span className="hidden sm:inline">More</span>
              </button>
              {onToggleToolbar && (
                <button
                  type="button"
                  onClick={onToggleToolbar}
                  title="Hide formatting bar"
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-muted hover:text-ink hover:bg-white transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
          {/* Expanded Secondary Tools Row (single scrollable row on mobile) */}
          {showMoreTools && (
            <div className="flex items-center justify-between gap-1 pt-1.5 border-t border-line/60 overflow-x-auto no-scrollbar animate-in fade-in duration-150">
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  disabled={disabled}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    runCommand("strikeThrough");
                  }}
                  title="Strikethrough (Ctrl+Shift+X)"
                  className={toolBtn(activeFormats.strike)}
                >
                  <Strikethrough className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    toggleInlineCode();
                  }}
                  title="Inline Code"
                  className={toolBtn(activeFormats.code)}
                >
                  <Code className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    toggleBlock("h2");
                  }}
                  title="Heading"
                  className={toolBtn(activeFormats.h2)}
                >
                  <Heading2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    runCommand("insertUnorderedList");
                  }}
                  title="Bullet List"
                  className={toolBtn(activeFormats.ul)}
                >
                  <List className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    runCommand("insertOrderedList");
                  }}
                  title="Numbered List"
                  className={toolBtn(activeFormats.ol)}
                >
                  <ListOrdered className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    toggleBlock("blockquote");
                  }}
                  title="Quote Block"
                  className={toolBtn(activeFormats.quote)}
                >
                  <Quote className="w-3.5 h-3.5" />
                </button>
                <span className="w-px h-4 bg-line/70 mx-1 shrink-0" />
                <button
                  type="button"
                  disabled={disabled}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    runCommand("justifyLeft");
                  }}
                  title="Align Left"
                  className={toolBtn(
                    !activeFormats.alignCenter && !activeFormats.alignRight,
                  )}
                >
                  <AlignLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    runCommand("justifyCenter");
                  }}
                  title="Align Center"
                  className={toolBtn(activeFormats.alignCenter)}
                >
                  <AlignCenter className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    runCommand("justifyRight");
                  }}
                  title="Align Right"
                  className={toolBtn(activeFormats.alignRight)}
                >
                  <AlignRight className="w-3.5 h-3.5" />
                </button>
                <span className="w-px h-4 bg-line/70 mx-1 shrink-0" />
                <button
                  type="button"
                  disabled={disabled}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setOpenDrawer((prev) => (prev === "link" ? null : "link"));
                  }}
                  title="Insert Link"
                  className={toolBtn(openDrawer === "link")}
                >
                  <Link2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex items-center gap-0.5 shrink-0 pl-2">
                <button
                  type="button"
                  disabled={disabled}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    runCommand("undo");
                  }}
                  title="Undo"
                  className={toolBtn(false)}
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    runCommand("redo");
                  }}
                  title="Redo"
                  className={toolBtn(false)}
                >
                  <Redo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleClearFormatting();
                  }}
                  title="Clear Formatting"
                  className={toolBtn(false)}
                >
                  <RemoveFormatting className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
          {/* Ink Palette Drawer */}
          {openDrawer === "color" && (
            <div className="pt-1.5 border-t border-line/70 flex flex-wrap items-center gap-1.5 animate-in fade-in duration-150">
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  applyInkColor("reset");
                }}
                title="Reset to default theme ink"
                className="px-2 h-6 rounded-lg bg-white border border-line text-[10.5px] font-bold text-muted hover:text-ink cursor-pointer"
              >
                Reset
              </button>
              {INK_PALETTE.map((sw) => (
                <button
                  key={sw.label}
                  type="button"
                  title={sw.label}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    applyInkColor(sw.value);
                  }}
                  className="w-5 h-5 rounded-full border border-line/90 hover:scale-110 transition-transform cursor-pointer shadow-2xs"
                  style={{ backgroundColor: sw.value }}
                />
              ))}
              <label
                title="Pick any custom font color"
                className="inline-flex items-center gap-1 pl-2 pr-1.5 h-6 rounded-lg bg-white border border-line hover:border-[#d990a8] text-[10.5px] font-bold text-ink cursor-pointer ml-auto"
              >
                <Pipette className="w-3 h-3 text-[#a55f78]" />
                <span>Custom</span>
                <input
                  type="color"
                  value={customInk}
                  onChange={(e) => {
                    setCustomInk(e.target.value);
                    applyInkColor(e.target.value);
                  }}
                  className="w-4 h-4 rounded border-0 p-0 bg-transparent cursor-pointer"
                />
              </label>
            </div>
          )}
          {/* Highlight Palette Drawer */}
          {openDrawer === "highlight" && (
            <div className="pt-1.5 border-t border-line/70 flex flex-wrap items-center gap-1.5 animate-in fade-in duration-150">
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  applyHighlightColor("reset");
                }}
                title="Remove highlight"
                className="px-2 h-6 rounded-lg bg-white border border-line text-[10.5px] font-bold text-muted hover:text-ink cursor-pointer"
              >
                None
              </button>
              {HIGHLIGHT_PALETTE.map((sw) => (
                <button
                  key={sw.label}
                  type="button"
                  title={sw.label}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    applyHighlightColor(sw.value);
                  }}
                  className="w-5 h-5 rounded-full border border-line/90 hover:scale-110 transition-transform cursor-pointer shadow-2xs"
                  style={{ backgroundColor: sw.swatch }}
                />
              ))}
              <label
                title="Pick any custom highlight tint"
                className="inline-flex items-center gap-1 pl-2 pr-1.5 h-6 rounded-lg bg-white border border-line hover:border-[#d990a8] text-[10.5px] font-bold text-ink cursor-pointer ml-auto"
              >
                <Pipette className="w-3 h-3 text-[#a55f78]" />
                <span>Custom</span>
                <input
                  type="color"
                  value={customHighlight}
                  onChange={(e) => {
                    setCustomHighlight(e.target.value);
                    applyHighlightColor(hexToSoftRgba(e.target.value, 0.34));
                  }}
                  className="w-4 h-4 rounded border-0 p-0 bg-transparent cursor-pointer"
                />
              </label>
            </div>
          )}
          {/* Link Drawer */}
          {openDrawer === "link" && (
            <form
              onSubmit={handleApplyLink}
              className="pt-1.5 border-t border-line/70 flex items-center gap-1.5 animate-in fade-in duration-150"
            >
              <input
                type="text"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="Paste URL (https://...)"
                autoFocus
                className="flex-1 px-2.5 py-1 rounded-lg border border-line bg-white text-[12px] outline-none focus:border-[#d990a8]"
              />
              <button
                type="submit"
                className="px-2.5 py-1 rounded-lg bg-[#a55f78] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Check className="w-3 h-3" />
                <span>Apply</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpenDrawer(null);
                  setLinkUrl("");
                }}
                className="p-1 rounded-lg text-muted hover:text-ink cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </form>
          )}
        </div>
      )}
      {/* THEME-SAFE RESIZABLE WRITING SURFACE */}
      <div className="moonday-chat-editor-surface flex items-end gap-2.5 bg-white px-3 py-2.5">
        {!toolbarVisible && onToggleToolbar && (
          <button
            type="button"
            onClick={onToggleToolbar}
            title="Show rich text formatting studio"
            className="w-9 h-9 mb-0.5 rounded-xl bg-[#fcf9fa] border border-line text-muted hover:text-[#a55f78] hover:border-[#d990a8] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <Type className="w-3.5 h-3.5" />
          </button>
        )}
        <div className="relative flex-1 min-w-0">
          {isEmpty && (
            <div
              style={{
                fontFamily: activeFontCss,
                fontSize: `${activeSizePx}px`,
              }}
              className="pointer-events-none absolute inset-x-2 top-2 text-muted/60 italic select-none truncate"
            >
              {placeholder}
            </div>
          )}
          <div
            ref={editorRef}
            contentEditable={!disabled}
            suppressContentEditableWarning
            spellCheck
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            onInput={syncEmptyState}
            onPaste={handlePaste}
            onKeyDown={handleKeyDown}
            style={{
              fontFamily: activeFontCss,
              fontSize: `${activeSizePx}px`,
              height: `${editorHeightPx}px`,
            }}
            className={`moonday-chat-editor-box overflow-y-auto px-2 py-2 outline-none text-ink notes-scroll ${RICH_PROSE_CLASSES}`}
          />
        </div>
        {sendButtonSlot && (
          <div className="shrink-0 mb-0.5">{sendButtonSlot}</div>
        )}
      </div>
    </div>
  );
});
export default PartnerRichTextEditor;