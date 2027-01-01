"use client";

import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
} from "react";
import { createClient } from "@/utils/supabase/client";
import { format, parseISO, subDays, differenceInCalendarDays } from "date-fns";
import {
  Search,
  Plus,
  Save,
  Trash2,
  Tag,
  BookOpen,
  Calendar as CalendarIcon,
  PenLine,
  X,
  Sparkles,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Link as LinkIcon,
  List,
  ListOrdered,
  CheckSquare,
  Type,
  Highlighter,
  RemoveFormatting,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Quote,
  Heading1,
  Heading2,
  Minus,
  Undo2,
  Redo2,
  Maximize2,
  Minimize2,
  Mic,
  MicOff,
  Star,
  Download,
  Copy,
  Check,
  LayoutGrid,
  Rows3,
  Clock,
  Flame,
  FileText,
  ArrowUpDown,
  Wand2,
  Eye,
  Feather,
  SlidersHorizontal,
  Pin,
  Volume2,
  VolumeX,
  Play,
  Pause,
  RotateCcw,
  Columns,
  Code,
  Replace,
  Layers,
  BookMarked,
  FileJson,
  Printer,
  Shuffle,
  Music,
  Upload,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useOfflineResilience,
  SaveStatusBadge,
  NetworkStatusBanner,
} from "@/components/NetworkResilience";
import { buildSyncTimestamps } from "@/utils/offlineTimestamps";
import { readInstantCache, writeInstantCache } from "@/utils/sanctuaryCache";
import { appendUserFirstNameToTitle } from "@/utils/userTabTitle";
import { useUserFirstName } from "@/components/TabTitleSync";
import {
  trackJournalActivity,
  type TrackJournalEventInput,
} from "@/utils/journalTelemetry";


// ============================================================================
// CUSTOM MOONDAY DUOTONE SVG EMBLEMS 
// ============================================================================

type SanctuaryGlyphName =
  | "journal"
  | "leaf"
  | "sparkle"
  | "crescent"
  | "blossom"
  | "droplet"
  | "wave"
  | "flame"
  | "pine"
  | "sun"
  | "cloudSun"
  | "rain"
  | "breeze"
  | "candle"
  | "innerWinter"
  | "sprout"
  | "innerSummer"
  | "autumnLeaf"
  | "batteryLow"
  | "balance"
  | "bolt"
  | "mug"
  | "hourglass"
  | "heart"
  | "mirror"
  | "dove"
  | "envelope"
  | "lifebuoy"
  | "compass"
  | "brain"
  | "circle"
  | "shield"
  | "flashlight"
  | "calendar"
  | "home"
  | "laptop"
  | "trophy"
  | "gear"
  | "diamond"
  | "mic"
  | "telescope"
  | "ribbon"
  | "hearts"
  | "speech"
  | "users"
  | "pillar"
  | "books"
  | "quill"
  | "crystal"
  | "refresh"
  | "lotus"
  | "stars";

const SanctuaryGlyph = ({
  name,
  className = "w-3.5 h-3.5",
  color,
}: {
  name: SanctuaryGlyphName;
  className?: string;
  color?: string;
}) => {
  const shared = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: color || "currentColor",
    strokeWidth: 1.75,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className: `inline-block shrink-0 ${className}`,
    "aria-hidden": true as const,
  };

  switch (name) {
    case "journal":
      return (
        <svg {...shared}>
          <rect
            x="4"
            y="3"
            width="15"
            height="18"
            rx="3"
            fill="currentColor"
            fillOpacity="0.14"
          />
          <path d="M8 3v18M12 8h4M12 12h4M12 16h2.5" />
        </svg>
      );
    case "leaf":
      return (
        <svg {...shared}>
          <path
            d="M19 4C11 4 6 9 6 17c8 0 13-5 13-13Z"
            fill="currentColor"
            fillOpacity="0.16"
          />
          <path d="M5 19c2.5-2.5 5.5-5.5 9-9" />
        </svg>
      );
    case "sparkle":
      return (
        <svg {...shared}>
          <path
            d="M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6-5.6-1.9 5.6-1.9L12 3Z"
            fill="currentColor"
            fillOpacity="0.18"
          />
          <path d="M19 3v3M20.5 4.5h-3M5 17v2.5M6.25 18.25h-2.5" />
        </svg>
      );
    case "crescent":
      return (
        <svg {...shared}>
          <path
            d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5Z"
            fill="currentColor"
            fillOpacity="0.18"
          />
          <path d="M16.5 6.5l.7 1.4 1.4.7-1.4.7-.7 1.4-.7-1.4-1.4-.7 1.4-.7.7-1.4Z" />
        </svg>
      );
    case "blossom":
      return (
        <svg {...shared}>
          <circle
            cx="12"
            cy="12"
            r="2.2"
            fill="currentColor"
            fillOpacity="0.28"
          />
          <path
            d="M12 4.5a2.8 2.8 0 0 1 2.4 4.2A2.8 2.8 0 0 1 18.5 13a2.8 2.8 0 0 1-3.3 3.7A2.8 2.8 0 0 1 12 19.5a2.8 2.8 0 0 1-3.2-2.8A2.8 2.8 0 0 1 5.5 13a2.8 2.8 0 0 1 4.1-4.3A2.8 2.8 0 0 1 12 4.5Z"
            fill="currentColor"
            fillOpacity="0.12"
          />
        </svg>
      );
    case "droplet":
      return (
        <svg {...shared}>
          <path
            d="M12 3.5C12 3.5 6.5 10 6.5 14.2a5.5 5.5 0 0 0 11 0C17.5 10 12 3.5 12 3.5Z"
            fill="currentColor"
            fillOpacity="0.18"
          />
          <path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5" />
        </svg>
      );
    case "wave":
      return (
        <svg {...shared}>
          <path d="M3 10c2-2 4-2 6 0s4 2 6 0 4-2 6 0" />
          <path d="M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0" />
          <path
            d="M5 19c1.8-1.4 3.6-1.4 5.4 0 1.8 1.4 3.6 1.4 5.4 0"
            opacity="0.65"
          />
        </svg>
      );
    case "flame":
      return (
        <svg {...shared}>
          <path
            d="M12 3c2.5 3 5.5 5.6 5.5 10a5.5 5.5 0 1 1-11 0c0-2.7 1.4-4.8 2.8-6.4.2 1.7 1.2 2.8 2.4 2.8-.6-2.4-.5-4.4.3-6.4Z"
            fill="currentColor"
            fillOpacity="0.18"
          />
        </svg>
      );
    case "pine":
      return (
        <svg {...shared}>
          <path
            d="M12 3l-5 7h3l-4 7h12l-4-7h3l-5-7Z"
            fill="currentColor"
            fillOpacity="0.16"
          />
          <path d="M12 17v4M9.5 21h5" />
        </svg>
      );
    case "sun":
    case "innerSummer":
      return (
        <svg {...shared}>
          <circle
            cx="12"
            cy="12"
            r="4.2"
            fill="currentColor"
            fillOpacity="0.2"
          />
          <path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6" />
        </svg>
      );
    case "cloudSun":
      return (
        <svg {...shared}>
          <path d="M12 4V2.5M17.2 6.2l1.1-1.1M7.2 6.8A3.8 3.8 0 0 1 14 7.5" />
          <path
            d="M7.5 18.5h9a3.5 3.5 0 0 0 .4-7 4.8 4.8 0 0 0-9.2-1A3.6 3.6 0 0 0 7.5 18.5Z"
            fill="currentColor"
            fillOpacity="0.15"
          />
        </svg>
      );
    case "rain":
      return (
        <svg {...shared}>
          <path
            d="M7 14h9.5a3.2 3.2 0 0 0 .4-6.4 4.6 4.6 0 0 0-8.9-1A3.4 3.4 0 0 0 7 14Z"
            fill="currentColor"
            fillOpacity="0.15"
          />
          <path d="M8.5 17.5l-1 2.5M12.5 17.5l-1 2.5M16.5 17.5l-1 2.5" />
        </svg>
      );
    case "breeze":
      return (
        <svg {...shared}>
          <path d="M3 9h10.5a2.5 2.5 0 1 0-2.4-3" />
          <path d="M3 13.5h14a2.5 2.5 0 1 1-2.4 3" />
          <path d="M5 17.5h6" opacity="0.7" />
        </svg>
      );
    case "candle":
      return (
        <svg {...shared}>
          <path
            d="M12 3.5c1.5 1.8 2 3.2 2 4.3a2 2 0 1 1-4 0c0-1.1.5-2.5 2-4.3Z"
            fill="currentColor"
            fillOpacity="0.22"
          />
          <rect
            x="8"
            y="12"
            width="8"
            height="9"
            rx="1.5"
            fill="currentColor"
            fillOpacity="0.14"
          />
          <path d="M12 9.8V12" />
        </svg>
      );
    case "innerWinter":
      return (
        <svg {...shared}>
          <path
            d="M12 3.5C12 3.5 7 9.6 7 13.8a5 5 0 0 0 10 0C17 9.6 12 3.5 12 3.5Z"
            fill="currentColor"
            fillOpacity="0.22"
          />
          <path d="M12 10.5v5.5M9.8 13.2h4.4" />
        </svg>
      );
    case "sprout":
      return (
        <svg {...shared}>
          <path d="M12 20V11" />
          <path
            d="M12 12c0-4.2 3-7 7-7 0 4.2-3 7-7 7Z"
            fill="currentColor"
            fillOpacity="0.18"
          />
          <path
            d="M12 14c0-3.2-2.4-5.5-5.8-5.5 0 3.2 2.4 5.5 5.8 5.5Z"
            fill="currentColor"
            fillOpacity="0.12"
          />
          <path d="M8 20h8" />
        </svg>
      );
    case "autumnLeaf":
      return (
        <svg {...shared}>
          <path
            d="M12 3l2.2 4.3 4.3-1-1.7 4.2 3.2 2.5-4.2 1.2.6 3.3-4.4-1.8-4.4 1.8.6-3.3L4 13l3.2-2.5-1.7-4.2 4.3 1L12 3Z"
            fill="currentColor"
            fillOpacity="0.16"
          />
          <path d="M12 16v5" />
        </svg>
      );
    case "batteryLow":
      return (
        <svg {...shared}>
          <rect
            x="3"
            y="7.5"
            width="16"
            height="9"
            rx="2"
            fill="currentColor"
            fillOpacity="0.12"
          />
          <path d="M21 10.5v3M7 10.5v3" />
        </svg>
      );
    case "balance":
      return (
        <svg {...shared}>
          <path d="M12 4v16M7 20h10M5 8h14" />
          <path
            d="M5 8l-2.5 5.5a3 3 0 0 0 5 0L5 8ZM19 8l-2.5 5.5a3 3 0 0 0 5 0L19 8Z"
            fill="currentColor"
            fillOpacity="0.15"
          />
        </svg>
      );
    case "bolt":
      return (
        <svg {...shared}>
          <path
            d="M13 2.5L5.5 13h5.5l-1 8.5L18.5 11H13l0-8.5Z"
            fill="currentColor"
            fillOpacity="0.2"
          />
        </svg>
      );
    case "mug":
      return (
        <svg {...shared}>
          <path
            d="M5 9h10v6.5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V9Z"
            fill="currentColor"
            fillOpacity="0.15"
          />
          <path d="M15 10.5h2a2.2 2.2 0 1 1 0 4.4h-2M8.5 5.5c0-1 .8-1.5.8-2.3M12 5.5c0-1 .8-1.5.8-2.3" />
        </svg>
      );
    case "hourglass":
      return (
        <svg {...shared}>
          <path d="M6.5 3.5h11M6.5 20.5h11" />
          <path
            d="M7.5 3.5c0 4.2 4.5 6.3 4.5 8.5s-4.5 4.3-4.5 8.5h9c0-4.2-4.5-6.3-4.5-8.5s4.5-4.3 4.5-8.5h-9Z"
            fill="currentColor"
            fillOpacity="0.14"
          />
        </svg>
      );
    case "heart":
      return (
        <svg {...shared}>
          <path
            d="M12 20s-7-4.5-7-10a4.2 4.2 0 0 1 7-3.1A4.2 4.2 0 0 1 19 10c0 5.5-7 10-7 10Z"
            fill="currentColor"
            fillOpacity="0.18"
          />
        </svg>
      );
    case "hearts":
      return (
        <svg {...shared}>
          <path
            d="M9.5 17.5S4 14 4 9.8a3.2 3.2 0 0 1 5.5-2.2A3.2 3.2 0 0 1 15 9.8c0 4.2-5.5 7.7-5.5 7.7Z"
            fill="currentColor"
            fillOpacity="0.18"
          />
          <path d="M16 14.5c2.2-1.4 4-3.1 4-5.2a2.4 2.4 0 0 0-4-1.7" />
        </svg>
      );
    case "mirror":
      return (
        <svg {...shared}>
          <ellipse
            cx="12"
            cy="10"
            rx="5.5"
            ry="6.8"
            fill="currentColor"
            fillOpacity="0.14"
          />
          <path d="M10 7.5l2.5-2.5M12 16.8v4.2M9.5 21h5" />
        </svg>
      );
    case "dove":
      return (
        <svg {...shared}>
          <path
            d="M18.5 7.5c-2.5 0-4.2 1.2-5.2 2.5C11.8 7 9.2 5.5 6 5.5c.8 3.2 2.4 5.4 4.8 6.8-2.2 1.3-4.6 2-6.8 2 2.5 2.4 6.2 3.4 9.7 2.2 3.1-1.1 5.2-4 5.8-7.4l1.5-1.1-2.5-.5Z"
            fill="currentColor"
            fillOpacity="0.16"
          />
        </svg>
      );
    case "envelope":
      return (
        <svg {...shared}>
          <rect
            x="3.5"
            y="5.5"
            width="17"
            height="13"
            rx="2.5"
            fill="currentColor"
            fillOpacity="0.14"
          />
          <path d="M4.5 7l7.5 5.5L19.5 7" />
        </svg>
      );
    case "lifebuoy":
      return (
        <svg {...shared}>
          <circle
            cx="12"
            cy="12"
            r="8.5"
            fill="currentColor"
            fillOpacity="0.12"
          />
          <circle cx="12" cy="12" r="3.5" fill="white" />
          <path d="M6.2 6.2l3.3 3.3M14.5 14.5l3.3 3.3M17.8 6.2l-3.3 3.3M9.5 14.5l-3.3 3.3" />
        </svg>
      );
    case "compass":
      return (
        <svg {...shared}>
          <circle
            cx="12"
            cy="12"
            r="8.5"
            fill="currentColor"
            fillOpacity="0.12"
          />
          <path
            d="M15.6 8.4l-2.1 5.1-5.1 2.1 2.1-5.1 5.1-2.1Z"
            fill="currentColor"
            fillOpacity="0.24"
          />
        </svg>
      );
    case "brain":
      return (
        <svg {...shared}>
          <path
            d="M9.5 5.5a3 3 0 0 0-3 3c-1.5.5-2.5 1.8-2.5 3.5a3.5 3.5 0 0 0 2.2 3.2A3 3 0 0 0 9.5 19h5a3 3 0 0 0 3.3-3.8A3.5 3.5 0 0 0 20 12c0-1.7-1-3-2.5-3.5a3 3 0 0 0-3-3 2.8 2.8 0 0 0-5 0Z"
            fill="currentColor"
            fillOpacity="0.14"
          />
          <path d="M12 5v14" />
        </svg>
      );
    case "circle":
      return (
        <svg {...shared}>
          <circle
            cx="12"
            cy="12"
            r="8.5"
            fill="currentColor"
            fillOpacity="0.1"
          />
          <circle
            cx="12"
            cy="12"
            r="4"
            fill="currentColor"
            fillOpacity="0.22"
          />
        </svg>
      );
    case "shield":
      return (
        <svg {...shared}>
          <path
            d="M12 3l7 3v5.5c0 4.6-3 7.8-7 9.5-4-1.7-7-4.9-7-9.5V6l7-3Z"
            fill="currentColor"
            fillOpacity="0.16"
          />
          <path d="M9.2 12.2l1.9 1.9 3.8-4" />
        </svg>
      );
    case "flashlight":
      return (
        <svg {...shared}>
          <path
            d="M15 4l5 5-2 2-5-5 2-2ZM13 6L5 14v5h5l8-8"
            fill="currentColor"
            fillOpacity="0.15"
          />
        </svg>
      );
    case "calendar":
      return (
        <svg {...shared}>
          <rect
            x="4"
            y="5"
            width="16"
            height="15"
            rx="2.5"
            fill="currentColor"
            fillOpacity="0.14"
          />
          <path d="M8 3v4M16 3v4M4 10h16" />
        </svg>
      );
    case "home":
      return (
        <svg {...shared}>
          <path
            d="M4 11l8-7 8 7v8.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19.5V11Z"
            fill="currentColor"
            fillOpacity="0.15"
          />
          <path d="M9.5 21v-6h5v6" />
        </svg>
      );
    case "laptop":
      return (
        <svg {...shared}>
          <rect
            x="4.5"
            y="5"
            width="15"
            height="11"
            rx="2"
            fill="currentColor"
            fillOpacity="0.14"
          />
          <path d="M2.5 19h19" />
        </svg>
      );
    case "trophy":
      return (
        <svg {...shared}>
          <path
            d="M7 4h10v5a5 5 0 0 1-10 0V4Z"
            fill="currentColor"
            fillOpacity="0.18"
          />
          <path d="M7 6H4.5a2 2 0 0 0 0 4H7M17 6h2.5a2 2 0 0 1 0 4H17M12 14v5M8.5 19h7" />
        </svg>
      );
    case "gear":
      return (
        <svg {...shared}>
          <circle
            cx="12"
            cy="12"
            r="3.2"
            fill="currentColor"
            fillOpacity="0.2"
          />
          <path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6L18 18M18 6l-1.4 1.4M7.4 16.6L6 18" />
        </svg>
      );
    case "diamond":
      return (
        <svg {...shared}>
          <path
            d="M6.5 4.5h11L21 9.5 12 20 3 9.5l3.5-5Z"
            fill="currentColor"
            fillOpacity="0.16"
          />
          <path d="M3 9.5h18M9 4.5l3 15.5 3-15.5" />
        </svg>
      );
    case "mic":
      return (
        <svg {...shared}>
          <rect
            x="9"
            y="3.5"
            width="6"
            height="10"
            rx="3"
            fill="currentColor"
            fillOpacity="0.18"
          />
          <path d="M6 11.5a6 6 0 0 0 12 0M12 17.5V21M9 21h6" />
        </svg>
      );
    case "telescope":
      return (
        <svg {...shared}>
          <path
            d="M4 11l14-5 2 5-14 5-2-5Z"
            fill="currentColor"
            fillOpacity="0.16"
          />
          <path d="M11 13.5L8 20M13 13l3 7" />
        </svg>
      );
    case "ribbon":
      return (
        <svg {...shared}>
          <circle
            cx="12"
            cy="10"
            r="4"
            fill="currentColor"
            fillOpacity="0.18"
          />
          <path d="M9.5 13.5L7 20l5-2.2L17 20l-2.5-6.5" />
        </svg>
      );
    case "speech":
      return (
        <svg {...shared}>
          <path
            d="M4.5 6.5A2.5 2.5 0 0 1 7 4h10a2.5 2.5 0 0 1 2.5 2.5v7A2.5 2.5 0 0 1 17 16H10l-4.5 3.5V16H7a2.5 2.5 0 0 1-2.5-2.5v-7Z"
            fill="currentColor"
            fillOpacity="0.14"
          />
          <path d="M8.5 9.5h7M8.5 12.5h4.5" />
        </svg>
      );
    case "users":
      return (
        <svg {...shared}>
          <circle
            cx="9.5"
            cy="8.5"
            r="3"
            fill="currentColor"
            fillOpacity="0.18"
          />
          <path d="M4 19a5.5 5.5 0 0 1 11 0M16 7a2.5 2.5 0 1 1 0 5M17 14.5a4.2 4.2 0 0 1 3 4.5" />
        </svg>
      );
    case "pillar":
      return (
        <svg {...shared}>
          <path d="M5 5h14M6 8h12M5 19h14" />
          <path
            d="M7.5 8v11M12 8v11M16.5 8v11"
            fill="currentColor"
            fillOpacity="0.15"
          />
        </svg>
      );
    case "books":
      return (
        <svg {...shared}>
          <rect
            x="4"
            y="4"
            width="4.5"
            height="16"
            rx="1"
            fill="currentColor"
            fillOpacity="0.16"
          />
          <rect
            x="9.5"
            y="6"
            width="4.5"
            height="14"
            rx="1"
            fill="currentColor"
            fillOpacity="0.1"
          />
          <path d="M15.5 5.5l4.2 14.5" />
        </svg>
      );
    case "quill":
      return (
        <svg {...shared}>
          <path
            d="M19.5 4.5C13 4.5 7.5 9.5 6 16.5l1.5 1.5c7-1.5 12-7 12-13.5Z"
            fill="currentColor"
            fillOpacity="0.16"
          />
          <path d="M5 19l8-8" />
        </svg>
      );
    case "crystal":
      return (
        <svg {...shared}>
          <path
            d="M12 3l6.5 6.5L12 21 5.5 9.5 12 3Z"
            fill="currentColor"
            fillOpacity="0.16"
          />
          <path d="M5.5 9.5h13M12 3v18" />
        </svg>
      );
    case "refresh":
      return (
        <svg {...shared}>
          <path d="M19 8.5A7.5 7.5 0 0 0 6.4 6.4L4.5 8.5M4.5 4.5v4h4" />
          <path d="M5 15.5a7.5 7.5 0 0 0 12.6 2.1l1.9-2.1M19.5 19.5v-4h-4" />
        </svg>
      );
    case "lotus":
      return (
        <svg {...shared}>
          <path
            d="M12 5.5c2.2 2.4 3.2 5.2 3.2 8.2 0 2.2-1.4 3.8-3.2 3.8s-3.2-1.6-3.2-3.8c0-3 1-5.8 3.2-8.2Z"
            fill="currentColor"
            fillOpacity="0.18"
          />
          <path d="M8.8 14.2C6.4 13.4 4.8 11.4 4.5 9c2.5.4 4.6 1.8 5.5 3.6M15.2 14.2c2.4-.8 4-2.8 4.3-5.2-2.5.4-4.6 1.8-5.5 3.6M6 18.5h12" />
        </svg>
      );
    case "stars":
      return (
        <svg {...shared}>
          <path
            d="M11 4l1.5 4.2L16.7 9.7l-4.2 1.5L11 15.4l-1.5-4.2-4.2-1.5 4.2-1.5L11 4Z"
            fill="currentColor"
            fillOpacity="0.18"
          />
          <path d="M17.5 14l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9.9-2.3Z" />
        </svg>
      );
    default:
      return (
        <svg {...shared}>
          <circle
            cx="12"
            cy="12"
            r="5"
            fill="currentColor"
            fillOpacity="0.16"
          />
        </svg>
      );
  }
};

const SUGGESTED_JOURNAL_TAGS = [
  "gratitude",
  "reflection",
  "self-care",
  "mood",
  "vent",
  "milestone",
  "dream",
  "healing",
  "boundaries",
  "growth",
  "poetry",
  "therapy",
];

const MOOD_AURAS: Array<{
  id: string;
  label: string;
  glyph: SanctuaryGlyphName;
  tag: string;
  color: string;
}> = [
  {
    id: "peaceful",
    label: "Peaceful",
    glyph: "leaf",
    tag: "mood:peaceful",
    color: "#10b981",
  },
  {
    id: "grateful",
    label: "Grateful",
    glyph: "sparkle",
    tag: "mood:grateful",
    color: "#d97706",
  },
  {
    id: "reflective",
    label: "Reflective",
    glyph: "crescent",
    tag: "mood:reflective",
    color: "#7c3aed",
  },
  {
    id: "radiant",
    label: "Radiant",
    glyph: "blossom",
    tag: "mood:radiant",
    color: "#db2777",
  },
  {
    id: "tender",
    label: "Tender",
    glyph: "droplet",
    tag: "mood:tender",
    color: "#2563eb",
  },
  {
    id: "releasing",
    label: "Releasing",
    glyph: "wave",
    tag: "mood:releasing",
    color: "#0891b2",
  },
  {
    id: "inspired",
    label: "Inspired",
    glyph: "flame",
    tag: "mood:inspired",
    color: "#ea580c",
  },
  {
    id: "grounded",
    label: "Grounded",
    glyph: "pine",
    tag: "mood:grounded",
    color: "#a55f78",
  },
];

const WEATHER_STAMPS: Array<{
  id: string;
  label: string;
  glyph: SanctuaryGlyphName;
  tag: string;
}> = [
  { id: "sunny", label: "Sunny", glyph: "sun", tag: "weather:sunny" },
  {
    id: "cloudy",
    label: "Soft Clouds",
    glyph: "cloudSun",
    tag: "weather:cloudy",
  },
  { id: "rainy", label: "Rainy", glyph: "rain", tag: "weather:rainy" },
  { id: "breezy", label: "Breezy", glyph: "breeze", tag: "weather:breezy" },
  { id: "cozy", label: "Cozy Night", glyph: "candle", tag: "weather:cozy" },
];

const CYCLE_SEASONS: Array<{
  id: string;
  label: string;
  glyph: SanctuaryGlyphName;
  tag: string;
}> = [
  {
    id: "menstrual",
    label: "Inner Winter (Menses)",
    glyph: "innerWinter",
    tag: "phase:menstrual",
  },
  {
    id: "follicular",
    label: "Inner Spring (Follicular)",
    glyph: "sprout",
    tag: "phase:follicular",
  },
  {
    id: "ovulatory",
    label: "Inner Summer (Ovulatory)",
    glyph: "innerSummer",
    tag: "phase:ovulatory",
  },
  {
    id: "luteal",
    label: "Inner Autumn (Luteal)",
    glyph: "autumnLeaf",
    tag: "phase:luteal",
  },
];

const ENERGY_LEVELS: Array<{
  id: string;
  label: string;
  glyph: SanctuaryGlyphName;
  tag: string;
}> = [
  {
    id: "low",
    label: "Restorative (Low)",
    glyph: "batteryLow",
    tag: "energy:low",
  },
  { id: "steady", label: "Balanced", glyph: "balance", tag: "energy:steady" },
  { id: "vibrant", label: "High Flow", glyph: "bolt", tag: "energy:vibrant" },
];

const FONT_SIZES = [
  { label: "Very Tiny", size: "12px" },
  { label: "Tiny", size: "14px" },
  { label: "Small", size: "16px" },
  { label: "Medium", size: "18px" },
  { label: "Normal (Default)", size: "21px" },
  { label: "Large", size: "24px" },
  { label: "Extra Large", size: "30px" },
  { label: "Huge", size: "38px" },
];

const JOURNAL_BASE_GOOGLE_FONTS_URL =
  "https://fonts.googleapis.com/css2?family=Caveat:wght@400;600;700&family=Cormorant+Garamond:ital,wght@0,400;0,600;0,700;1,400&family=Inter:wght@400;600;700&family=JetBrains+Mono:wght@400;600;700&family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&family=Lora:ital,wght@0,400;0,600;0,700;1,400&display=swap";

const FONT_FAMILIES = [
  {
    id: "serif",
    label: "Literary Serif (Lora)",
    css: "'Lora', 'Georgia', 'Cambria', serif",
    sizeOffset: 0,
    baselineRatio: 0.8,
  },
  {
    id: "sans",
    label: "Editorial Sans (Inter)",
    css: "'Inter', system-ui, -apple-system, sans-serif",
    sizeOffset: 0,
    baselineRatio: 0.79,
  },
  {
    id: "classic",
    label: "Book Baskerville",
    css: "'Libre Baskerville', 'Baskerville', 'Georgia', serif",
    sizeOffset: 0,
    baselineRatio: 0.8,
  },
  {
    id: "humanist",
    label: "Editorial Garamond",
    css: "'Cormorant Garamond', 'Optima', 'Georgia', serif",
    sizeOffset: 1,
    baselineRatio: 0.77,
  },
  {
    id: "mono",
    label: "Typewriter Mono",
    css: "'JetBrains Mono', ui-monospace, 'SFMono-Regular', monospace",
    sizeOffset: -1,
    baselineRatio: 0.8,
  },
  {
    id: "cursive",
    label: "Poetic Script (Caveat)",
    css: "'Caveat', 'Segoe Script', 'Apple Chancery', cursive",
    sizeOffset: 3,
    baselineRatio: 0.74,
  },
  {
    id: "fantasy",
    label: "Fantasy (Lobster)",
    css: "'Lobster', 'Comic Sans MS', cursive",
    sizeOffset: 2,
    baselineRatio: 0.75,
  },

  {
    id: "amatic_sc",
    label: "Amatic SC",
    css: "'Amatic SC', cursive",
    sizeOffset: 4,
    baselineRatio: 0.76,
  },
  {
    id: "arial",
    label: "Arial",
    css: "Arial, Helvetica, sans-serif",
    sizeOffset: 0,
    baselineRatio: 0.79,
  },
  {
    id: "caveat",
    label: "Caveat",
    css: "'Caveat', cursive",
    sizeOffset: 3,
    baselineRatio: 0.74,
  },
  {
    id: "comfortaa",
    label: "Comfortaa",
    css: "'Comfortaa', sans-serif",
    sizeOffset: -1,
    baselineRatio: 0.79,
  },
  {
    id: "comic_sans",
    label: "Comic Sans MS",
    css: "'Comic Sans MS', 'Chalkboard SE', cursive",
    sizeOffset: -1,
    baselineRatio: 0.79,
  },
  {
    id: "courier_new",
    label: "Courier New",
    css: "'Courier New', Courier, monospace",
    sizeOffset: -1,
    baselineRatio: 0.8,
  },
  {
    id: "eb_garamond",
    label: "EB Garamond",
    css: "'EB Garamond', Georgia, serif",
    sizeOffset: 1,
    baselineRatio: 0.78,
  },
  {
    id: "georgia",
    label: "Georgia",
    css: "Georgia, serif",
    sizeOffset: 0,
    baselineRatio: 0.8,
  },
  {
    id: "impact",
    label: "Impact",
    css: "Impact, Haettenschweiler, 'Arial Narrow Bold', sans-serif",
    sizeOffset: 0,
    baselineRatio: 0.81,
  },
  {
    id: "lexend",
    label: "Lexend",
    css: "'Lexend', sans-serif",
    sizeOffset: -1,
    baselineRatio: 0.79,
  },
  {
    id: "lobster",
    label: "Lobster",
    css: "'Lobster', cursive",
    sizeOffset: 1,
    baselineRatio: 0.77,
  },
  {
    id: "lora",
    label: "Lora",
    css: "'Lora', Georgia, serif",
    sizeOffset: 0,
    baselineRatio: 0.8,
  },
  {
    id: "merriweather",
    label: "Merriweather",
    css: "'Merriweather', Georgia, serif",
    sizeOffset: -1,
    baselineRatio: 0.81,
  },
  {
    id: "montserrat",
    label: "Montserrat",
    css: "'Montserrat', sans-serif",
    sizeOffset: -1,
    baselineRatio: 0.79,
  },
  {
    id: "nunito",
    label: "Nunito",
    css: "'Nunito', sans-serif",
    sizeOffset: 0,
    baselineRatio: 0.79,
  },
  {
    id: "oswald",
    label: "Oswald",
    css: "'Oswald', sans-serif",
    sizeOffset: 0,
    baselineRatio: 0.8,
  },
  {
    id: "pacifico",
    label: "Pacifico",
    css: "'Pacifico', cursive",
    sizeOffset: 1,
    baselineRatio: 0.74,
  },
  {
    id: "playfair_display",
    label: "Playfair Display",
    css: "'Playfair Display', Georgia, serif",
    sizeOffset: 0,
    baselineRatio: 0.79,
  },
  {
    id: "roboto",
    label: "Roboto",
    css: "'Roboto', sans-serif",
    sizeOffset: 0,
    baselineRatio: 0.79,
  },
  {
    id: "roboto_mono",
    label: "Roboto Mono",
    css: "'Roboto Mono', ui-monospace, monospace",
    sizeOffset: -1,
    baselineRatio: 0.8,
  },
  {
    id: "roboto_serif",
    label: "Roboto Serif",
    css: "'Roboto Serif', Georgia, serif",
    sizeOffset: -1,
    baselineRatio: 0.8,
  },
  {
    id: "spectral",
    label: "Spectral",
    css: "'Spectral', Georgia, serif",
    sizeOffset: 0,
    baselineRatio: 0.79,
  },
  {
    id: "times_new_roman",
    label: "Times New Roman",
    css: "'Times New Roman', Times, serif",
    sizeOffset: 1,
    baselineRatio: 0.8,
  },
  {
    id: "trebuchet_ms",
    label: "Trebuchet MS",
    css: "'Trebuchet MS', Helvetica, sans-serif",
    sizeOffset: 0,
    baselineRatio: 0.79,
  },
  {
    id: "verdana",
    label: "Verdana",
    css: "Verdana, Geneva, sans-serif",
    sizeOffset: -1,
    baselineRatio: 0.8,
  },
  {
    id: "custom",
    label: "Custom Google Font...",
    css: "'Lora', 'Georgia', serif",
    sizeOffset: 0,
    baselineRatio: 0.79,
  },
] as const;

type FontFamilyId = (typeof FONT_FAMILIES)[number]["id"];

const PAPER_CANVASES = [
  { id: "blank", label: "Alabaster Blank", badge: "Clean" },
  { id: "ruled", label: "Ruled Stationery", badge: "Lines" },
  { id: "dots", label: "Dot Matrix", badge: "Dots" },
  { id: "grid", label: "Square Graph", badge: "Grid" },
  { id: "cornell", label: "Cornell Margin", badge: "Study" },
  { id: "linen", label: "Botanical Linen", badge: "Woven" },
] as const;

type PaperStyle = (typeof PAPER_CANVASES)[number]["id"];
type LineSpacingOption = "1.55" | "1.8" | "2.1";
type MarginWidthOption = "narrow" | "standard" | "wide";
type ArchiveViewMode = "timeline" | "bento" | "gallery" | "compact";
type SortOption = "newest" | "oldest" | "longest" | "shortest" | "alphabetical";

interface JournalStylePrefs {
  fontFamilyId: FontFamilyId;
  customFontName: string;
  fontSizePx: number;
  paperStyle: PaperStyle;
  lineSpacing: LineSpacingOption;
  marginWidth: MarginWidthOption;
  wordGoal: number;
}
interface JournalEntry {
  id: string;
  user_id?: string;
  entry_date: string;
  title?: string | null;
  content: string;
  tags?: string[] | null;
  is_pinned?: boolean | null;
  is_starred?: boolean | null;
  pinned_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}
interface ServerJournalStats {
  total_entries: number;
  total_words: number;
  starred_count: number;
  pinned_count: number;
  streak: number;
  words_by_date: Record<string, number>;
  aura_counts: Record<string, number>;
  available_months: string[];
  top_tags: string[];
}
interface SpeechRecognitionResultEventLike {
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}
interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  onresult: ((event: SpeechRecognitionResultEventLike) => void) | null;
  start: () => void;
  stop: () => void;
}
type BrowserSpeechRecognitionCtor = new () => BrowserSpeechRecognition;
function getAudioContextCtor(): typeof AudioContext | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as Window &
    typeof globalThis & { webkitAudioContext?: typeof AudioContext };
  return w.AudioContext || w.webkitAudioContext;
}

const DEFAULT_STYLE_PREFS: JournalStylePrefs = {
  fontFamilyId: "serif",
  customFontName: "",
  fontSizePx: 20,
  paperStyle: "ruled",
  lineSpacing: "1.8",
  marginWidth: "standard",
  wordGoal: 200,
};

const INTERNAL_TAG_PREFIXES = [
  "mood:",
  "weather:",
  "phase:",
  "energy:",
  "font:",
  "cfont:",
  "fsize:",
  "paper:",
  "spacing:",
  "margin:",
  "goal:",
];

const STYLE_TAG_PREFIXES = [
  "font:",
  "cfont:",
  "fsize:",
  "paper:",
  "spacing:",
  "margin:",
  "goal:",
];

function isInternalTag(tag: string): boolean {
  return INTERNAL_TAG_PREFIXES.some((prefix) => tag.startsWith(prefix));
}

function sanitizeCustomFontName(raw: string): string {
  return raw
    .replace(/[^a-zA-Z0-9\s-]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 48);
}

function slugifyJournalTitle(raw?: string | null): string {
  return (raw || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

function ensureGoogleFontsLoaded(
  fontFamilyId?: FontFamilyId | string,
  customFontName?: string,
) {
  if (typeof document === "undefined") return;
  const cacheKey = `${fontFamilyId || ""}|${customFontName || ""}`;
  if (loadedFontKeyCache.has(cacheKey)) return;
  loadedFontKeyCache.add(cacheKey);

  const lazyGoogleFontQueries: Record<string, string> = {
    amatic_sc: "Amatic+SC:wght@400;700",
    comfortaa: "Comfortaa:wght@400;600;700",
    eb_garamond: "EB+Garamond:ital,wght@0,400;0,600;0,700;1,400",
    lexend: "Lexend:wght@400;600;700",
    lobster: "Lobster",
    fantasy: "Lobster",
    merriweather: "Merriweather:ital,wght@0,400;0,700;1,400",
    montserrat: "Montserrat:ital,wght@0,400;0,600;0,700;1,400",
    nunito: "Nunito:ital,wght@0,400;0,600;0,700;1,400",
    oswald: "Oswald:wght@400;600;700",
    pacifico: "Pacifico",
    playfair_display: "Playfair+Display:ital,wght@0,400;0,600;0,700;1,400",
    roboto: "Roboto:ital,wght@0,400;0,700;1,400",
    roboto_mono: "Roboto+Mono:ital,wght@0,400;0,600;0,700;1,400",
    roboto_serif: "Roboto+Serif:ital,wght@0,400;0,600;0,700;1,400",
    spectral: "Spectral:ital,wght@0,400;0,600;0,700;1,400",
  };

  if (!document.getElementById("moonday-gfonts-preconnect")) {
    const pre1 = document.createElement("link");
    pre1.id = "moonday-gfonts-preconnect";
    pre1.rel = "preconnect";
    pre1.href = "https://fonts.googleapis.com";
    document.head.appendChild(pre1);

    const pre2 = document.createElement("link");
    pre2.rel = "preconnect";
    pre2.href = "https://fonts.gstatic.com";
    pre2.crossOrigin = "anonymous";
    document.head.appendChild(pre2);
  }

  const existingBase = document.getElementById(
    "moonday-journal-base-fonts",
  ) as HTMLLinkElement | null;
  if (!existingBase) {
    const link = document.createElement("link");
    link.id = "moonday-journal-base-fonts";
    link.rel = "stylesheet";
    link.href = JOURNAL_BASE_GOOGLE_FONTS_URL;
    document.head.appendChild(link);
  } else if (existingBase.href !== JOURNAL_BASE_GOOGLE_FONTS_URL) {
    existingBase.href = JOURNAL_BASE_GOOGLE_FONTS_URL;
  }

  if (fontFamilyId && lazyGoogleFontQueries[fontFamilyId]) {
    const linkId = `moonday-preset-font-${fontFamilyId}`;
    if (!document.getElementById(linkId)) {
      const link = document.createElement("link");
      link.id = linkId;
      link.rel = "stylesheet";
      link.href = `https://fonts.googleapis.com/css2?family=${lazyGoogleFontQueries[fontFamilyId]}&display=swap`;
      document.head.appendChild(link);
    }
  }


  const rawCustomName =
    customFontName !== undefined
      ? customFontName
      : fontFamilyId && !FONT_FAMILIES.some((f) => f.id === fontFamilyId)
        ? fontFamilyId
        : "";

  const cleanName = sanitizeCustomFontName(rawCustomName);
  if (cleanName) {
    const slug = cleanName.toLowerCase().replace(/\s+/g, "-");
    const linkId = `moonday-custom-font-${slug}`;
    if (!document.getElementById(linkId)) {
      const link = document.createElement("link");
      link.id = linkId;
      link.rel = "stylesheet";
      link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(
        cleanName,
      )}&display=swap`;
      document.head.appendChild(link);
    }
  }
}

function resolveFontCss(
  fontFamilyId: FontFamilyId,
  customFontName?: string,
): string {
  if (fontFamilyId === "custom") {
    const clean = sanitizeCustomFontName(customFontName || "");
    if (clean) {
      return `'${clean}', 'Lora', 'Georgia', serif`;
    }
    return FONT_FAMILIES[0].css;
  }
  return (
    FONT_FAMILIES.find((f) => f.id === fontFamilyId)?.css ||
    FONT_FAMILIES[0].css
  );
}

const VALID_FONT_FAMILY_IDS = new Set<string>(FONT_FAMILIES.map((f) => f.id));

function extractPrimaryFontFamily(fontFamilyValue: string): string {
  const first = fontFamilyValue.split(",")[0] || "";
  return first.replace(/^[\s'"]+|[\s'"]+$/g, "").trim();
}

const FONT_FAMILY_PRIMARY_NAME_MAP: ReadonlyMap<string, FontFamilyId> = (() => {
  const map = new Map<string, FontFamilyId>();
  for (const font of FONT_FAMILIES) {
    if (font.id === "custom") continue;
    const primary = extractPrimaryFontFamily(font.css).toLowerCase();
    if (primary && !map.has(primary)) {
      map.set(primary, font.id);
    }
  }
  return map;
})();

function resolveFontIdFromElement(
  el: HTMLElement,
): { fontId: FontFamilyId; customName: string } | null {
  const inlineId = el.getAttribute("data-inline-font");
  if (inlineId && VALID_FONT_FAMILY_IDS.has(inlineId)) {
    return {
      fontId: inlineId as FontFamilyId,
      customName: sanitizeCustomFontName(
        el.getAttribute("data-custom-font") || "",
      ),
    };
  }
  const rawFamily = el.style?.fontFamily || el.getAttribute("face") || "";
  if (!rawFamily) return null;
  const primary = extractPrimaryFontFamily(rawFamily);
  if (!primary) return null;
  const presetId = FONT_FAMILY_PRIMARY_NAME_MAP.get(primary.toLowerCase());
  if (presetId) {
    return { fontId: presetId, customName: "" };
  }
  const cleanCustom = sanitizeCustomFontName(primary);
  return cleanCustom ? { fontId: "custom", customName: cleanCustom } : null;
}

function ensureFontsForHtml(html: string) {
  if (typeof document === "undefined" || !html) return;
  const lower = html.toLowerCase();
  if (
    !lower.includes("font-family") &&
    !lower.includes("data-inline-font") &&
    !lower.includes("face=")
  ) {
    return;
  }

  let match: RegExpExecArray | null;

  const inlineIdRegex = /data-inline-font=["']([a-z0-9_]+)["']/gi;
  while ((match = inlineIdRegex.exec(html)) !== null) {
    const id = match[1];
    if (id !== "custom" && VALID_FONT_FAMILY_IDS.has(id)) {
      ensureGoogleFontsLoaded(id);
    }
  }

  const customAttrRegex = /data-custom-font=["']([^"']+)["']/gi;
  while ((match = customAttrRegex.exec(html)) !== null) {
    const clean = sanitizeCustomFontName(match[1]);
    if (clean) ensureGoogleFontsLoaded("custom", clean);
  }

  const styleAttrRegex = /\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
  while ((match = styleAttrRegex.exec(html)) !== null) {
    const styleVal = (match[1] ?? match[2] ?? "")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'");
    const fontFamilyRegex = /font-family\s*:\s*([^;]+)/gi;
    let familyMatch: RegExpExecArray | null;
    while ((familyMatch = fontFamilyRegex.exec(styleVal)) !== null) {
      const primary = extractPrimaryFontFamily(familyMatch[1]).toLowerCase();
      const presetId = FONT_FAMILY_PRIMARY_NAME_MAP.get(primary);
      if (presetId) ensureGoogleFontsLoaded(presetId);
    }
  }

  const faceAttrRegex = /face=["']([^"']+)["']/gi;
  while ((match = faceAttrRegex.exec(html)) !== null) {
    const primary = extractPrimaryFontFamily(match[1]).toLowerCase();
    const presetId = FONT_FAMILY_PRIMARY_NAME_MAP.get(primary);
    if (presetId) ensureGoogleFontsLoaded(presetId);
  }
}

function resolveFontSizePx(fontFamilyId: FontFamilyId, basePx: number): number {
  const offset =
    FONT_FAMILIES.find((f) => f.id === fontFamilyId)?.sizeOffset ?? 0;
  return basePx + offset;
}

function resolveFontBaselineRatio(fontFamilyId: FontFamilyId): number {
  return FONT_FAMILIES.find((f) => f.id === fontFamilyId)?.baselineRatio ?? 0.8;
}

function extractStyleFromTags(
  tags: unknown,
  fallback: JournalStylePrefs = DEFAULT_STYLE_PREFS,
): JournalStylePrefs {
  const list = Array.isArray(tags)
    ? tags.filter((t): t is string => typeof t === "string")
    : [];

  const getVal = (prefix: string) => {
    const hit = list.find((t) => t.startsWith(prefix));
    return hit ? hit.slice(prefix.length) : undefined;
  };

  const rawFont = getVal("font:");
  const validFontIds = FONT_FAMILIES.map((f) => f.id) as readonly string[];
  const fontFamilyId: FontFamilyId =
    rawFont && validFontIds.includes(rawFont)
      ? (rawFont as FontFamilyId)
      : fallback.fontFamilyId;

  const rawCustomFont = getVal("cfont:");
  const customFontName =
    rawCustomFont !== undefined
      ? sanitizeCustomFontName(rawCustomFont)
      : fallback.customFontName;

  const rawFontSize = Number(getVal("fsize:"));
  const fontSizePx =
    Number.isFinite(rawFontSize) && rawFontSize >= 12 && rawFontSize <= 38
      ? rawFontSize
      : fallback.fontSizePx;

  const rawPaper = getVal("paper:");
  const validPapers = PAPER_CANVASES.map((p) => p.id) as readonly string[];
  const paperStyle: PaperStyle =
    rawPaper && validPapers.includes(rawPaper)
      ? (rawPaper as PaperStyle)
      : fallback.paperStyle;

  const rawSpacing = getVal("spacing:");
  const lineSpacing: LineSpacingOption =
    rawSpacing === "1.55" || rawSpacing === "1.8" || rawSpacing === "2.1"
      ? rawSpacing
      : fallback.lineSpacing;

  const rawMargin = getVal("margin:");
  const marginWidth: MarginWidthOption =
    rawMargin === "narrow" || rawMargin === "standard" || rawMargin === "wide"
      ? rawMargin
      : fallback.marginWidth;

  const rawGoal = Number(getVal("goal:"));
  const wordGoal =
    Number.isFinite(rawGoal) && rawGoal >= 50 && rawGoal <= 2000
      ? rawGoal
      : fallback.wordGoal;

  return {
    fontFamilyId,
    customFontName,
    fontSizePx,
    paperStyle,
    lineSpacing,
    marginWidth,
    wordGoal,
  };
}

function mergeStyleIntoTags(
  tags: string[],
  prefs: JournalStylePrefs,
): string[] {
  const cleaned = tags.filter(
    (t) => !STYLE_TAG_PREFIXES.some((prefix) => t.startsWith(prefix)),
  );
  const metaTags = [
    `font:${prefs.fontFamilyId}`,
    `fsize:${prefs.fontSizePx}`,
    `paper:${prefs.paperStyle}`,
    `spacing:${prefs.lineSpacing}`,
    `margin:${prefs.marginWidth}`,
    `goal:${prefs.wordGoal}`,
  ];
  const cleanCustom = sanitizeCustomFontName(prefs.customFontName);
  if (prefs.fontFamilyId === "custom" && cleanCustom) {
    metaTags.push(`cfont:${cleanCustom}`);
  }
  return [...cleaned, ...metaTags];
}

const StudioDropdown = ({
  title,
  subtitle,
  badge,
  icon: Icon,
  isOpen,
  onToggle,
  children,
}: {
  title: string;
  subtitle?: string;
  badge?: string;
  icon: React.ComponentType<{ className?: string }>;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) => (
  <div
    className={`rounded-2xl overflow-hidden transition-all duration-200 border ${
      isOpen
        ? "bg-[#fcf9fa] border-[#d990a8]/70 shadow-2xs"
        : "bg-[#fcf9fa] border-line hover:border-[#d990a8]/60"
    }`}
  >
    <button
      type="button"
      onClick={onToggle}
      className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-white/60 cursor-pointer"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border ${
            isOpen || badge
              ? "bg-[#fff0f3] border-[#f4c2c2] text-[#a55f78]"
              : "bg-white border-line text-muted"
          }`}
        >
          <Icon className="w-3.5 h-3.5" />
        </div>
        <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="text-[12px] font-extrabold text-ink tracking-tight">
            {title}
          </span>
          {badge ? (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-[#fff0f3] text-[#a55f78] border border-[#f4c2c2] truncate max-w-85">
              {badge}
            </span>
          ) : (
            subtitle && (
              <span className="text-[11px] text-muted truncate hidden sm:inline">
                {subtitle}
              </span>
            )
          )}
        </div>
      </div>

      <div
        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
          isOpen
            ? "bg-[#fff0f3] text-[#a55f78]"
            : "bg-white border border-line text-muted"
        }`}
      >
        {isOpen ? (
          <ChevronUp className="w-3.5 h-3.5" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5" />
        )}
      </div>
    </button>

    {isOpen && (
      <div className="px-3.5 pb-3.5 pt-2.5 border-t border-line/70 animate-in fade-in duration-150">
        {children}
      </div>
    )}
  </div>
);

export interface JournalTemplate {
  id: string;
  category:
    | "Gratitude & Daily"
    | "Cycle & Somatic"
    | "Emotional & Shadow"
    | "CBT & Clarity"
    | "Goals & Vision"
    | "Letters & Creative";
  glyph: SanctuaryGlyphName;
  label: string;
  title: string;
  subtitle: string;
  tag: string;
  html: string;
}

const JOURNAL_TEMPLATES: JournalTemplate[] = [
 
  {
    id: "gratitude-trio",
    category: "Gratitude & Daily",
    glyph: "sparkle",
    label: "Gratitude Trio",
    title: "Three Quiet Gratitudes",
    subtitle: "Anchor your nervous system in small daily comforts",
    tag: "gratitude",
    html: `<h3>Three Things Anchoring Me Today</h3><ul><li><strong>One small physical comfort:</strong> </li><li><strong>Someone or something I deeply appreciate:</strong> </li><li><strong>A quiet moment of grace I noticed:</strong> </li></ul><p><br></p><blockquote><em>"Gratitude turns what we have into enough."</em></blockquote><p></p>`,
  },
  {
    id: "evening-unwind",
    category: "Gratitude & Daily",
    glyph: "crescent",
    label: "Evening Unwind",
    title: "Evening Decompression & Release",
    subtitle: "Close open mental tabs before sleep",
    tag: "reflection",
    html: `<h3>Closing the Day Gently</h3><p><strong>1. What occupied most of my mental energy today?</strong></p><p><br></p><p><strong>2. What permission do I give myself to set down before sleep?</strong></p><p><br></p><p><strong>3. One kind intention for tomorrow morning:</strong></p><p></p>`,
  },
  {
    id: "five-senses",
    category: "Gratitude & Daily",
    glyph: "leaf",
    label: "5-Senses Grounding",
    title: "Sensory Presence Check-In",
    subtitle: "Return to the present moment through your five senses",
    tag: "self-care",
    html: `<h3>Sensory Sanctuary Check-In</h3><ul><li><strong>Sight — Something beautiful in front of me:</strong> </li><li><strong>Sound — The quietest sound I can hear right now:</strong> </li><li><strong>Touch — A texture bringing me comfort:</strong> </li><li><strong>Scent / Taste — Something warm or nourishing today:</strong> </li><li><strong>Inner Breath — How my chest and shoulders feel after three slow breaths:</strong> </li></ul><p></p>`,
  },
  {
    id: "morning-pages",
    category: "Gratitude & Daily",
    glyph: "sun",
    label: "Morning Intention",
    title: "Morning Clarity & Pace Setting",
    subtitle: "Design your emotional tone before the world rushes in",
    tag: "reflection",
    html: `<h3>Morning Sanctuary Alignment</h3><p><strong>How I woke up feeling in my body:</strong> </p><p><strong>The single most meaningful priority for today:</strong> </p><p><strong>How I want to treat myself when things feel busy:</strong> </p><p><strong>Today's guiding word:</strong> </p>`,
  },
  {
    id: "micro-joys",
    category: "Gratitude & Daily",
    glyph: "mug",
    label: "Micro-Joys Log",
    title: "Tiny Delights & Ordinary Magic",
    subtitle: "Collect fleeting moments that made you smile",
    tag: "gratitude",
    html: `<h3>Catalog of Tiny Delights</h3><p><em>List the smallest, most ordinary moments that felt good today (a warm cup, sunlight, a song, a laugh):</em></p><ul><li></li><li></li><li></li></ul><p><strong>Why these small moments matter to me right now:</strong> </p>`,
  },
  {
    id: "one-line-capsule",
    category: "Gratitude & Daily",
    glyph: "hourglass",
    label: "Memory Capsule",
    title: "Snapshot for Future Me",
    subtitle: "Preserve today's atmosphere in vivid detail",
    tag: "milestone",
    html: `<h3>Time Capsule Snapshot</h3><ul><li><strong>What I am currently reading, watching, or listening to:</strong> </li><li><strong>A phrase or thought I keep returning to:</strong> </li><li><strong>What I want future-me to remember about this exact week:</strong> </li></ul><p></p>`,
  },
  {
    id: "silver-linings",
    category: "Gratitude & Daily",
    glyph: "cloudSun",
    label: "Silver Linings",
    title: "Finding Light in a Heavy Day",
    subtitle: "Acknowledge difficulty while spotting hidden resilience",
    tag: "healing",
    html: `<h3>Holding Both Truths</h3><p><strong>What felt genuinely hard or draining today:</strong></p><p><br></p><p><strong>One unexpected silver lining or lesson hidden inside it:</strong></p><p><br></p><p><strong>How I showed up for myself despite the friction:</strong></p><p></p>`,
  },
  {
    id: "body-thank-you",
    category: "Gratitude & Daily",
    glyph: "heart",
    label: "Body Gratitude",
    title: "Appreciation for My Physical Vessel",
    subtitle: "Shift from appearance judgment to functional gratitude",
    tag: "self-care",
    html: `<h3>Thank You to My Body</h3><ul><li><strong>Three ways my body carried me through today:</strong> </li><li><strong>A signal my body gave me that I listened to:</strong> </li><li><strong>One gentle nourishment or rest I am offering my body tonight:</strong> </li></ul><p></p>`,
  },
  {
    id: "sunday-reset",
    category: "Gratitude & Daily",
    glyph: "candle",
    label: "Sunday Reset",
    title: "Weekly Sanctuary Reset & Reflection",
    subtitle: "Clear the slate and enter the new week grounded",
    tag: "reflection",
    html: `<h3>Sunday Sanctuary Reset</h3><ul><li><strong>Biggest win or proudest moment from the past 7 days:</strong> </li><li><strong>Something I am leaving behind in last week:</strong> </li><li><strong>Top 3 gentle intentions for the week ahead:</strong> </li><li><strong>How I will protect my rest this week:</strong> </li></ul><p></p>`,
  },

 
  {
    id: "cycle-checkin",
    category: "Cycle & Somatic",
    glyph: "blossom",
    label: "Cycle Check-In",
    title: "Body & Inner Season Check-In",
    subtitle: "Align your daily expectations with your hormonal phase",
    tag: "self-care",
    html: `<h3>Listening to My Inner Season</h3><ul><li><strong>Current Cycle Day &amp; Phase:</strong> </li><li><strong>Physical energy, cravings &amp; body signals:</strong> </li><li><strong>Emotional weather &amp; social battery:</strong> </li><li><strong>How I can honor my natural pace today:</strong> </li></ul><p></p>`,
  },
  {
    id: "inner-winter",
    category: "Cycle & Somatic",
    glyph: "innerWinter",
    label: "Inner Winter (Menses)",
    title: "Menstrual Phase Rest & Release",
    subtitle: "Deep permission to slow down as hormones reset",
    tag: "self-care",
    html: `<h3>Inner Winter Sanctuary (Menstrual Phase)</h3><p><strong>What my body is asking me to release this cycle:</strong></p><p><br></p><p><strong>Where I can cancel non-essential obligations and rest:</strong></p><p><br></p><p><strong>Intuitive insights surfacing while my energy is turned inward:</strong></p><p></p>`,
  },
  {
    id: "inner-spring",
    category: "Cycle & Somatic",
    glyph: "sprout",
    label: "Inner Spring (Follicular)",
    title: "Follicular Phase Renewal & Curiosity",
    subtitle: "Channel rising estrogen into fresh ideas and play",
    tag: "reflection",
    html: `<h3>Inner Spring Awakening (Follicular Phase)</h3><ul><li><strong>New ideas, curiosities, or projects sparking my interest:</strong> </li><li><strong>How my physical stamina and mental clarity feel today:</strong> </li><li><strong>One playful or creative seed I want to plant this week:</strong> </li></ul><p></p>`,
  },
  {
    id: "inner-summer",
    category: "Cycle & Somatic",
    glyph: "innerSummer",
    label: "Inner Summer (Ovulatory)",
    title: "Ovulatory Peak Radiance & Expression",
    subtitle: "Capture high-confidence communication and magnetism",
    tag: "milestone",
    html: `<h3>Inner Summer Radiance (Ovulatory Window)</h3><ul><li><strong>Where I feel most confident, expressive, and magnetic today:</strong> </li><li><strong>Important conversations or creative work to lean into right now:</strong> </li><li><strong>How I am nourishing my high energy with hydration and joy:</strong> </li></ul><p></p>`,
  },
  {
    id: "inner-autumn",
    category: "Cycle & Somatic",
    glyph: "autumnLeaf",
    label: "Inner Autumn (Luteal)",
    title: "Luteal Phase Nesting & Boundaries",
    subtitle: "Honor progesterone's call for completion and cozy boundaries",
    tag: "boundaries",
    html: `<h3>Inner Autumn Grounding (Luteal Phase)</h3><ul><li><strong>Loose ends I want to wrap up before my next bleed:</strong> </li><li><strong>Boundaries I need to firm up to protect my peace:</strong> </li><li><strong>Comfort foods, slow movement, and cozy rituals I am craving:</strong> </li></ul><p></p>`,
  },
  {
    id: "pms-compassion",
    category: "Cycle & Somatic",
    glyph: "droplet",
    label: "Late-Luteal Tenderness",
    title: "Compassionate Pre-Moonday Check-In",
    subtitle: "Validate heightened sensitivity without self-criticism",
    tag: "healing",
    html: `<h3>Holding My Late-Luteal Sensitivity</h3><p><em>Reminder: My metabolic demand is higher and neurotransmitters are shifting.</em></p><ul><li><strong>What feels extra tender or overwhelming today:</strong> </li><li><strong>The truth behind my irritation (what boundary feels crossed?):</strong> </li><li><strong>Three soothing comforts I can give myself tonight:</strong> </li></ul><p></p>`,
  },
  {
    id: "somatic-scan",
    category: "Cycle & Somatic",
    glyph: "lotus",
    label: "Somatic Body Scan",
    title: "Head-to-Toe Somatic Tension Map",
    subtitle: "Locate where emotions are stored physically in your body",
    tag: "self-care",
    html: `<h3>Somatic Interoception Scan</h3><ul><li><strong>Jaw, Forehead &amp; Eyes:</strong> </li><li><strong>Throat, Chest &amp; Heartbeat:</strong> </li><li><strong>Stomach, Gut &amp; Pelvis:</strong> </li><li><strong>If the tightest area of my body could speak, what would it say?</strong> </li></ul><p></p>`,
  },
  {
    id: "dream-log",
    category: "Cycle & Somatic",
    glyph: "stars",
    label: "Dreamscape Log",
    title: "Subconscious Dream & Sleep Journal",
    subtitle: "Record vivid luteal or REM dreams before they fade",
    tag: "dream",
    html: `<h3>Subconscious Dreamscape Record</h3><p><strong>Fragments, symbols, or people I remember from my dream:</strong></p><p><br></p><p><strong>The dominant emotion I felt inside the dream vs. waking up:</strong></p><p><br></p><p><strong>What waking-life question this dream might be mirroring:</strong></p><p></p>`,
  },
  {
    id: "cycle-retro",
    category: "Cycle & Somatic",
    glyph: "refresh",
    label: "Full Cycle Review",
    title: "End-of-Cycle Retrospective",
    subtitle: "Review patterns across the entire 28-day arc",
    tag: "reflection",
    html: `<h3>Complete Cycle Retrospective</h3><ul><li><strong>How this cycle felt overall compared to last month:</strong> </li><li><strong>Days I felt strongest vs. days I needed the most rest:</strong> </li><li><strong>One adjustment I want to make for my next cycle:</strong> </li></ul><p></p>`,
  },


  {
    id: "emotional-release",
    category: "Emotional & Shadow",
    glyph: "wave",
    label: "Emotional Release",
    title: "Unfiltered Emotional Release",
    subtitle: "Pour heavy thoughts onto paper without judgment",
    tag: "vent",
    html: `<h3>Safe Space — Unfiltered Stream of Consciousness</h3><p><em>No judgment, no grammar rules, no editing. Write whatever feels heavy right now...</em></p><p><br></p><hr><p><strong>What would bring me 5% more comfort in this exact moment?</strong></p><p></p>`,
  },
  {
    id: "polite-ignoring",
    category: "Emotional & Shadow",
    glyph: "mirror",
    label: "Shadow Check-In",
    title: "What Am I Politely Ignoring?",
    subtitle: "Surface the quiet truth underneath busyness",
    tag: "reflection",
    html: `<h3>Honest Shadow Reflection</h3><p><strong>1. What emotion or truth have I been politely ignoring this week?</strong></p><p><br></p><p><strong>2. What am I afraid would change if I admitted it fully to myself?</strong></p><p><br></p><p><strong>3. One small, courageous step toward honesty:</strong></p><p></p>`,
  },
  {
    id: "inner-critic-reframe",
    category: "Emotional & Shadow",
    glyph: "heart",
    label: "Critic vs. Ally",
    title: "Inner Critic vs. Compassionate Voice",
    subtitle: "Separate harsh self-talk from your grounded truth",
    tag: "healing",
    html: `<h3>Transforming the Inner Critic</h3><p><strong>What my harsh inner critic is saying right now:</strong></p><blockquote><em>""</em></blockquote><p><strong>How my wisest, most compassionate protector responds:</strong></p><p><br></p>`,
  },
  {
    id: "forgiveness-ritual",
    category: "Emotional & Shadow",
    glyph: "dove",
    label: "Self-Forgiveness",
    title: "Self-Forgiveness & Grace Note",
    subtitle: "Release guilt over past mistakes or low-energy days",
    tag: "healing",
    html: `<h3>Releasing Self-Judgment</h3><p><strong>What I have been holding against myself lately:</strong></p><p><br></p><p><strong>What I needed at that time that I didn't have:</strong></p><p><br></p><p><strong>My declaration of release:</strong> <em>I forgive myself for...</em></p>`,
  },
  {
    id: "trigger-deconstruct",
    category: "Emotional & Shadow",
    glyph: "bolt",
    label: "Trigger Unpack",
    title: "Emotional Trigger Deconstruction",
    subtitle: "Trace a strong reaction back to the core need underneath",
    tag: "therapy",
    html: `<h3>Anatomy of a Trigger</h3><ul><li><strong>What happened externally (just the camera facts):</strong> </li><li><strong>The story my mind immediately told me about it:</strong> </li><li><strong>How old does this feeling make me feel?</strong> </li><li><strong>The core value or need of mine that wants protection:</strong> </li></ul><p></p>`,
  },
  {
    id: "unsent-letter",
    category: "Emotional & Shadow",
    glyph: "envelope",
    label: "Unsent Letter",
    title: "The Letter That Never Needs to Be Sent",
    subtitle: "Say the unfiltered truth in complete privacy",
    tag: "vent",
    html: `<h3>Unsent Sanctuary Letter</h3><p><strong>Dear ____________,</strong></p><p><em>Here is everything I cannot or choose not to say out loud, written strictly for my own peace...</em></p><p><br></p>`,
  },
  {
    id: "overwhelm-triage",
    category: "Emotional & Shadow",
    glyph: "lifebuoy",
    label: "Overwhelm Triage",
    title: "Mental Load & Overwhelm Triage",
    subtitle: "Empty your head and separate urgent from noise",
    tag: "self-care",
    html: `<h3>Mental Load Triage</h3><p><strong>Everything swirling in my head right now:</strong></p><ul><li></li><li></li></ul><p><strong>The ONLY 1 thing that truly matters today:</strong> </p><p><strong>What I can delegate, delay, or drop completely:</strong> </p>`,
  },
  {
    id: "grief-tenderness",
    category: "Emotional & Shadow",
    glyph: "rain",
    label: "Holding Grief",
    title: "Space for Grief, Change & Letting Go",
    subtitle: "Honor endings, transitions, or quiet heartache",
    tag: "healing",
    html: `<h3>Honoring What Has Changed</h3><p><strong>What I am grieving or missing right now (a season, a version of me, a connection):</strong></p><p><br></p><p><strong>How I can carry this tenderness gently today without rushing myself to "move on":</strong></p><p></p>`,
  },
  {
    id: "envy-compass",
    category: "Emotional & Shadow",
    glyph: "compass",
    label: "Desire Compass",
    title: "Turning Comparison into Clarity",
    subtitle: "Decode comparison or envy to discover your own blocked desires",
    tag: "growth",
    html: `<h3>Decoding Comparison into Desire</h3><p><strong>Where I noticed myself comparing my life or progress recently:</strong></p><p><br></p><p><strong>What that comparison reveals about a dream I secretly want for myself:</strong></p><p><br></p><p><strong>One authentic step toward my own version of that dream:</strong></p><p></p>`,
  },


  {
    id: "cbt-thought-record",
    category: "CBT & Clarity",
    glyph: "brain",
    label: "CBT Reframe",
    title: "Cognitive Behavioral Thought Record",
    subtitle: "Challenge anxious distortions with balanced evidence",
    tag: "therapy",
    html: `<h3>CBT Evidence &amp; Balanced Reframe</h3><ul><li><strong>The Automatic Anxious Thought:</strong> </li><li><strong>Distortion Pattern (All-or-nothing, catastrophizing, mind-reading?):</strong> </li><li><strong>Objective Evidence FOR vs. AGAINST this thought:</strong> </li><li><strong>A More Grounded, Balanced Truth:</strong> </li></ul><p></p>`,
  },
  {
    id: "anxiety-deescalate",
    category: "CBT & Clarity",
    glyph: "breeze",
    label: "Anxiety De-Escalation",
    title: "Calm the Spiral (Worst / Best / Likely)",
    subtitle: "Step out of catastrophic loops into statistical reality",
    tag: "self-care",
    html: `<h3>Stepping Out of the Spiral</h3><ul><li><strong>Worst-case scenario my anxiety is projecting:</strong> </li><li><strong>How I would cope and survive even if that happened:</strong> </li><li><strong>Best-case scenario:</strong> </li><li><strong>Most realistic, ordinary outcome (90% probability):</strong> </li></ul><p></p>`,
  },
  {
    id: "circle-of-control",
    category: "CBT & Clarity",
    glyph: "circle",
    label: "Circle of Control",
    title: "Inside vs. Outside My Control",
    subtitle: "Reclaim energy from things you cannot control",
    tag: "boundaries",
    html: `<h3>The Sovereignty Audit</h3><p><strong>Things I am worrying about that are OUTSIDE my control:</strong></p><ul><li></li></ul><p><strong>Things that are 100% WITHIN my control today (my boundaries, my effort, my breath):</strong></p><ul><li></li></ul>`,
  },
  {
    id: "decision-matrix",
    category: "CBT & Clarity",
    glyph: "balance",
    label: "Head, Heart & Gut",
    title: "Three-Center Decision Matrix",
    subtitle: "Consult your logic, emotions, and somatic intuition",
    tag: "reflection",
    html: `<h3>Consulting Head, Heart &amp; Gut</h3><p><strong>The decision or crossroads in front of me:</strong> </p><ul><li><strong>What my Logical Mind says:</strong> </li><li><strong>What my Emotional Heart feels:</strong> </li><li><strong>What my Deep Gut Instinct knows when I imagine each choice:</strong> </li></ul><p></p>`,
  },
  {
    id: "imposter-evidence",
    category: "CBT & Clarity",
    glyph: "shield",
    label: "Competence File",
    title: "Dismantling Self-Doubt with Hard Evidence",
    subtitle: "Remind yourself of what you have already overcome",
    tag: "milestone",
    html: `<h3>My Undeniable Evidence File</h3><p><strong>Where self-doubt is trying to shrink me today:</strong></p><p><br></p><p><strong>Three hard things I have already mastered, built, or survived:</strong></p><ol><li></li><li></li><li></li></ol>`,
  },
  {
    id: "perfectionism-detox",
    category: "CBT & Clarity",
    glyph: "leaf",
    label: "Good Enough",
    title: "Perfectionism Detox & B+ Permission",
    subtitle: "Trade paralyzing perfectionism for peaceful momentum",
    tag: "healing",
    html: `<h3>Permission to Be Human</h3><p><strong>Where I am holding myself to an impossible standard right now:</strong></p><p><br></p><p><strong>What "done and peaceful" looks like instead of "perfect and exhausted":</strong></p><p></p>`,
  },
  {
    id: "fear-setting",
    category: "CBT & Clarity",
    glyph: "flashlight",
    label: "Fear Setting",
    title: "De-Fanging a Bold Action",
    subtitle: "Measure the cost of inaction vs. taking the leap",
    tag: "growth",
    html: `<h3>Fear Setting &amp; Cost of Inaction</h3><ul><li><strong>The bold action I am hesitating to take:</strong> </li><li><strong>How I can prevent or repair any stumble along the way:</strong> </li><li><strong>The hidden cost of staying exactly where I am for 6 more months:</strong> </li></ul><p></p>`,
  },
  {
    id: "self-compassion-break",
    category: "CBT & Clarity",
    glyph: "heart",
    label: "Compassion Triad",
    title: "Mindful Self-Compassion Triad",
    subtitle: "Mindfulness, common humanity, and self-kindness",
    tag: "self-care",
    html: `<h3>Three Pillars of Self-Compassion</h3><ol><li><strong>Mindfulness:</strong> <em>This is a moment of difficulty, and it makes sense that I feel this way.</em></li><li><strong>Common Humanity:</strong> <em>I am not alone; many others have walked through this exact feeling.</em></li><li><strong>Self-Kindness:</strong> <em>The kindest thing I can do for myself in the next hour is...</em></li></ol><p></p>`,
  },
  {
    id: "energy-audit",
    category: "CBT & Clarity",
    glyph: "batteryLow",
    label: "Battery Audit",
    title: "What Drains Me vs. What Fuels Me",
    subtitle: "Identify energy leaks and high-return rituals",
    tag: "boundaries",
    html: `<h3>Personal Energy &amp; Bandwidth Audit</h3><ul><li><strong>Fuel — 3 things that gave me life and energy recently:</strong> </li><li><strong>Drain — 3 things that quietly drained my battery:</strong> </li><li><strong>One boundary I am setting to protect my energy:</strong> </li></ul><p></p>`,
  },


  {
    id: "monthly-architecture",
    category: "Goals & Vision",
    glyph: "calendar",
    label: "Monthly Chapter",
    title: "New Month Theme & Architecture",
    subtitle: "Set the emotional and practical compass for the month",
    tag: "milestone",
    html: `<h3>Designing My Next Chapter</h3><ul><li><strong>My guiding theme or word for this month:</strong> </li><li><strong>What I want more of this month:</strong> </li><li><strong>What I want less of this month:</strong> </li><li><strong>Three meaningful milestones I am excited to build:</strong> </li></ul><p></p>`,
  },
  {
    id: "life-wheel-audit",
    category: "Goals & Vision",
    glyph: "compass",
    label: "8-Pillar Audit",
    title: "Holistic Life Balance Check-In",
    subtitle: "Rate and reflect across health, purpose, love, and rest",
    tag: "reflection",
    html: `<h3>Holistic Sanctuary Audit (1–10)</h3><ul><li><strong>Physical Vitality &amp; Cycle Health:</strong> /10</li><li><strong>Mental Peace &amp; Emotional Space:</strong> /10</li><li><strong>Career, Study &amp; Purpose:</strong> /10</li><li><strong>Relationships &amp; Intimacy:</strong> /10</li><li><strong>Play, Creativity &amp; Rest:</strong> /10</li></ul><p><strong>The single area asking for my gentlest attention right now:</strong> </p>`,
  },
  {
    id: "ideal-ordinary-day",
    category: "Goals & Vision",
    glyph: "home",
    label: "Ideal Ordinary Day",
    title: "Blueprint of My Ideal Ordinary Tuesday",
    subtitle: "Design a life you don't need a vacation from",
    tag: "growth",
    html: `<h3>My Ideal Ordinary Day</h3><ul><li><strong>How my morning begins without rushing:</strong> </li><li><strong>The kind of deep, meaningful work I am doing:</strong> </li><li><strong>How my body moves and what I eat:</strong> </li><li><strong>How my evening winds down in peace:</strong> </li></ul><p></p>`,
  },
  {
    id: "deep-work-log",
    category: "Goals & Vision",
    glyph: "laptop",
    label: "Creative & Study Log",
    title: "Deep Focus & Project Breakthroughs",
    subtitle: "Track progress on studies, coding, or creative projects",
    tag: "milestone",
    html: `<h3>Deep Work &amp; Builder's Log</h3><ul><li><strong>Project or study domain I focused on today:</strong> </li><li><strong>Key breakthrough or problem solved:</strong> </li><li><strong>Next clear step for my next focus session:</strong> </li></ul><p></p>`,
  },
  {
    id: "quiet-victories",
    category: "Goals & Vision",
    glyph: "trophy",
    label: "Quiet Victories",
    title: "Celebrating Unseen Progress",
    subtitle: "Honor internal growth that doesn't show up on a resume",
    tag: "milestone",
    html: `<h3>My Quiet Victories</h3><p><em>Celebrate the wins nobody else sees (holding a boundary, resting without guilt, staying calm, showing up):</em></p><ol><li></li><li></li><li></li></ol>`,
  },
  {
    id: "habit-friction",
    category: "Goals & Vision",
    glyph: "gear",
    label: "Ritual Design",
    title: "Designing Low-Friction Daily Rituals",
    subtitle: "Build sustainable habits that adapt to low-energy days",
    tag: "growth",
    html: `<h3>Sustainable Ritual Architecture</h3><ul><li><strong>The ritual I want to nourish:</strong> </li><li><strong>Full-energy version (15+ mins):</strong> </li><li><strong>Low-energy / Menstrual-phase version (2 mins):</strong> </li></ul><p></p>`,
  },
  {
    id: "financial-peace",
    category: "Goals & Vision",
    glyph: "diamond",
    label: "Abundance & Value",
    title: "Financial Peace & Self-Worth Reflection",
    subtitle: "Align money, boundaries, and long-term security",
    tag: "growth",
    html: `<h3>Stewardship &amp; Abundance Mindset</h3><ul><li><strong>One financial or career boundary I am proud of holding:</strong> </li><li><strong>An investment in my health, learning, or peace that paid off:</strong> </li><li><strong>My next calm, strategic step toward long-term freedom:</strong> </li></ul><p></p>`,
  },
  {
    id: "interview-confidence",
    category: "Goals & Vision",
    glyph: "mic",
    label: "High-Stakes Prep",
    title: "Pre-Interview / Presentation Grounding",
    subtitle: "Center your voice, story, and composure before big moments",
    tag: "milestone",
    html: `<h3>Poise, Story &amp; Conviction</h3><ul><li><strong>The core value and perspective only I bring to the room:</strong> </li><li><strong>My proudest real-world leadership or project story:</strong> </li><li><strong>My grounding reminder before I speak:</strong> <em>I am prepared, composed, and conversational.</em></li></ul><p></p>`,
  },
  {
    id: "future-one-year",
    category: "Goals & Vision",
    glyph: "telescope",
    label: "1-Year Horizon",
    title: "One Year From Today",
    subtitle: "Write from the perspective of your life 12 months ahead",
    tag: "growth",
    html: `<h3>One Year From Today</h3><p><em>Write in the present tense as if it is exactly one year from today and your quietest prayers have taken root...</em></p><p><br></p>`,
  },


  {
    id: "letter-future-self",
    category: "Letters & Creative",
    glyph: "envelope",
    label: "To Future Me",
    title: "A Letter to My Future Self",
    subtitle: "Send encouragement and perspective across time",
    tag: "milestone",
    html: `<h3>Dear Future Me,</h3><p><em>When you read this months from now, I want you to remember how much heart you put into this season...</em></p><p><br></p>`,
  },
  {
    id: "letter-younger-self",
    category: "Letters & Creative",
    glyph: "ribbon",
    label: "To Younger Me",
    title: "A Note to My Younger Self",
    subtitle: "Offer the safety and reassurance you once needed",
    tag: "healing",
    html: `<h3>Dear Younger Me,</h3><p><em>You didn't have to carry it all alone. Look at how far we have come...</em></p><p><br></p>`,
  },
  {
    id: "partner-appreciation",
    category: "Letters & Creative",
    glyph: "hearts",
    label: "Partner & Love",
    title: "Love, Intimacy & Partner Appreciation",
    subtitle: "Reflect on connection, tenderness, and shared moments",
    tag: "gratitude",
    html: `<h3>Reflections on Love &amp; Partnership</h3><ul><li><strong>A moment with my partner recently that made me feel deeply understood or cherished:</strong> </li><li><strong>How I can communicate my needs clearly and lovingly this week:</strong> </li><li><strong>Something sweet I want to do or share together soon:</strong> </li></ul><p></p>`,
  },
  {
    id: "difficult-conversation",
    category: "Letters & Creative",
    glyph: "speech",
    label: "Clear Truth",
    title: "Rehearsing a Tender or Difficult Conversation",
    subtitle: "Find calm, non-defensive words before speaking",
    tag: "boundaries",
    html: `<h3>Speaking with Clarity &amp; Grace</h3><ul><li><strong>What I genuinely feel (using "I feel..." instead of blame):</strong> </li><li><strong>What I specifically need or am requesting going forward:</strong> </li><li><strong>How I will stay grounded regardless of their reaction:</strong> </li></ul><p></p>`,
  },
  {
    id: "social-battery",
    category: "Letters & Creative",
    glyph: "users",
    label: "Connection Audit",
    title: "Relationships & Social Sanctuary Check",
    subtitle: "Notice who feels like home where you can exhale",
    tag: "reflection",
    html: `<h3>Who Feels Like Home?</h3><ul><li><strong>People in my life around whom my nervous system completely relaxes:</strong> </li><li><strong>A connection I want to nurture and reach out to:</strong> </li><li><strong>Where I need solitude to recharge my social battery:</strong> </li></ul><p></p>`,
  },
  {
    id: "core-values",
    category: "Letters & Creative",
    glyph: "pillar",
    label: "Core Values",
    title: "My Non-Negotiable Core Values",
    subtitle: "Clarify the principles that guide your decisions",
    tag: "reflection",
    html: `<h3>My Personal Constitution</h3><ul><li><strong>My top 3 non-negotiable values in this season of life:</strong> </li><li><strong>Where my daily schedule currently honors them:</strong> </li><li><strong>One place I am choosing integrity over people-pleasing:</strong> </li></ul><p></p>`,
  },
  {
    id: "book-resonance",
    category: "Letters & Creative",
    glyph: "books",
    label: "Commonplace Note",
    title: "Commonplace Book: Quotes & Ideas",
    subtitle: "Save passages from books, essays, or films that moved you",
    tag: "reflection",
    html: `<h3>Literary Commonplace Entry</h3><p><strong>Source / Book / Thinker:</strong> </p><blockquote><em>"Paste or write the quote here..."</em></blockquote><p><strong>Why this idea struck a chord in me today:</strong> </p>`,
  },
  {
    id: "poetry-canvas",
    category: "Letters & Creative",
    glyph: "quill",
    label: "Poetry & Verse",
    title: "Untitled Poem / Lyric Fragment",
    subtitle: "A quiet canvas for free verse, metaphors, and rhythm",
    tag: "poetry",
    html: `<h3>Verse &amp; Imagery</h3><p><em>Write in short lines, imagery, or free verse...</em></p><p><br></p>`,
  },
  {
    id: "three-self-discoveries",
    category: "Letters & Creative",
    glyph: "crystal",
    label: "Self-Discovery",
    title: "Three Things I Learned About Myself",
    subtitle: "Document your evolving self-awareness",
    tag: "growth",
    html: `<h3>Evolving Self-Portrait</h3><ol><li><strong>Something I realized about how I handle stress:</strong> </li><li><strong>Something that brings me more peace than I expected:</strong> </li><li><strong>A strength in myself I am learning to trust:</strong> </li></ol><p></p>`,
  },
];

const SOUL_PROMPTS = [
  "What emotion have I been politely ignoring this week, and what is it trying to protect?",
  "If my energy today were a season and a time of day, what would it be—and what does that season need?",
  "Write a short note of forgiveness to yourself for something you judged yourself harshly for recently.",
  "What boundaries have brought me the deepest peace lately?",
  "What is one small ritual that makes me feel most like myself?",
  "Who or what makes me feel safest to exhale completely?",
  "If I didn't have to prove anything to anyone today, how would I spend the next three hours?",
  "What is a quiet milestone I achieved recently that I haven't celebrated yet?",
  "What advice would the calmest, wisest version of me 5 years from now give me about today's worry?",
  "Where in my life am I confusing being busy with being fulfilled?",
  "What is one unspoken expectation I am ready to release?",
  "Describe a moment recently when you felt completely at home in your own skin.",
];

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function sanitizeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

function safeParseDate(dateStr?: string | null): Date {
  if (!dateStr) return new Date();
  const parsed = parseISO(dateStr);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function sanitizeReaderProseHtml(html: string): string {
  if (!html) return "";
  if (typeof window === "undefined" || typeof DOMParser === "undefined") {
    return html;
  }
  try {
    const doc = new DOMParser().parseFromString(html, "text/html");
    doc.body
      .querySelectorAll<HTMLElement>("*:not([data-check-toggle])")
      .forEach((el) => {
        el.removeAttribute("bgcolor");
        el.style.removeProperty("background");
        el.style.removeProperty("background-color");
        if (!el.getAttribute("style")?.trim()) {
          el.removeAttribute("style");
        }
      });
    return doc.body.innerHTML;
  } catch {
    return html;
  }
}

function stripHtmlToText(html: string): string {
  if (!html) return "";
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<\/li>/gi, "\n")
    .replace(/<\/h[1-6]>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .trim();
}

function getWordCount(html: string): number {
  const plain = stripHtmlToText(html);
  return plain ? plain.split(/\s+/).filter(Boolean).length : 0;
}

function getSentenceCount(html: string): number {
  const plain = stripHtmlToText(html);
  if (!plain) return 0;
  return plain.split(/[.!?]+/).filter((s) => s.trim().length > 0).length;
}

function getParagraphCount(html: string): number {
  const plain = stripHtmlToText(html);
  if (!plain) return 0;
  return plain.split(/\n+/).filter((p) => p.trim().length > 0).length;
}

function getReadingTimeMinutes(words: number): number {
  return Math.max(1, Math.ceil(words / 180));
}


let sharedJournalChimeCtx: AudioContext | null = null;

function playGentleChime() {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx = getAudioContextCtor();
    if (!AudioCtx) return;
    if (!sharedJournalChimeCtx || sharedJournalChimeCtx.state === "closed") {
      sharedJournalChimeCtx = new AudioCtx();
    }
    const ctx = sharedJournalChimeCtx;
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(528, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.45);
    gain.gain.setValueAtTime(0.14, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.4);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 1.45);
  } catch {}
}

type SoundscapeMode = "off" | "rain" | "pink" | "zen432" | "custom";

function useAmbientSoundscape() {
  const [mode, setMode] = useState<SoundscapeMode>("off");
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [customTrackName, setCustomTrackName] = useState<string>("");
  const [customAudioUrl, setCustomAudioUrl] = useState<string | null>(null);
  const [volume, setVolume] = useState<number>(0.6);

  const volumeRef = useRef<number>(0.6);
  const ctxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const customUrlRef = useRef<string | null>(null);

  const stopAll = useCallback(() => {
    if (cleanupRef.current) {
      cleanupRef.current();
      cleanupRef.current = null;
    }
    if (ctxRef.current) {
      ctxRef.current.close().catch(() => {});
      ctxRef.current = null;
      gainNodeRef.current = null;
    }
    if (audioElRef.current) {
      audioElRef.current.pause();
    }
    setIsPlaying(false);
  }, []);

  const startEngine = useCallback(
    async (targetMode: SoundscapeMode, explicitUrl?: string) => {
      stopAll();
      setMode(targetMode);

      if (targetMode === "off" || typeof window === "undefined") {
        return;
      }

      const activeMp3Url = explicitUrl || customUrlRef.current;

      if (targetMode === "custom") {
        if (!activeMp3Url) return;
        if (!audioElRef.current) {
          audioElRef.current = new Audio();
          audioElRef.current.loop = true;
          audioElRef.current.preload = "auto";
        }
        if (audioElRef.current.src !== activeMp3Url) {
          audioElRef.current.src = activeMp3Url;
          audioElRef.current.load();
        }
        audioElRef.current.volume = volumeRef.current;
        try {
          await audioElRef.current.play();
          setIsPlaying(true);
        } catch {
          setIsPlaying(false);
        }
        return;
      }

      const AudioCtx =
        getAudioContextCtor();
      if (!AudioCtx) return;

      const ctx: AudioContext = new AudioCtx();
      ctxRef.current = ctx;

      if (ctx.state !== "running") {
        await ctx.resume().catch(() => {});
      }

      if (targetMode === "rain" || targetMode === "pink") {
        const bufferSize = ctx.sampleRate * 2;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const output = buffer.getChannelData(0);
        let b0 = 0,
          b1 = 0,
          b2 = 0,
          b3 = 0,
          b4 = 0,
          b5 = 0,
          b6 = 0;

        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.969 * b2 + white * 0.153852;
          b3 = 0.8665 * b3 + white * 0.3104856;
          b4 = 0.55 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.016898;
          output[i] =
            (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
          b6 = white * 0.115926;
        }

        const noiseNode = ctx.createBufferSource();
        noiseNode.buffer = buffer;
        noiseNode.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = targetMode === "rain" ? "bandpass" : "lowpass";
        filter.frequency.value = targetMode === "rain" ? 1000 : 480;

        const gainNode = ctx.createGain();
        gainNode.gain.value =
          (targetMode === "rain" ? 0.65 : 0.45) * volumeRef.current;
        gainNodeRef.current = gainNode;

        noiseNode.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(ctx.destination);
        noiseNode.start(0);
        setIsPlaying(true);

        cleanupRef.current = () => {
          try {
            noiseNode.stop();
            noiseNode.disconnect();
          } catch {}
        };
      } else if (targetMode === "zen432") {
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gainNode = ctx.createGain();

        osc1.type = "sine";
        osc2.type = "sine";
        osc1.frequency.value = 216;
        osc2.frequency.value = 220;

        gainNode.gain.value = 0.12 * volumeRef.current;
        gainNodeRef.current = gainNode;

        osc1.connect(gainNode);
        osc2.connect(gainNode);
        gainNode.connect(ctx.destination);

        osc1.start();
        osc2.start();
        setIsPlaying(true);

        cleanupRef.current = () => {
          try {
            osc1.stop();
            osc2.stop();
            osc1.disconnect();
            osc2.disconnect();
          } catch {}
        };
      }
    },
    [stopAll],
  );

  const togglePlayPause = useCallback(async () => {
    if (mode === "off") {
      await startEngine(customUrlRef.current ? "custom" : "rain");
      return;
    }

    if (mode === "custom" && audioElRef.current) {
      if (isPlaying) {
        audioElRef.current.pause();
        setIsPlaying(false);
      } else {
        await audioElRef.current.play().catch(() => {});
        setIsPlaying(true);
      }
      return;
    }

    if (ctxRef.current) {
      if (ctxRef.current.state === "running") {
        await ctxRef.current.suspend();
        setIsPlaying(false);
      } else {
        await ctxRef.current.resume();
        setIsPlaying(true);
      }
    } else {
      await startEngine(mode);
    }
  }, [mode, isPlaying, startEngine]);

  const handleUploadCustomMp3 = useCallback(
    (file: File) => {
      if (!file) return;
      if (customUrlRef.current) {
        URL.revokeObjectURL(customUrlRef.current);
      }
      const nextUrl = URL.createObjectURL(file);
      customUrlRef.current = nextUrl;
      setCustomAudioUrl(nextUrl);
      setCustomTrackName(file.name.replace(/\.[^/.]+$/, ""));
      startEngine("custom", nextUrl);
    },
    [startEngine],
  );

  const handleVolumeChange = useCallback(
    (nextVol: number) => {
      volumeRef.current = nextVol;
      setVolume(nextVol);
      if (audioElRef.current) {
        audioElRef.current.volume = nextVol;
      }
      if (gainNodeRef.current && ctxRef.current) {
        const multiplier =
          mode === "zen432" ? 0.12 : mode === "rain" ? 0.65 : 0.45;
        gainNodeRef.current.gain.setTargetAtTime(
          multiplier * nextVol,
          ctxRef.current.currentTime,
          0.04,
        );
      }
    },
    [mode],
  );

  useEffect(() => {
    return () => {
      stopAll();
      if (audioElRef.current) {
        audioElRef.current.removeAttribute("src");
        audioElRef.current.load();
        audioElRef.current = null;
      }
      if (customUrlRef.current) {
        URL.revokeObjectURL(customUrlRef.current);
      }
    };
  }, [stopAll]);

  return {
    soundMode: mode,
    isPlaying,
    customTrackName,
    hasCustomAudio: Boolean(customAudioUrl),
    volume,
    selectSoundscape: startEngine,
    togglePlayPause,
    handleUploadCustomMp3,
    handleVolumeChange,
  };
}

// ============================================================================
// CUSTOM NON-EMOJI CHECKLIST STYLING HELPERS
// ============================================================================

function applyCustomCheckboxStyle(toggleEl: HTMLElement, checked: boolean) {
  toggleEl.setAttribute("data-checked", checked ? "true" : "false");
  toggleEl.setAttribute("contenteditable", "false");
  toggleEl.style.display = "inline-flex";
  toggleEl.style.alignItems = "center";
  toggleEl.style.justifyContent = "center";
  toggleEl.style.width = "16px";
  toggleEl.style.height = "16px";
  toggleEl.style.borderRadius = "5px";
  toggleEl.style.border = checked
    ? "1.5px solid #a55f78"
    : "1.5px solid #d990a8";
  toggleEl.style.backgroundColor = checked ? "#d990a8" : "transparent";
  toggleEl.style.color = "#ffffff";
  toggleEl.style.fontSize = "11px";
  toggleEl.style.fontWeight = "800";
  toggleEl.style.lineHeight = "1";
  toggleEl.style.marginRight = "9px";
  toggleEl.style.verticalAlign = "middle";
  toggleEl.style.cursor = "pointer";
  toggleEl.style.userSelect = "none";
  toggleEl.style.textDecoration = "none";
  toggleEl.innerHTML = checked
    ? `<svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.2 6.3L4.8 8.9L9.8 3.2"/></svg>`
    : "";
}

function buildChecklistBlockHtml(text: string, checked = false): string {
  const safeText = text ? escapeHtml(text) : "&#8203;";
  const border = checked ? "#a55f78" : "#d990a8";
  const bg = checked ? "#d990a8" : "transparent";
  const checkSvg = checked
    ? `<svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.2 6.3L4.8 8.9L9.8 3.2"/></svg>`
    : "";
  const textStyle =
    checked && text.trim().length > 0
      ? "text-decoration: line-through; opacity: 0.65;"
      : "text-decoration: none; opacity: 1;";

  return `<div data-checklist="true" style="margin: 5px 0; display: flex; align-items: baseline;"><span data-check-toggle="true" data-checked="${
    checked ? "true" : "false"
  }" contenteditable="false" style="display: inline-flex; align-items: center; justify-content: center; width: 16px; height: 16px; border-radius: 5px; border: 1.5px solid ${border}; background-color: ${bg}; color: #ffffff; margin-right: 9px; flex-shrink: 0; transform: translateY(2px); cursor: pointer; user-select: none;">${checkSvg}</span><span data-check-text="true" style="flex: 1; ${textStyle}">${safeText}</span></div>`;
}

function syncChecklistBlockStyles(root: HTMLElement) {
  const checklistBlocks = root.querySelectorAll<HTMLElement>(
    '[data-checklist="true"]',
  );

  checklistBlocks.forEach((block) => {
    const toggleEl = block.querySelector<HTMLElement>(
      '[data-check-toggle="true"]',
    );
    const textEl = block.querySelector<HTMLElement>('[data-check-text="true"]');

    if (toggleEl && textEl) {
      const attrChecked = toggleEl.getAttribute("data-checked");
      const isChecked =
        attrChecked !== null
          ? attrChecked === "true"
          : (toggleEl.textContent || "").includes("\u2611");

      // Upgrade legacy unicode checkboxes silently to custom vector boxes
      if (attrChecked === null) {
        applyCustomCheckboxStyle(toggleEl, isChecked);
      }

      const rawText = (textEl.textContent || "").replace(
        /[\u200B\s\u00A0]/g,
        "",
      );
      const hasActualText = rawText.length > 0;

      if (isChecked && hasActualText) {
        if (textEl.style.textDecoration !== "line-through") {
          textEl.style.textDecoration = "line-through";
        }
        if (textEl.style.opacity !== "0.65") {
          textEl.style.opacity = "0.65";
        }
      } else {
        if (textEl.style.textDecoration !== "none") {
          textEl.style.textDecoration = "none";
        }
        if (textEl.style.opacity !== "1") {
          textEl.style.opacity = "1";
        }
      }
    }
  });
}

const JOURNAL_PAGE_SIZE = 10;
const JOURNAL_LIST_COLUMNS =
  "id, user_id, entry_date, title, content, tags, is_pinned, is_starred, pinned_at, created_at, updated_at";
const loadedFontKeyCache = new Set<string>();
const DEFAULT_JOURNAL_TAB_TITLE = "Personal Journal Studio | MoonDay";

function buildJournalEntryHref(
  entry: { id: string; title?: string | null; entry_date?: string | null },
  view: "read" | "edit" = "read",
  basePath = "/journal",
): string {
  const params = new URLSearchParams();
  params.set("entry", String(entry.id));
  params.set("mode", view === "edit" ? "edit" : "reader");
  const slug = slugifyJournalTitle(entry.title);
  if (slug) {
    params.set("ref", slug);
  } else if (entry.entry_date) {
    params.set("ref", entry.entry_date);
  }
  return `${basePath}?${params.toString()}`;
}
function formatEntryTabTitle(
  rawTitle?: string | null,
  entryDate?: string | null,
  prefix = "",
  sectionLabel = "Journal",
): string {
  const clean = (rawTitle || "").trim();
  const baseTitle = clean
    ? clean
    : entryDate
      ? `Untitled Reflection (${format(safeParseDate(entryDate), "MMM d")})`
      : "Untitled Reflection";
  return `${prefix}${baseTitle} — ${sectionLabel} | MoonDay`;
}

function syncRuledSpanSnapping(root: HTMLElement, ruledRowPx: number) {
  const sizedNodes = root.querySelectorAll<HTMLElement>(
    "span[style*='font-size'], font[style*='font-size']",
  );
  sizedNodes.forEach((el) => {
    const px = parseFloat(el.style.fontSize || "");
    if (!Number.isFinite(px) || px <= 0) {
      if (el.hasAttribute("data-size-span")) {
        el.removeAttribute("data-size-span");
      }
      return;
    }
    const rowsNeeded = Math.max(
      1,
      Math.min(3, Math.ceil((px * 1.18) / ruledRowPx)),
    );
    const nextVal = String(rowsNeeded);
    if (el.getAttribute("data-size-span") !== nextVal) {
      el.setAttribute("data-size-span", nextVal);
    }
  });
}

const INLINE_FONT_SENTINEL = "moonday-font-target";

interface EditorSelectionUiState {
  syncKey: string;
  hasSelection: boolean;
  inlineFontFamilyId: FontFamilyId | null;
  inlineCustomFontName: string;
  isMixedFont: boolean;
  inlineFontSizeLabel: string | null;
  customFontInputOpen: boolean;
  customFontDraftOverride: string | null;
}

function createEmptySelectionState(syncKey: string): EditorSelectionUiState {
  return {
    syncKey,
    hasSelection: false,
    inlineFontFamilyId: null,
    inlineCustomFontName: "",
    isMixedFont: false,
    inlineFontSizeLabel: null,
    customFontInputOpen: false,
    customFontDraftOverride: null,
  };
}

function rangeContainsLiveNodes(range: Range, root: HTMLElement): boolean {
  return root.contains(range.startContainer) && root.contains(range.endContainer);
}

function rangeHasSelectableText(range: Range): boolean {
  return !range.collapsed && range.toString().length > 0;
}

function clampRangeToEditor(sel: Selection, root: HTMLElement): Range | null {
  if (sel.rangeCount === 0) return null;
  const raw = sel.getRangeAt(0);
  const anchorNode = sel.anchorNode;
  const focusNode = sel.focusNode;
  if (!anchorNode || !root.contains(anchorNode)) return null;
  if (focusNode && root.contains(focusNode)) {
    return raw.cloneRange();
  }
  if (!focusNode) return null;
  try {
    const pos = root.compareDocumentPosition(focusNode);
    const clamped = document.createRange();
    if (pos & Node.DOCUMENT_POSITION_PRECEDING) {
      clamped.setStart(root, 0);
      clamped.setEnd(anchorNode, sel.anchorOffset);
      return clamped;
    }
    if (pos & Node.DOCUMENT_POSITION_FOLLOWING) {
      clamped.setStart(anchorNode, sel.anchorOffset);
      clamped.setEnd(root, root.childNodes.length);
      return clamped;
    }
  } catch {}
  return null;
}

function getEffectiveFontForNode(
  node: Node | null,
  root: HTMLElement,
): { fontId: FontFamilyId; customName: string } | null {
  let curr: Node | null =
    node && node.nodeType === Node.ELEMENT_NODE ? node : node?.parentNode || null;
  while (curr && curr !== root) {
    if (curr.nodeType === Node.ELEMENT_NODE) {
      const resolved = resolveFontIdFromElement(curr as HTMLElement);
      if (resolved) return resolved;
    }
    curr = curr.parentNode;
  }
  return null;
}

function detectSelectionFont(
  range: Range,
  root: HTMLElement,
  baseFontId: FontFamilyId,
  baseCustomFontName: string,
): {
  fontId: FontFamilyId | null;
  customName: string;
  isMixed: boolean;
} {
  if (!rangeHasSelectableText(range)) {
    const info = getEffectiveFontForNode(range.startContainer, root);
    if (!info) return { fontId: null, customName: "", isMixed: false };
    return {
      fontId: info.fontId,
      customName: info.customName,
      isMixed: false,
    };
  }

  const scope =
    range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
      ? range.commonAncestorContainer
      : range.commonAncestorContainer.parentNode || root;
  const walkerRoot = root.contains(scope) ? scope : root;
  const walker = document.createTreeWalker(walkerRoot, NodeFilter.SHOW_TEXT);

  let found: { fontId: FontFamilyId; customName: string } | null = null;
  let foundKey = "";
  let inspected = 0;
  let current = walker.nextNode();

  while (current && inspected < 600) {
    const textNode = current as Text;
    current = walker.nextNode();
    let intersects = false;
    try {
      intersects = range.intersectsNode(textNode);
    } catch {
      continue;
    }
    if (!intersects) continue;
    if (textNode.parentElement?.closest('[contenteditable="false"]')) continue;
    const len = textNode.nodeValue?.length ?? 0;
    const start = textNode === range.startContainer ? range.startOffset : 0;
    const end = textNode === range.endContainer ? range.endOffset : len;
    if (end <= start) continue;
    const slice = (textNode.nodeValue || "").slice(start, end);
    if (!slice) continue;
    inspected++;

    const info = getEffectiveFontForNode(textNode, root) ?? {
      fontId: baseFontId,
      customName: baseCustomFontName,
    };
    const key = `${info.fontId}|${info.customName.toLowerCase()}`;
    if (!found) {
      found = info;
      foundKey = key;
    } else if (key !== foundKey) {
      return { fontId: null, customName: "", isMixed: true };
    }
  }

  if (!found) {
    const info = getEffectiveFontForNode(range.startContainer, root);
    return {
      fontId: info?.fontId ?? null,
      customName: info?.customName ?? "",
      isMixed: false,
    };
  }

  const matchesBase =
    found.fontId === baseFontId &&
    (found.fontId !== "custom" ||
      found.customName.toLowerCase() === baseCustomFontName.toLowerCase());
  if (matchesBase) {
    return { fontId: null, customName: "", isMixed: false };
  }
  return {
    fontId: found.fontId,
    customName: found.customName,
    isMixed: false,
  };
}

function getEdgeTextNode(el: Node, fromEnd: boolean): Text | null {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  if (!fromEnd) {
    return walker.nextNode() as Text | null;
  }
  let last: Text | null = null;
  let curr = walker.nextNode();
  while (curr) {
    last = curr as Text;
    curr = walker.nextNode();
  }
  return last;
}

function selectFormattedElements(
  elements: HTMLElement[],
  sel: Selection,
): Range | null {
  const live = elements.filter((el) => el.isConnected);
  if (live.length === 0) return null;
  const newRange = document.createRange();
  const firstText = getEdgeTextNode(live[0], false);
  const lastText = getEdgeTextNode(live[live.length - 1], true);
  try {
    if (firstText && lastText) {
      newRange.setStart(firstText, 0);
      newRange.setEnd(lastText, lastText.nodeValue?.length ?? 0);
    } else {
      newRange.setStartBefore(live[0]);
      newRange.setEndAfter(live[live.length - 1]);
    }
    sel.removeAllRanges();
    sel.addRange(newRange);
    return newRange.cloneRange();
  } catch {
    return null;
  }
}

function applyInlineFontAttrs(
  el: HTMLElement,
  fontCss: string,
  fontId: FontFamilyId,
  cleanCustomName: string,
) {
  el.style.fontFamily = fontCss;
  el.setAttribute("data-inline-font", fontId);
  if (fontId === "custom" && cleanCustomName) {
    el.setAttribute("data-custom-font", cleanCustomName);
  } else {
    el.removeAttribute("data-custom-font");
  }
}

function stripConflictingDescendantFonts(container: HTMLElement) {
  container
    .querySelectorAll<HTMLElement>(
      "[style*='font-family' i], font[face], [data-inline-font], [data-custom-font]",
    )
    .forEach((el) => {
      if (el.closest('[contenteditable="false"]')) return;
      el.style.removeProperty("font-family");
      el.removeAttribute("face");
      el.removeAttribute("data-inline-font");
      el.removeAttribute("data-custom-font");
      if (!el.getAttribute("style")?.trim()) {
        el.removeAttribute("style");
      }
    });
}

function applyInlineFontWithRangeFallback(
  range: Range,
  root: HTMLElement,
  fontCss: string,
  fontId: FontFamilyId,
  cleanCustomName: string,
): HTMLElement[] {
  const scope =
    range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
      ? range.commonAncestorContainer
      : range.commonAncestorContainer.parentNode || root;
  const walkerRoot = root.contains(scope) ? scope : root;
  const walker = document.createTreeWalker(walkerRoot, NodeFilter.SHOW_TEXT);
  const segments: Array<{ node: Text; start: number; end: number }> = [];

  let current = walker.nextNode();
  while (current) {
    const textNode = current as Text;
    current = walker.nextNode();
    let intersects = false;
    try {
      intersects = range.intersectsNode(textNode);
    } catch {
      continue;
    }
    if (!intersects) continue;
    if (textNode.parentElement?.closest('[contenteditable="false"]')) continue;
    const len = textNode.nodeValue?.length ?? 0;
    const start = textNode === range.startContainer ? range.startOffset : 0;
    const end = textNode === range.endContainer ? range.endOffset : len;
    if (end <= start) continue;
    segments.push({ node: textNode, start, end });
  }

  const createdSpans: HTMLElement[] = [];
  for (const seg of segments) {
    let target = seg.node;
    const len = target.nodeValue?.length ?? 0;
    if (seg.end < len) {
      target.splitText(seg.end);
    }
    if (seg.start > 0) {
      target = target.splitText(seg.start);
    }
    const span = document.createElement("span");
    applyInlineFontAttrs(span, fontCss, fontId, cleanCustomName);
    target.parentNode?.insertBefore(span, target);
    span.appendChild(target);
    createdSpans.push(span);
  }
  return createdSpans;
}

function applyInlineFontToSelection(
  root: HTMLElement,
  sel: Selection,
  range: Range,
  fontId: FontFamilyId,
  cleanCustomName: string,
): Range | null {
  const fontCss = resolveFontCss(fontId, cleanCustomName);
  const fallbackSnapshot = range.cloneRange();

  sel.removeAllRanges();
  sel.addRange(range.cloneRange());

  try {
    document.execCommand("styleWithCSS", false, "true");
  } catch {}
  try {
    document.execCommand("fontName", false, INLINE_FONT_SENTINEL);
  } catch {}

  const rawMatches = Array.from(
    root.querySelectorAll<HTMLElement>(
      `font[face*="${INLINE_FONT_SENTINEL}" i], [style*="${INLINE_FONT_SENTINEL}" i]`,
    ),
  );

  // Convert bottom-up so nested <font> tags replace cleanly without invalidating parent refs
  const converted: HTMLElement[] = [];
  for (let i = rawMatches.length - 1; i >= 0; i--) {
    const el = rawMatches[i];
    if (!el.isConnected || el.closest('[contenteditable="false"]')) continue;
    if (el.tagName.toLowerCase() === "font") {
      const span = document.createElement("span");
      const existingStyle = el.getAttribute("style");
      if (existingStyle) span.setAttribute("style", existingStyle);
      const colorAttr = el.getAttribute("color")?.trim();
      if (colorAttr && !span.style.color) {
        span.style.color = colorAttr;
      }
      const sizeAttr = el.getAttribute("size")?.trim();
      const sizeMap: Record<string, string> = {
        "1": "x-small",
        "2": "small",
        "3": "medium",
        "4": "large",
        "5": "x-large",
        "6": "xx-large",
        "7": "xxx-large",
      };
      if (sizeAttr && sizeMap[sizeAttr] && !span.style.fontSize) {
        span.style.fontSize = sizeMap[sizeAttr];
      }
      while (el.firstChild) {
        span.appendChild(el.firstChild);
      }
      applyInlineFontAttrs(span, fontCss, fontId, cleanCustomName);
      el.replaceWith(span);
      converted.push(span);
    } else {
      applyInlineFontAttrs(el, fontCss, fontId, cleanCustomName);
      converted.push(el);
    }
  }
  converted.reverse();

  const topLevelApplied = converted.filter(
    (el) => !converted.some((other) => other !== el && other.contains(el)),
  );

  let finalApplied: HTMLElement[];
  if (topLevelApplied.length > 0) {
    for (const el of topLevelApplied) {
      stripConflictingDescendantFonts(el);
      applyInlineFontAttrs(el, fontCss, fontId, cleanCustomName);
    }
    finalApplied = topLevelApplied;
  } else if (rangeContainsLiveNodes(fallbackSnapshot, root)) {
    finalApplied = applyInlineFontWithRangeFallback(
      fallbackSnapshot,
      root,
      fontCss,
      fontId,
      cleanCustomName,
    );
  } else {
    finalApplied = [];
  }

  return selectFormattedElements(finalApplied, sel);
}

/**
 * Stationery Rich Text Editor
 */

const RichTextEditor = ({
  value,
  editorSyncKey,
  onChange,
  placeholder,
  paperStyle,
  onPaperStyleChange,
  fontFamilyId,
  onFontFamilyChange,
  customFontName,
  fontSizePx = 20,
  onFontSizePxChange,
  lineSpacing,
  onLineSpacingChange,
  marginWidth,
  onMarginWidthChange,
  wordGoal,
  onWordGoalChange,
  isZenMode,
  onToggleZenMode,
  onOpenTemplateModal,
}: {
  value: string;
  editorSyncKey: string;
  onChange: (html: string) => void;
  placeholder?: string;
  paperStyle: PaperStyle;
  onPaperStyleChange: (style: PaperStyle) => void;
  fontFamilyId: FontFamilyId;
  onFontFamilyChange: (id: FontFamilyId, customFontName?: string) => void;
  customFontName: string;
  fontSizePx?: number;
  onFontSizePxChange?: (size: number) => void;
  lineSpacing: LineSpacingOption;
  onLineSpacingChange: (sp: LineSpacingOption) => void;
  marginWidth: MarginWidthOption;
  onMarginWidthChange: (m: MarginWidthOption) => void;
  wordGoal: number;
  onWordGoalChange: (goal: number) => void;
  isZenMode: boolean;
  onToggleZenMode: () => void;
  onOpenTemplateModal: () => void;
}) => {
  const editorContainerRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const isRestoringSelectionRef = useRef(false);
  const customFontInputRef = useRef<HTMLInputElement>(null);
  const lastSyncKeyRef = useRef<string>("");

  const [fallbackFontSizePx, setFallbackFontSizePx] = useState<number>(20);
  const safeFontSizePx =
    typeof fontSizePx === "number" &&
    Number.isFinite(fontSizePx) &&
    fontSizePx >= 12 &&
    fontSizePx <= 38
      ? fontSizePx
      : fallbackFontSizePx;

  const commitFontSizePx = useCallback(
    (nextSize: number) => {
      const clamped = Math.max(12, Math.min(38, Math.round(nextSize || 20)));
      setFallbackFontSizePx(clamped);
      if (typeof onFontSizePxChange === "function") {
        onFontSizePxChange(clamped);
      }
    },
    [onFontSizePxChange],
  );

  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkError, setLinkError] = useState("");
  const [showFindReplace, setShowFindReplace] = useState(false);
  const [findText, setFindText] = useState("");
  const [replaceText, setReplaceText] = useState("");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [measuredHeaderPx, setMeasuredHeaderPx] = useState(68);
  const [isToolbarPinned, setIsToolbarPinned] = useState(false);
  const [showStyleBar, setShowStyleBar] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const effectiveStickyTop = isZenMode ? 0 : measuredHeaderPx;

  const [activeFormats, setActiveFormats] = useState({
    bold: false,
    italic: false,
    underline: false,
    strikeThrough: false,
  });

  const [rawSelectionState, setRawSelectionState] =
    useState<EditorSelectionUiState>(() =>
      createEmptySelectionState(editorSyncKey),
    );
  const selectionState =
    rawSelectionState.syncKey === editorSyncKey
      ? rawSelectionState
      : createEmptySelectionState(editorSyncKey);

  const hasTextSelection = selectionState.hasSelection;
  const inlineFontFamilyId = selectionState.inlineFontFamilyId;
  const inlineCustomFontName = selectionState.inlineCustomFontName;
  const isMixedInlineFont = selectionState.isMixedFont;
  const inlineFontSizeLabel = selectionState.inlineFontSizeLabel;
  const customFontInputOpen = selectionState.customFontInputOpen;

  const updateSelectionState = useCallback(
    (
      updater:
        | Partial<Omit<EditorSelectionUiState, "syncKey">>
        | ((prev: EditorSelectionUiState) => EditorSelectionUiState),
    ) => {
      setRawSelectionState((prevRaw) => {
        const prev =
          prevRaw.syncKey === editorSyncKey
            ? prevRaw
            : createEmptySelectionState(editorSyncKey);
        const next =
          typeof updater === "function"
            ? updater(prev)
            : { ...prev, ...updater, syncKey: editorSyncKey };
        if (
          next.syncKey === prev.syncKey &&
          next.hasSelection === prev.hasSelection &&
          next.inlineFontFamilyId === prev.inlineFontFamilyId &&
          next.inlineCustomFontName === prev.inlineCustomFontName &&
          next.isMixedFont === prev.isMixedFont &&
          next.inlineFontSizeLabel === prev.inlineFontSizeLabel &&
          next.customFontInputOpen === prev.customFontInputOpen &&
          next.customFontDraftOverride === prev.customFontDraftOverride
        ) {
          return prevRaw;
        }
        return next;
      });
    },
    [editorSyncKey],
  );

  const showCustomFontInput =
    customFontInputOpen ||
    (hasTextSelection
      ? inlineFontFamilyId === "custom"
      : fontFamilyId === "custom");

  const activeCustomFontLabel = hasTextSelection
    ? inlineFontFamilyId === "custom"
      ? inlineCustomFontName
      : ""
    : fontFamilyId === "custom"
      ? customFontName
      : "";

  const customFontDraft =
    selectionState.customFontDraftOverride ?? activeCustomFontLabel;

  const selectedFontFamilyValue: string = isMixedInlineFont
    ? "__mixed__"
    : customFontInputOpen
      ? "custom"
      : (inlineFontFamilyId ?? fontFamilyId);

  const defaultLabelForBaseSize = useMemo(() => {
    const exact = FONT_SIZES.find(
      (f) => parseInt(f.size, 10) === safeFontSizePx,
    );
    return exact ? exact.label : "Normal (Default)";
  }, [safeFontSizePx]);

  const selectedFontSizeLabel = inlineFontSizeLabel ?? defaultLabelForBaseSize;
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  // Apply strict baseline grid across ALL 5 patterned/lined papers 

  const isAlignedPaper = paperStyle !== "blank";

  const activeFontCss = useMemo(
    () => resolveFontCss(fontFamilyId, customFontName),
    [fontFamilyId, customFontName],
  );

  const editorBaseFontPx = useMemo(
    () => resolveFontSizePx(fontFamilyId, safeFontSizePx),
    [fontFamilyId, safeFontSizePx],
  );

  const ruledRowPx = useMemo(() => {
    const spacingNum = Number(lineSpacing) || 1.8;
    return Math.max(26, Math.round(editorBaseFontPx * spacingNum));
  }, [editorBaseFontPx, lineSpacing]);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const measureHeader = () => {
      const header = document.querySelector("header");
      const h = header ? Math.round(header.getBoundingClientRect().height) : 0;
      setMeasuredHeaderPx((prev) => (prev === h ? prev : h));
    };
    const rafId = window.requestAnimationFrame(measureHeader);
    const header = document.querySelector("header");
    const ro =
      header && typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(measureHeader)
        : null;
    if (ro && header) ro.observe(header);
    window.addEventListener("resize", measureHeader);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener("resize", measureHeader);
    };
  }, []);
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsToolbarPinned(!entry.isIntersecting);
      },
      {
        rootMargin: `-${effectiveStickyTop + 1}px 0px 0px 0px`,
        threshold: 0,
      },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [effectiveStickyTop]);

  // Inject strict baseline-grid CSS for all 5 lined/patterned papers 

  useEffect(() => {
    if (typeof document === "undefined") return;
    const legacy = document.getElementById("moonday-journal-ruled-grid-css");
    if (legacy) legacy.remove();

    const styleId = "moonday-journal-ruled-grid-css-v2";
    if (document.getElementById(styleId)) return;

    const styleEl = document.createElement("style");
    styleEl.id = styleId;
    styleEl.innerHTML = `
      .moonday-ruled-canvas {
        line-height: var(--ruled-row) !important;
      }
      .moonday-ruled-canvas p,
      .moonday-ruled-canvas div:not([data-columns="true"]),
      .moonday-ruled-canvas li,
      .moonday-ruled-canvas ul,
      .moonday-ruled-canvas ol,
      .moonday-ruled-canvas h1,
      .moonday-ruled-canvas h2,
      .moonday-ruled-canvas h3,
      .moonday-ruled-canvas blockquote,
      .moonday-ruled-canvas pre {
        margin-top: 0 !important;
        margin-bottom: 0 !important;
        padding-top: 0 !important;
        padding-bottom: 0 !important;
        line-height: var(--ruled-row) !important;
      }
      .moonday-ruled-canvas [data-columns="true"] {
        margin-top: var(--ruled-row) !important;
        margin-bottom: var(--ruled-row) !important;
        box-sizing: border-box !important;
      }
      .moonday-ruled-canvas h2 {
        font-size: var(--ruled-h2-size) !important;
      }
      .moonday-ruled-canvas h3 {
        font-size: var(--ruled-h3-size) !important;
      }
      .moonday-ruled-canvas hr {
        margin: 0 !important;
        border: 0 !important;
        height: var(--ruled-row) !important;
        background: linear-gradient(
          to bottom,
          transparent calc(50% - 0.5px),
          rgba(165, 95, 120, 0.32) calc(50% - 0.5px),
          rgba(165, 95, 120, 0.32) calc(50% + 0.5px),
          transparent calc(50% + 0.5px)
        ) !important;
      }
      .moonday-ruled-canvas [data-checklist="true"] {
        margin: 0 !important;
        min-height: var(--ruled-row) !important;
        line-height: var(--ruled-row) !important;
        align-items: center !important;
      }
      .moonday-ruled-canvas [data-check-toggle="true"] {
        transform: none !important;
      }
      .moonday-ruled-canvas [data-size-span="1"] {
        line-height: var(--ruled-row) !important;
        vertical-align: baseline;
      }
      .moonday-ruled-canvas [data-size-span="2"] {
        line-height: calc(var(--ruled-row) * 2) !important;
        vertical-align: baseline;
      }
      .moonday-ruled-canvas [data-size-span="3"] {
        line-height: calc(var(--ruled-row) * 3) !important;
        vertical-align: baseline;
      }
    `;
    document.head.appendChild(styleEl);
  }, []);

  // Only replace DOM innerHTML when an explicit external sync key changes
  useEffect(() => {
    if (!editorRef.current) return;
    if (lastSyncKeyRef.current !== editorSyncKey) {
      savedRangeRef.current = null;
      editorRef.current.innerHTML = value || "";
      ensureFontsForHtml(value || "");
      syncChecklistBlockStyles(editorRef.current);
      syncRuledSpanSnapping(editorRef.current, ruledRowPx);
      lastSyncKeyRef.current = editorSyncKey;
    }
  }, [value, editorSyncKey, ruledRowPx]);

  // Re-snap any inline sized spans whenever ruledRowPx changes
  useEffect(() => {
    if (!editorRef.current) return;
    syncRuledSpanSnapping(editorRef.current, ruledRowPx);
  }, [ruledRowPx, paperStyle]);

  useEffect(() => {
    if (customFontInputOpen) {
      customFontInputRef.current?.focus({ preventScroll: true });
    }
  }, [customFontInputOpen]);

  const getSavedNonCollapsedRange = useCallback((): Range | null => {
    const root = editorRef.current;
    const saved = savedRangeRef.current;
    if (!root || !saved) return null;
    if (!rangeContainsLiveNodes(saved, root)) {
      savedRangeRef.current = null;
      return null;
    }
    return rangeHasSelectableText(saved) ? saved.cloneRange() : null;
  }, []);

  const saveCurrentSelection = useCallback(() => {
    if (typeof window === "undefined" || isRestoringSelectionRef.current) {
      return;
    }
    const root = editorRef.current;
    if (!root) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const clamped = clampRangeToEditor(sel, root);
    if (!clamped) return;
    savedRangeRef.current = clamped.cloneRange();
  }, []);

  const restoreSavedSelection = useCallback(
    (focusEditor = false): Selection | null => {
      if (typeof window === "undefined") return null;
      const root = editorRef.current;
      const sel = window.getSelection();
      if (!root || !sel) return sel;

      // Capture a live clone BEFORE focusing so focus-triggered selectionchange cannot clobber it
      const saved = savedRangeRef.current;
      const snapshot =
        saved && rangeContainsLiveNodes(saved, root)
          ? saved.cloneRange()
          : saved && ((savedRangeRef.current = null), null);

      isRestoringSelectionRef.current = true;
      try {
        if (focusEditor) {
          root.focus({ preventScroll: true });
        }
        if (snapshot && rangeContainsLiveNodes(snapshot, root)) {
          sel.removeAllRanges();
          sel.addRange(snapshot);
        }
      } catch {
      } finally {
        isRestoringSelectionRef.current = false;
      }
      return sel;
    },
    [],
  );

  const updateActiveStatesFromRange = useCallback(
    (range: Range | null) => {
      if (typeof window === "undefined") return;
      const root = editorRef.current;
      if (!root || !range || !rangeContainsLiveNodes(range, root)) {
        updateSelectionState((prev) => ({
          ...prev,
          hasSelection: false,
          inlineFontFamilyId: null,
          inlineCustomFontName: "",
          isMixedFont: false,
          inlineFontSizeLabel: null,
        }));
        return;
      }

      try {
        const nextBold = document.queryCommandState("bold");
        const nextItalic = document.queryCommandState("italic");
        const nextUnderline = document.queryCommandState("underline");
        const nextStrike = document.queryCommandState("strikeThrough");
        setActiveFormats((prev) =>
          prev.bold === nextBold &&
          prev.italic === nextItalic &&
          prev.underline === nextUnderline &&
          prev.strikeThrough === nextStrike
            ? prev
            : {
                bold: nextBold,
                italic: nextItalic,
                underline: nextUnderline,
                strikeThrough: nextStrike,
              },
        );
      } catch {}

      let node: Node | null = range.startContainer;
      let inlineSize = "";
      while (node && node !== root) {
        if (
          node.nodeType === Node.ELEMENT_NODE &&
          (node as HTMLElement).style?.fontSize
        ) {
          inlineSize = (node as HTMLElement).style.fontSize;
          break;
        }
        node = node.parentNode;
      }
      const sizeMatch = FONT_SIZES.find((f) => f.size === inlineSize);
      const fontInfo = detectSelectionFont(
        range,
        root,
        fontFamilyId,
        customFontName,
      );
      const hasSel = rangeHasSelectableText(range);

      updateSelectionState((prev) => ({
        ...prev,
        hasSelection: hasSel,
        inlineFontFamilyId: fontInfo.fontId,
        inlineCustomFontName: fontInfo.customName,
        isMixedFont: fontInfo.isMixed,
        inlineFontSizeLabel: sizeMatch ? sizeMatch.label : null,
      }));
    },
    [fontFamilyId, customFontName, updateSelectionState],
  );

  const updateActiveStates = useCallback(() => {
    if (typeof window === "undefined" || isRestoringSelectionRef.current) {
      return;
    }
    const root = editorRef.current;
    if (!root) return;
    const saved = savedRangeRef.current;
    const sel = window.getSelection();
    const liveClamped =
      sel && sel.rangeCount > 0 ? clampRangeToEditor(sel, root) : null;
    if (liveClamped) {
      savedRangeRef.current = liveClamped.cloneRange();
      updateActiveStatesFromRange(liveClamped);
    } else if (saved && rangeContainsLiveNodes(saved, root)) {
      updateActiveStatesFromRange(saved);
    }
  }, [updateActiveStatesFromRange]);

  const syncSelectionFromDocument = useCallback(() => {
    if (typeof window === "undefined" || isRestoringSelectionRef.current) {
      return;
    }
    const root = editorRef.current;
    if (!root) return;
    const sel = window.getSelection();
    const clamped =
      sel && sel.rangeCount > 0 ? clampRangeToEditor(sel, root) : null;

    if (clamped) {
      savedRangeRef.current = clamped.cloneRange();
      updateActiveStatesFromRange(clamped);
      return;
    }

    const activeEl = document.activeElement;
    if (
      activeEl &&
      activeEl !== document.body &&
      activeEl !== document.documentElement &&
      !editorContainerRef.current?.contains(activeEl)
    ) {
      savedRangeRef.current = null;
      updateActiveStatesFromRange(null);
    }
  }, [updateActiveStatesFromRange]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        target !== document.documentElement &&
        target !== document.body &&
        !editorContainerRef.current?.contains(target)
      ) {
        savedRangeRef.current = null;
        setRawSelectionState((prev) => {
          const base = createEmptySelectionState(editorSyncKey);
          return prev.syncKey === editorSyncKey &&
            !prev.hasSelection &&
            !prev.inlineFontFamilyId &&
            !prev.isMixedFont &&
            !prev.inlineFontSizeLabel &&
            !prev.customFontInputOpen
            ? prev
            : base;
        });
      }
    };
    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        target !== document.body &&
        target !== document.documentElement &&
        !editorContainerRef.current?.contains(target)
      ) {
        savedRangeRef.current = null;
        setRawSelectionState((prev) => {
          const base = createEmptySelectionState(editorSyncKey);
          return prev.syncKey === editorSyncKey &&
            !prev.hasSelection &&
            !prev.inlineFontFamilyId &&
            !prev.isMixedFont &&
            !prev.inlineFontSizeLabel &&
            !prev.customFontInputOpen
            ? prev
            : base;
        });
      }
    };
    document.addEventListener("selectionchange", syncSelectionFromDocument);
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("focusin", handleFocusIn);
    return () => {
      document.removeEventListener(
        "selectionchange",
        syncSelectionFromDocument,
      );
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("focusin", handleFocusIn);
    };
  }, [syncSelectionFromDocument, editorSyncKey]);

  const emitChange = useCallback(() => {
    if (editorRef.current) {
      syncChecklistBlockStyles(editorRef.current);
      syncRuledSpanSnapping(editorRef.current, ruledRowPx);
      onChange(editorRef.current.innerHTML);
    }
    saveCurrentSelection();
    updateActiveStates();
  }, [onChange, updateActiveStates, saveCurrentSelection, ruledRowPx]);

  const executeCommand = (command: string, arg: string = "") => {
    restoreSavedSelection(true);
    try {
      document.execCommand("styleWithCSS", false, "true");
    } catch {}
    document.execCommand(command, false, arg);
    emitChange();
  };

  const applyInlineFontAndRestore = (
    targetFontId: FontFamilyId,
    cleanCustomName: string,
    range: Range,
  ) => {
    const root = editorRef.current;
    if (!root) return;
    ensureGoogleFontsLoaded(
      targetFontId,
      targetFontId === "custom" ? cleanCustomName : undefined,
    );
    isRestoringSelectionRef.current = true;
    try {
      root.focus({ preventScroll: true });
      const sel = window.getSelection();
      if (!sel) return;
      const nextRange = applyInlineFontToSelection(
        root,
        sel,
        range,
        targetFontId,
        cleanCustomName,
      );
      if (nextRange) {
        savedRangeRef.current = nextRange.cloneRange();
      }
    } finally {
      isRestoringSelectionRef.current = false;
    }
    syncChecklistBlockStyles(root);
    syncRuledSpanSnapping(root, ruledRowPx);
    onChange(root.innerHTML);
    updateSelectionState({
      hasSelection: true,
      inlineFontFamilyId: targetFontId,
      inlineCustomFontName: targetFontId === "custom" ? cleanCustomName : "",
      isMixedFont: false,
      customFontInputOpen: false,
      customFontDraftOverride: null,
    });
  };

  const handleFontFamilySelect = (nextFontId: FontFamilyId) => {
    if (nextFontId === "custom") {
      const savedRange = getSavedNonCollapsedRange();
      const draftSeed = savedRange
        ? inlineFontFamilyId === "custom"
          ? inlineCustomFontName
          : ""
        : fontFamilyId === "custom"
          ? customFontName
          : "";
      updateSelectionState({
        customFontInputOpen: true,
        customFontDraftOverride: draftSeed,
      });
      return;
    }

    const savedRange = getSavedNonCollapsedRange();
    if (savedRange) {
      applyInlineFontAndRestore(nextFontId, "", savedRange);
      return;
    }

    updateSelectionState({
      inlineFontFamilyId: null,
      inlineCustomFontName: "",
      isMixedFont: false,
      customFontInputOpen: false,
      customFontDraftOverride: null,
    });
    onFontFamilyChange(nextFontId);
  };

  const handleCommitCustomFont = () => {
    const clean = sanitizeCustomFontName(customFontDraft);
    const savedRange = getSavedNonCollapsedRange();

    if (!clean) {
      if (savedRange) {
        updateSelectionState({
          customFontInputOpen: false,
          customFontDraftOverride: null,
        });
        restoreSavedSelection(true);
      } else {
        updateSelectionState({
          customFontInputOpen: false,
          customFontDraftOverride: null,
        });
        if (fontFamilyId === "custom") {
          onFontFamilyChange("custom", "");
        }
      }
      return;
    }

    ensureGoogleFontsLoaded("custom", clean);

    if (savedRange) {
      applyInlineFontAndRestore("custom", clean, savedRange);
      return;
    }

    updateSelectionState({
      inlineFontFamilyId: null,
      inlineCustomFontName: "",
      isMixedFont: false,
      customFontInputOpen: false,
      customFontDraftOverride: null,
    });
    onFontFamilyChange("custom", clean);
  };

  const handleCancelCustomFont = () => {
    updateSelectionState({
      customFontInputOpen: false,
      customFontDraftOverride: null,
    });
    restoreSavedSelection(true);
  };

  const handleFontSizeSelect = (label: string, sizeValue: string) => {
    const parsedPx = parseInt(sizeValue, 10);
    const savedRange = getSavedNonCollapsedRange();
    if (savedRange) {
      const sel = restoreSavedSelection(true);
      if (sel && sel.rangeCount > 0 && rangeHasSelectableText(sel.getRangeAt(0))) {
        updateSelectionState({ inlineFontSizeLabel: label });
        try {
          document.execCommand("styleWithCSS", false, "true");
        } catch {}
        document.execCommand("fontSize", false, "7");
        editorRef.current
          ?.querySelectorAll('font[size="7"], span[style*="xxx-large"]')
          .forEach((el) => {
            el.removeAttribute("size");
            (el as HTMLElement).style.fontSize = sizeValue;
          });
        emitChange();
        return;
      }
    }
    if (Number.isFinite(parsedPx)) {
      updateSelectionState({ inlineFontSizeLabel: null });
      commitFontSizePx(parsedPx);
    }
  };

  const stepBaseFontSize = (delta: number) => {
    commitFontSizePx(Math.max(12, Math.min(34, safeFontSizePx + delta)));
  };

  const handleColorChange = (
    command: "foreColor" | "hiliteColor",
    color: string,
  ) => {
    restoreSavedSelection(true);
    try {
      document.execCommand("styleWithCSS", false, "true");
    } catch {}
    document.execCommand(command, false, color);
    saveCurrentSelection();
    if (editorRef.current) {
      onChange(editorRef.current.innerHTML);
    }
    updateActiveStates();
  };

  const handleClearFormatting = () => {
    const savedRange = getSavedNonCollapsedRange();
    if (savedRange) {
      const sel = restoreSavedSelection(true);
      if (sel && sel.rangeCount > 0 && rangeHasSelectableText(sel.getRangeAt(0))) {
        document.execCommand("removeFormat", false);
        document.execCommand("formatBlock", false, "p");
        emitChange();
        return;
      }
    }
    if (editorRef.current) {
      const plainText = editorRef.current.innerText;
      savedRangeRef.current = null;
      editorRef.current.innerHTML = plainText
        .split("\n")
        .map((line) => `<p>${line ? escapeHtml(line) : "<br>"}</p>`)
        .join("");
      commitFontSizePx(20);
      setRawSelectionState(createEmptySelectionState(editorSyncKey));
      onChange(editorRef.current.innerHTML);
    }
  };

  const handleTransformCase = (mode: "upper" | "lower" | "title") => {
    const savedRange = getSavedNonCollapsedRange();
    if (!savedRange) return;
    const sel = restoreSavedSelection(true);
    if (!sel || sel.isCollapsed) return;
    const text = sel.toString();
    let transformed = text;
    if (mode === "upper") transformed = text.toUpperCase();
    else if (mode === "lower") transformed = text.toLowerCase();
    else {
      transformed = text.replace(
        /\w\S*/g,
        (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(),
      );
    }
    document.execCommand("insertText", false, transformed);
    emitChange();
  };

  const handleInsertChecklist = () => {
    const sel = restoreSavedSelection(true);

    if (sel && sel.rangeCount > 0) {
      const anchorEl =
        sel.anchorNode?.nodeType === Node.ELEMENT_NODE
          ? (sel.anchorNode as HTMLElement)
          : sel.anchorNode?.parentElement;

      const existingBlock = anchorEl?.closest(
        '[data-checklist="true"]',
      ) as HTMLElement | null;

      if (existingBlock) {
        const toggleEl = existingBlock.querySelector<HTMLElement>(
          '[data-check-toggle="true"]',
        );
        const textEl = existingBlock.querySelector<HTMLElement>(
          '[data-check-text="true"]',
        );
        if (toggleEl && textEl) {
          const attrChecked = toggleEl.getAttribute("data-checked");
          const currentlyChecked =
            attrChecked !== null
              ? attrChecked === "true"
              : (toggleEl.textContent || "").includes("\u2611");
          const nextChecked = !currentlyChecked;
          applyCustomCheckboxStyle(toggleEl, nextChecked);

          const hasText =
            (textEl.textContent || "").replace(/[\u200B\s\u00A0]/g, "").length >
            0;

          if (nextChecked && hasText) {
            textEl.style.textDecoration = "line-through";
            textEl.style.opacity = "0.65";
          } else {
            textEl.style.textDecoration = "none";
            textEl.style.opacity = "1";
          }
          emitChange();
          return;
        }
      }

      const selectedText = !sel.isCollapsed ? sel.toString().trim() : "";
      if (selectedText.length > 0) {
        document.execCommand(
          "insertHTML",
          false,
          buildChecklistBlockHtml(selectedText, false),
        );
        emitChange();
        return;
      }
    }

    document.execCommand(
      "insertHTML",
      false,
      buildChecklistBlockHtml("", false),
    );
    emitChange();
  };

  const handleInsertCallout = () => {
    restoreSavedSelection(true);
    document.execCommand(
      "insertHTML",
      false,
      `<blockquote style="padding: 12px 16px; border-left: 4px solid #d990a8; background: rgba(217, 144, 168, 0.1); border-radius: 10px; margin: 12px 0;"><span style="display: inline-block; font-size: 10px; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #a55f78; margin-right: 8px;">Sanctuary Reflection</span> </blockquote><p><br></p>`,
    );
    emitChange();
  };

  const handleInsertTwoColumns = () => {
    restoreSavedSelection(true);
    document.execCommand(
      "insertHTML",
      false,
      `<div data-columns="true" style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin: 12px 0;"><div style="padding: 12px; border: 1px solid var(--line); border-radius: 10px;"><strong>Column 1 (What I Feel)</strong><p>Write here...</p></div><div style="padding: 12px; border: 1px solid var(--line); border-radius: 10px;"><strong>Column 2 (What I Need)</strong><p>Write here...</p></div></div><p><br></p>`,
    );
    emitChange();
  };

  const handleInsertCodeBlock = () => {
    restoreSavedSelection(true);
    document.execCommand(
      "insertHTML",
      false,
      `<pre style="padding: 12px 14px; border: 1px solid var(--line); border-radius: 10px; font-family: 'JetBrains Mono', monospace; font-size: 13px; margin: 10px 0;">Note / Verse block...</pre><p><br></p>`,
    );
    emitChange();
  };

  const handleInsertTimestamp = () => {
    restoreSavedSelection(true);
    const timeStr = format(new Date(), "h:mm a");
    document.execCommand(
      "insertHTML",
      false,
      `<span style="font-size: 12px; font-weight: 700; color: #d990a8;">[${timeStr}]</span>&nbsp;`,
    );
    emitChange();
  };

  const handleReplaceAll = () => {
    if (!findText.trim() || !editorRef.current) return;
    const escaped = findText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "gi");

    const walker = document.createTreeWalker(
      editorRef.current,
      NodeFilter.SHOW_TEXT,
    );
    const textNodes: Text[] = [];
    let current = walker.nextNode();
    while (current) {
      textNodes.push(current as Text);
      current = walker.nextNode();
    }

    textNodes.forEach((node) => {
      if (!node.nodeValue) return;
      const updated = node.nodeValue.replace(regex, () => replaceText);
      if (updated !== node.nodeValue) {
        node.nodeValue = updated;
      }
    });

    emitChange();
  };

  const handleInsertLink = (e: React.MouseEvent | React.FormEvent) => {
    e.preventDefault();
    const safeUrl = sanitizeHttpUrl(linkUrl);
    if (!safeUrl) {
      setLinkError("Enter a valid http:// or https:// web address.");
      return;
    }

    const sel = restoreSavedSelection(true);
    const selectedText =
      sel && !sel.isCollapsed && sel.toString().trim()
        ? sel.toString()
        : safeUrl;

    const escapedHref = escapeHtml(safeUrl);
    const escapedLabel = escapeHtml(selectedText);
    const linkHTML = `<a href="${escapedHref}" target="_blank" rel="noopener noreferrer" title="Opens: ${escapedHref}" style="color: #d990a8; text-decoration: underline; font-weight: 600; cursor: pointer;">${escapedLabel}</a>`;
    document.execCommand("insertHTML", false, linkHTML);
    emitChange();
    setLinkUrl("");
    setLinkError("");
    setShowLinkInput(false);
  };

  const toggleVoiceDictation = () => {
    if (typeof window === "undefined") return;
    const w = window as Window & {
      SpeechRecognition?: BrowserSpeechRecognitionCtor;
      webkitSpeechRecognition?: BrowserSpeechRecognitionCtor;
    };
    const SpeechRecognitionCtor =
      w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) {
      alert("Voice dictation is supported in Chrome, Edge, and Safari.");
      return;
    }
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }
    const recognition = new SpeechRecognitionCtor();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = "en-US";
    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => setIsListening(false);
    recognition.onresult = (event) => {
      const lastResult = event.results[event.results.length - 1];
      if (lastResult?.isFinal) {
        const transcript = lastResult[0].transcript.trim();
        if (transcript) {
          restoreSavedSelection(true);
          document.execCommand("insertText", false, transcript + " ");
          emitChange();
        }
      }
    };
    recognitionRef.current = recognition;
    recognition.start();
  };

  const toggleReadAloud = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    const plain = stripHtmlToText(value);
    if (!plain) return;
    const utterance = new SpeechSynthesisUtterance(plain);
    utterance.rate = 0.95;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {}
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleEditorPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const htmlData = e.clipboardData.getData("text/html");
    const plainData = e.clipboardData.getData("text/plain");
    if (!htmlData) return;
    e.preventDefault();
    try {
      const doc = new DOMParser().parseFromString(htmlData, "text/html");
      doc.body
        .querySelectorAll("script, style, meta, link, iframe")
        .forEach((n) => n.remove());
      doc.body.querySelectorAll<HTMLElement>("*").forEach((el) => {
        el.style.removeProperty("background");
        el.style.removeProperty("background-color");
        if (!el.getAttribute("style")?.trim()) {
          el.removeAttribute("style");
        }
      });
      document.execCommand("insertHTML", false, doc.body.innerHTML);
    } catch {
      document.execCommand("insertText", false, plainData);
    }
    emitChange();
  };
  const handleEditorClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const sel = typeof window !== "undefined" ? window.getSelection() : null;
    if (sel && !sel.isCollapsed && sel.toString().length > 0) {
      return;
    }

    const target = e.target as HTMLElement;
    const anchor = target.closest("a");
    if (anchor && anchor.href) {
      e.preventDefault();
      window.open(anchor.href, "_blank", "noopener,noreferrer");
      return;
    }

    const checkToggle = target.closest(
      '[data-check-toggle="true"]',
    ) as HTMLElement | null;
    if (checkToggle) {
      e.preventDefault();
      const parentBlock = checkToggle.closest(
        '[data-checklist="true"]',
      ) as HTMLElement | null;
      const textSpan = parentBlock?.querySelector<HTMLElement>(
        '[data-check-text="true"]',
      );

      const attrChecked = checkToggle.getAttribute("data-checked");
      const isCurrentlyChecked =
        attrChecked !== null
          ? attrChecked === "true"
          : (checkToggle.textContent || "").includes("\u2611");
      const nextChecked = !isCurrentlyChecked;
      applyCustomCheckboxStyle(checkToggle, nextChecked);

      if (textSpan) {
        const actualText = (textSpan.textContent || "").replace(
          /[\u200B\s\u00A0]/g,
          "",
        );
        if (nextChecked && actualText.length > 0) {
          textSpan.style.textDecoration = "line-through";
          textSpan.style.opacity = "0.65";
        } else {
          textSpan.style.textDecoration = "none";
          textSpan.style.opacity = "1";
        }
      }
      emitChange();
      return;
    }

    if (target !== editorRef.current) {
      const trimmed = (target.textContent || "").trimStart();
      if (trimmed.startsWith("\u2610") || trimmed.startsWith("\u2611")) {
        const rect = target.getBoundingClientRect();
        if (e.clientX - rect.left <= 36) {
          const isChecked = trimmed.startsWith("\u2611");
          const nextChecked = !isChecked;
          const textAfterBox = trimmed.slice(1).trimStart();
          target.outerHTML = buildChecklistBlockHtml(textAfterBox, nextChecked);
          emitChange();
        }
      }
    }
  };

  const wordCount = useMemo(() => getWordCount(value), [value]);
  const charCount = useMemo(() => stripHtmlToText(value).length, [value]);
  const sentenceCount = useMemo(() => getSentenceCount(value), [value]);
  const paragraphCount = useMemo(() => getParagraphCount(value), [value]);
  const readMins = useMemo(() => getReadingTimeMinutes(wordCount), [wordCount]);
  const goalProgress = Math.min(100, Math.round((wordCount / wordGoal) * 100));

 const paperCanvasStyle = useMemo<React.CSSProperties>(() => {
   const verticalPad =
     marginWidth === "narrow" ? 28 : marginWidth === "wide" ? 20 : 24;

   // Exact baseline Y position inside each ruledRowPx row so text sits ON the line

   const baselineRatio = resolveFontBaselineRatio(fontFamilyId);
   const baselineOffsetPx = Math.min(
     ruledRowPx - 2,
     Math.max(
       14,
       Math.round(
         (ruledRowPx - editorBaseFontPx) / 2 +
           editorBaseFontPx * baselineRatio +
           2,
       ),
     ),
   );
   const dotPosY = baselineOffsetPx - Math.round(ruledRowPx / 2);

   const h2SizePx = Math.min(
     Math.round(ruledRowPx * 0.68),
     editorBaseFontPx + 4,
   );
   const h3SizePx = Math.min(
     Math.round(ruledRowPx * 0.6),
     editorBaseFontPx + 2,
   );

   const base = {
     fontFamily: activeFontCss,
     fontSize: `${editorBaseFontPx}px`,
     lineHeight: isAlignedPaper ? `${ruledRowPx}px` : lineSpacing,
     paddingTop: `${isAlignedPaper ? ruledRowPx : verticalPad}px`,
     paddingBottom: `${isAlignedPaper ? ruledRowPx : verticalPad}px`,
     backgroundAttachment: "local",
     "--ruled-row": `${ruledRowPx}px`,
     "--ruled-h2-size": `${h2SizePx}px`,
     "--ruled-h3-size": `${h3SizePx}px`,
   } as React.CSSProperties;

   if (paperStyle === "ruled") {
     return {
       ...base,
       backgroundImage:
         "linear-gradient(to bottom, rgba(165, 95, 120, 0.28) 1px, transparent 1px)",
       backgroundSize: `100% ${ruledRowPx}px`,
       backgroundPosition: `0px ${baselineOffsetPx}px`,
       backgroundOrigin: "padding-box",
     };
   }

   if (paperStyle === "cornell") {
     return {
       ...base,
       paddingLeft: "72px",
       backgroundImage:
         "linear-gradient(to right, transparent 54px, rgba(217, 144, 168, 0.58) 54px, rgba(217, 144, 168, 0.58) 56px, transparent 56px), linear-gradient(to bottom, rgba(165, 95, 120, 0.28) 1px, transparent 1px)",
       backgroundSize: `100% 100%, 100% ${ruledRowPx}px`,
       backgroundPosition: `0px 0px, 0px ${baselineOffsetPx}px`,
       backgroundOrigin: "padding-box, padding-box",
     };
   }

   if (paperStyle === "dots") {
     return {
       ...base,
       backgroundImage:
         "radial-gradient(circle, rgba(165, 95, 120, 0.42) 1.45px, transparent 1.45px)",
       backgroundSize: `${ruledRowPx}px ${ruledRowPx}px`,
       backgroundPosition: `0px ${dotPosY}px`,
       backgroundOrigin: "padding-box",
     };
   }

   if (paperStyle === "grid") {
     return {
       ...base,
       backgroundImage:
         "linear-gradient(to right, rgba(165, 95, 120, 0.15) 1px, transparent 1px), linear-gradient(to bottom, rgba(165, 95, 120, 0.25) 1px, transparent 1px)",
       backgroundSize: `${ruledRowPx}px ${ruledRowPx}px, ${ruledRowPx}px ${ruledRowPx}px`,
       backgroundPosition: `0px 0px, 0px ${baselineOffsetPx}px`,
       backgroundOrigin: "padding-box, padding-box",
     };
   }

   if (paperStyle === "linen") {
     return {
       ...base,
       backgroundImage:
         "linear-gradient(to bottom, rgba(165, 95, 120, 0.22) 1px, transparent 1px), repeating-linear-gradient(45deg, transparent, transparent 10px, rgba(165, 95, 120, 0.07) 10px, rgba(165, 95, 120, 0.07) 11px), repeating-linear-gradient(-45deg, transparent, transparent 10px, rgba(165, 95, 120, 0.07) 10px, rgba(165, 95, 120, 0.07) 11px)",
       backgroundSize: `100% ${ruledRowPx}px, auto, auto`,
       backgroundPosition: `0px ${baselineOffsetPx}px, 0px 0px, 0px 0px`,
       backgroundOrigin: "padding-box, padding-box, padding-box",
     };
   }

   return base;
 }, [
   paperStyle,
   isAlignedPaper,
   activeFontCss,
   editorBaseFontPx,
   ruledRowPx,
   lineSpacing,
   marginWidth,
   fontFamilyId,
 ]);

  // Horizontal padding only (vertical padding is locked to ruledRowPx in paperCanvasStyle)

  const horizontalPaddingClass =
    marginWidth === "narrow"
      ? "px-8 sm:px-20"
      : marginWidth === "wide"
        ? "px-4 sm:px-5"
        : "px-5 sm:px-10";

  return (
    <div
      ref={editorContainerRef}
      className="border border-line rounded-2xl bg-white shadow-soft focus-within:border-[#d990a8] transition-all flex flex-col"
    >
      <div
        ref={sentinelRef}
        className="h-px w-full -mt-px pointer-events-none"
        aria-hidden="true"
      />
      {/* STICKY FORMATTING & MENU DOCK */}
      <div
        style={{ top: `${effectiveStickyTop}px` }}
        onMouseDown={(e) => {
          const tag = (e.target as HTMLElement).tagName;
          if (
            tag !== "INPUT" &&
            tag !== "SELECT" &&
            tag !== "OPTION" &&
            tag !== "TEXTAREA"
          ) {
            e.preventDefault();
          }
        }}
        className={`sticky z-20 select-none transition-all duration-200 ${
          isToolbarPinned
            ? "bg-[#fcf9fa]/95 backdrop-blur-md shadow-[0_10px_28px_-12px_rgba(165,95,120,0.3)] border-b border-[#d990a8]/45 rounded-b-xl"
            : "bg-[#fcf9fa] rounded-t-2xl"
        }`}
      >
      
      {/* PRIMARY FORMATTING TOOLBAR */}

      <div
        className={`flex flex-wrap items-center justify-between gap-1.5 px-3 py-2 text-ink ${
          showStyleBar || showFindReplace || showLinkInput || !isToolbarPinned
            ? "border-b border-line"
            : ""
        }`}
      >
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => executeCommand("undo")}
            title="Undo (Ctrl+Z)"
            className="p-1.5 rounded-lg hover:bg-white text-muted hover:text-ink transition-colors cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => executeCommand("redo")}
            title="Redo (Ctrl+Y)"
            className="p-1.5 rounded-lg hover:bg-white text-muted hover:text-ink transition-colors cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <span className="w-px h-4 bg-line mx-0.5" />

          <button
            type="button"
            onClick={() => executeCommand("bold")}
            title="Bold (Ctrl+B)"
            className={`p-1.5 rounded-lg font-bold text-xs cursor-pointer transition-colors ${
              activeFormats.bold
                ? "bg-[#fff0f3] text-[#a55f78] border border-[#f4c2c2]"
                : "hover:bg-white text-ink"
            }`}
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => executeCommand("italic")}
            title="Italic (Ctrl+I)"
            className={`p-1.5 rounded-lg font-bold text-xs cursor-pointer transition-colors ${
              activeFormats.italic
                ? "bg-[#fff0f3] text-[#a55f78] border border-[#f4c2c2]"
                : "hover:bg-white text-ink"
            }`}
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => executeCommand("underline")}
            title="Underline (Ctrl+U)"
            className={`p-1.5 rounded-lg font-bold text-xs cursor-pointer transition-colors ${
              activeFormats.underline
                ? "bg-[#fff0f3] text-[#a55f78] border border-[#f4c2c2]"
                : "hover:bg-white text-ink"
            }`}
          >
            <Underline className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => executeCommand("strikeThrough")}
            title="Strikethrough"
            className={`p-1.5 rounded-lg font-bold text-xs cursor-pointer transition-colors ${
              activeFormats.strikeThrough
                ? "bg-[#fff0f3] text-[#a55f78] border border-[#f4c2c2]"
                : "hover:bg-white text-ink"
            }`}
          >
            <Strikethrough className="w-3.5 h-3.5" />
          </button>

          <span className="w-px h-4 bg-line mx-0.5" />

          <button
            type="button"
            onClick={() => executeCommand("formatBlock", "H2")}
            title="Chapter Heading (H2)"
            className="p-1.5 rounded-lg hover:bg-white text-ink font-bold text-xs cursor-pointer"
          >
            <Heading1 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => executeCommand("formatBlock", "H3")}
            title="Subheading (H3)"
            className="p-1.5 rounded-lg hover:bg-white text-ink font-bold text-xs cursor-pointer"
          >
            <Heading2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleInsertCallout}
            title="Insert Highlighted Reflection Callout"
            className="p-1.5 rounded-lg hover:bg-white text-[#a55f78] font-bold text-xs cursor-pointer"
          >
            <Quote className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleInsertTwoColumns}
            title="Insert 2-Column Split Reflection Block"
            className="p-1.5 rounded-lg hover:bg-white text-ink font-bold text-xs cursor-pointer"
          >
            <Columns className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleInsertCodeBlock}
            title="Insert Monospace / Verse Block"
            className="p-1.5 rounded-lg hover:bg-white text-ink font-bold text-xs cursor-pointer"
          >
            <Code className="w-3.5 h-3.5" />
          </button>

          <span className="w-px h-4 bg-line mx-0.5" />

          <div className="flex items-center gap-1 bg-white border border-line rounded-lg px-2 py-1 text-xs font-semibold text-ink">
            <Type className="w-3 h-3 text-[#a55f78] shrink-0" />
            <select
              aria-label="Font Size Selector"
              value={selectedFontSizeLabel}
              onMouseDown={saveCurrentSelection}
              onChange={(e) => {
                const found = FONT_SIZES.find(
                  (f) => f.label === e.target.value,
                );
                if (found) handleFontSizeSelect(found.label, found.size);
              }}
              className="bg-transparent border-0 outline-none text-[11.5px] cursor-pointer font-bold text-ink pr-1"
            >
              {FONT_SIZES.map((f) => (
                <option
                  key={f.size}
                  value={f.label}
                  className="bg-white text-ink"
                >
                  {f.label}
                </option>
              ))}
            </select>
          </div>

          <div
            className="flex items-center gap-1 px-1.5 py-1 rounded-lg bg-white border border-line"
            title="Text Color Wheel"
          >
            <span className="text-[10px] font-extrabold text-muted">A</span>
            <input
              type="color"
              aria-label="Text Color"
              onMouseDown={saveCurrentSelection}
              onInput={(e) =>
                handleColorChange(
                  "foreColor",
                  (e.target as HTMLInputElement).value,
                )
              }
              onChange={(e) => handleColorChange("foreColor", e.target.value)}
              defaultValue="#d990a8"
              className="w-4 h-4 rounded cursor-pointer border-0 bg-transparent p-0"
            />
          </div>

          <div
            className="flex items-center gap-1 px-1.5 py-1 rounded-lg bg-white border border-line"
            title="Highlight Color Wheel"
          >
            <Highlighter className="w-3 h-3 text-[#a55f78]" />
            <input
              type="color"
              aria-label="Highlight Color"
              onMouseDown={saveCurrentSelection}
              onInput={(e) =>
                handleColorChange(
                  "hiliteColor",
                  (e.target as HTMLInputElement).value,
                )
              }
              onChange={(e) => handleColorChange("hiliteColor", e.target.value)}
              defaultValue="#fff0f3"
              className="w-4 h-4 rounded cursor-pointer border-0 bg-transparent p-0"
            />
          </div>

          <button
            type="button"
            onMouseDown={saveCurrentSelection}
            onClick={() => handleTransformCase("title")}
            title="Transform Selected Text to Title Case"
            className="px-1.5 py-1 rounded-lg hover:bg-white text-[10.5px] font-extrabold text-muted hover:text-ink cursor-pointer"
          >
            Aa
          </button>
          <button
            type="button"
            onMouseDown={saveCurrentSelection}
            onClick={handleClearFormatting}
            title="Clear formatting (selection or whole entry)"
            className="p-1.5 rounded-lg hover:bg-white text-muted hover:text-ink font-bold text-xs cursor-pointer"
          >
            <RemoveFormatting className="w-3.5 h-3.5" />
          </button>

          <span className="w-px h-4 bg-line mx-0.5" />

          <button
            type="button"
            onClick={() => executeCommand("justifyLeft")}
            title="Align Left"
            className="p-1.5 rounded-lg hover:bg-white text-muted hover:text-ink cursor-pointer"
          >
            <AlignLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => executeCommand("justifyCenter")}
            title="Align Center"
            className="p-1.5 rounded-lg hover:bg-white text-muted hover:text-ink cursor-pointer"
          >
            <AlignCenter className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => executeCommand("justifyRight")}
            title="Align Right"
            className="p-1.5 rounded-lg hover:bg-white text-muted hover:text-ink cursor-pointer"
          >
            <AlignRight className="w-3.5 h-3.5" />
          </button>

          <span className="w-px h-4 bg-line mx-0.5" />

          <button
            type="button"
            onClick={() => executeCommand("insertUnorderedList")}
            title="Bullet List"
            className="p-1.5 rounded-lg hover:bg-white text-ink cursor-pointer"
          >
            <List className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => executeCommand("insertOrderedList")}
            title="Numbered List"
            className="p-1.5 rounded-lg hover:bg-white text-ink cursor-pointer"
          >
            <ListOrdered className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={saveCurrentSelection}
            onClick={handleInsertChecklist}
            title="Interactive Checklist Item"
            className="p-1.5 rounded-lg hover:bg-white text-[#a55f78] cursor-pointer"
          >
            <CheckSquare className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => executeCommand("insertHorizontalRule")}
            title="Insert Section Divider"
            className="p-1.5 rounded-lg hover:bg-white text-muted hover:text-ink cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleInsertTimestamp}
            title="Stamp Current Time"
            className="p-1.5 rounded-lg hover:bg-white text-muted hover:text-[#a55f78] cursor-pointer"
          >
            <Clock className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (!showLinkInput) saveCurrentSelection();
              setLinkError("");
              setShowLinkInput((prev) => !prev);
            }}
            title="Insert Hyperlink"
            className="p-1.5 rounded-lg hover:bg-white text-ink cursor-pointer"
          >
            <LinkIcon className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowFindReplace((p) => !p)}
            title="Find & Replace in Entry"
            className={`p-1.5 rounded-lg cursor-pointer ${
              showFindReplace
                ? "bg-[#fff0f3] text-[#a55f78]"
                : "hover:bg-white text-muted hover:text-ink"
            }`}
          >
            <Replace className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right Studio Controls: Read Aloud, Voice Dictation & Zen Mode */}

        <div className="flex items-center gap-1.5 ml-auto">
          <button
            type="button"
            onClick={() => setShowStyleBar((p) => !p)}
            title="Toggle Paper, Font, Size, Spacing & Margins"
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
              showStyleBar
                ? "bg-[#fff0f3] text-[#a55f78] border-[#f4c2c2]"
                : "bg-white text-muted border-line hover:text-ink hover:border-[#d990a8]"
            }`}
          >
            <SlidersHorizontal className="w-3 h-3 text-[#a55f78]" />
            <span className="hidden sm:inline">Paper &amp; Font</span>
            {showStyleBar ? (
              <ChevronUp className="w-3 h-3" />
            ) : (
              <ChevronDown className="w-3 h-3" />
            )}
          </button>
          <button
            type="button"
            onClick={toggleReadAloud}
            title="Listen to entry read aloud"
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
              isSpeaking
                ? "bg-[#a55f78] text-white border-[#a55f78]"
                : "bg-white text-muted border-line hover:text-ink"
            }`}
          >
            {isSpeaking ? (
              <>
                <VolumeX className="w-3 h-3" />
                <span>Stop Audio</span>
              </>
            ) : (
              <>
                <Volume2 className="w-3 h-3 text-[#a55f78]" />
                <span className="hidden sm:inline">Read Aloud</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={toggleVoiceDictation}
            title="Voice-to-Text Dictation"
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
              isListening
                ? "bg-rose-500 text-white border-rose-500 animate-pulse"
                : "bg-white text-muted border-line hover:text-[#a55f78] hover:border-[#d990a8]"
            }`}
          >
            {isListening ? (
              <>
                <MicOff className="w-3 h-3" />
                <span>Listening...</span>
              </>
            ) : (
              <>
                <Mic className="w-3 h-3 text-[#a55f78]" />
                <span className="hidden sm:inline">Dictate</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleZenMode}
            title={
              isZenMode
                ? "Exit Zen Sanctuary Mode"
                : "Enter Fullscreen Zen Mode"
            }
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
              isZenMode
                ? "bg-[#fff0f3] text-[#a55f78] border-[#f4c2c2]"
                : "bg-white text-muted border-line hover:text-ink"
            }`}
          >
            {isZenMode ? (
              <>
                <Minimize2 className="w-3 h-3" />
                <span>Exit Zen</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3 h-3" />
                <span className="hidden sm:inline">Zen Mode</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* SECONDARY AMBIENCE BAR: PAPER CANVASES, FONT, PAGE TEXT SIZE, SPACING & MARGINS */}

      {showStyleBar && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-white border-b border-line/60 text-[11px]">
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted mr-1">
            Paper:
          </span>
          {PAPER_CANVASES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onPaperStyleChange(p.id)}
              className={`px-2 py-0.5 rounded-md font-bold transition-all cursor-pointer border ${
                paperStyle === p.id
                  ? "bg-[#fff0f3] text-[#a55f78] border-[#f4c2c2]"
                  : "bg-transparent text-muted border-transparent hover:text-ink"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className={`flex items-center gap-1 bg-[#fcf9fa] border rounded-lg px-2 py-0.5 transition-colors ${
              hasTextSelection ? "border-[#d990a8]" : "border-line"
            }`}
            title={
              hasTextSelection
                ? "Applies font only to the selected text"
                : "Applies font to the whole journal entry"
            }
          >
            <span className="text-[10px] font-bold text-muted">Font:</span>
            {hasTextSelection && (
              <span className="text-[9px] font-extrabold uppercase tracking-wide px-1 py-0 rounded bg-[#fff0f3] text-[#a55f78] border border-[#f4c2c2]">
                Selection
              </span>
            )}
            <select
              aria-label="Font Family"
              value={selectedFontFamilyValue}
              onMouseDown={saveCurrentSelection}
              onChange={(e) => {
                const nextVal = e.target.value;
                if (nextVal === "__mixed__") return;
                handleFontFamilySelect(nextVal as FontFamilyId);
              }}
              className="bg-transparent border-0 outline-none text-[11px] font-bold text-ink cursor-pointer"
            >
              {isMixedInlineFont && (
                <option value="__mixed__" className="bg-white text-ink">
                  Mixed fonts...
                </option>
              )}
              {FONT_FAMILIES.map((f) => (
                <option key={f.id} value={f.id} className="bg-white text-ink">
                  {f.id === "custom" && activeCustomFontLabel
                    ? `Custom (${activeCustomFontLabel})`
                    : f.label}
                </option>
              ))}
            </select>
          </div>

          {showCustomFontInput && (
            <div className="flex items-center gap-1 bg-[#fcf9fa] border border-[#d990a8] rounded-lg px-2 py-0.5">
              <input
                ref={customFontInputRef}
                type="text"
                value={customFontDraft}
                onChange={(e) =>
                  updateSelectionState({
                    customFontDraftOverride: e.target.value,
                  })
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleCommitCustomFont();
                  } else if (e.key === "Escape") {
                    e.preventDefault();
                    handleCancelCustomFont();
                  }
                }}
                placeholder={
                  hasTextSelection
                    ? "Font for selection (e.g. Playfair Display)"
                    : "Google Font (e.g. Playfair Display)"
                }
                className="bg-transparent outline-none text-[11px] font-bold text-ink w-44 select-text"
              />
              <button
                type="button"
                onClick={handleCommitCustomFont}
                className="px-1.5 py-0.5 rounded bg-[#a55f78] text-white text-[10px] font-bold cursor-pointer"
              >
                Apply
              </button>
              {customFontInputOpen && (
                <button
                  type="button"
                  onClick={handleCancelCustomFont}
                  aria-label="Cancel custom font"
                  title="Cancel"
                  className="p-0.5 rounded text-muted hover:text-ink cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          )}


          <div className="flex items-center gap-1 bg-[#fcf9fa] border border-line rounded-lg px-1.5 py-0.5">
            <span className="text-[10px] font-bold text-muted px-0.5">
              Size:
            </span>
            <button
              type="button"
              onClick={() => stepBaseFontSize(-2)}
              title="Decrease page font size"
              className="px-1.5 py-0.5 rounded text-[10.5px] font-extrabold text-muted hover:text-ink hover:bg-white cursor-pointer"
            >
              A-
            </button>
            <span className="text-[10.5px] font-bold text-ink tabular-nums min-w-7 text-center">
              {safeFontSizePx}px
            </span>
            <button
              type="button"
              onClick={() => stepBaseFontSize(2)}
              title="Increase page font size"
              className="px-1.5 py-0.5 rounded text-[10.5px] font-extrabold text-muted hover:text-ink hover:bg-white cursor-pointer"
            >
              A+
            </button>
          </div>

          <div className="flex items-center gap-1 bg-[#fcf9fa] border border-line rounded-lg px-2 py-0.5">
            <span className="text-[10px] font-bold text-muted">Spacing:</span>
            {(["1.55", "1.8", "2.1"] as const).map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => onLineSpacingChange(sp)}
                className={`px-1.5 py-0.5 rounded-md text-[10.5px] font-bold cursor-pointer transition-all border ${
                  lineSpacing === sp
                    ? "bg-[#fff0f3] text-[#a55f78] border-[#f4c2c2]"
                    : "text-muted border-transparent hover:text-ink"
                }`}
              >
                {sp}x
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-[#fcf9fa] border border-line rounded-lg px-2 py-0.5">
            <span className="text-[10px] font-bold text-muted">Margins:</span>
            {(
              [
                { id: "narrow", label: "Book" },
                { id: "standard", label: "Std" },
                { id: "wide", label: "Wide" },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onMarginWidthChange(m.id)}
                className={`px-1.5 py-0.5 rounded-md text-[10.5px] font-bold cursor-pointer transition-all border ${
                  marginWidth === m.id
                    ? "bg-[#fff0f3] text-[#a55f78] border-[#f4c2c2]"
                    : "text-muted border-transparent hover:text-ink"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>
      )}

      {/* FIND & REPLACE BAR */}

      {showFindReplace && (
        <div className="flex flex-wrap items-center gap-2 p-2.5 bg-[#fcf9fa] border-b border-line text-xs">
          <input
            type="text"
            value={findText}
            onChange={(e) => setFindText(e.target.value)}
            placeholder="Find word or phrase..."
            className="px-3 py-1.5 bg-white border border-line rounded-lg text-xs text-ink outline-none focus:border-[#d990a8] select-text"
          />
          <input
            type="text"
            value={replaceText}
            onChange={(e) => setReplaceText(e.target.value)}
            placeholder="Replace with..."
            className="px-3 py-1.5 bg-white border border-line rounded-lg text-xs text-ink outline-none focus:border-[#d990a8] select-text"
          />
          <button
            type="button"
            onClick={handleReplaceAll}
            className="px-3 py-1.5 bg-[#d990a8] text-white rounded-lg font-bold text-xs cursor-pointer"
          >
            Replace All
          </button>
          <button
            type="button"
            onClick={() => setShowFindReplace(false)}
            className="px-2.5 py-1.5 bg-white border border-line text-muted rounded-lg font-bold text-xs cursor-pointer"
          >
            Close
          </button>
        </div>
      )}

      {/* LINK INSERTION POPOVER */}

      {showLinkInput && (
        <div className="flex flex-wrap items-center gap-2 p-2.5 bg-[#fcf9fa] border-b border-line text-xs">
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => {
              setLinkUrl(e.target.value);
              if (linkError) setLinkError("");
            }}
            placeholder="Paste URL (https://...)"
            className="flex-1 min-w-50 px-3 py-1.5 bg-white border border-line rounded-lg text-xs text-ink outline-none focus:border-[#d990a8] select-text"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleInsertLink(e);
              }
            }}
          />
          <button
            type="button"
            onClick={handleInsertLink}
            className="px-3 py-1.5 bg-[#d990a8] text-white rounded-lg font-bold text-xs cursor-pointer"
          >
            Insert Link
          </button>
          <button
            type="button"
            onClick={() => {
              setShowLinkInput(false);
              setLinkError("");
            }}
            className="px-2.5 py-1.5 bg-slate-100 text-muted rounded-lg font-bold text-xs cursor-pointer"
          >
            Cancel
          </button>
          {linkError && (
            <span className="w-full text-[11px] font-semibold text-rose-500">
              {linkError}
            </span>
          )}
        </div>
      )}
      </div>


      {/* WRITING CANVAS */}

      <div
        ref={editorRef}
        contentEditable
        spellCheck={false}
        onClick={handleEditorClick}
        onPaste={handleEditorPaste}
        onMouseUp={syncSelectionFromDocument}
        onKeyUp={syncSelectionFromDocument}
        onInput={(e) => {
          syncChecklistBlockStyles(e.currentTarget);
          syncRuledSpanSnapping(e.currentTarget, ruledRowPx);
          onChange(e.currentTarget.innerHTML);
          syncSelectionFromDocument();
        }}
        aria-label={placeholder}
        data-placeholder={placeholder}
        style={paperCanvasStyle}
        className={`w-full ${isAlignedPaper ? "moonday-ruled-canvas" : ""} ${
          isZenMode ? "min-h-[65vh]" : "min-h-85"
        } ${horizontalPaddingClass} text-ink outline-none overflow-y-auto resize-y empty:before:content-[attr(data-placeholder)] empty:before:text-muted/55 [&_b]:font-bold [&_strong]:font-bold [&_i]:italic [&_em]:italic [&_u]:underline [&_s]:line-through [&_strike]:line-through [&_h2]:text-[22px] [&_h2]:font-extrabold [&_h2]:mt-3 [&_h2]:mb-1.5 [&_h3]:text-[18px] [&_h3]:font-bold [&_h3]:mt-2.5 [&_h3]:mb-1 [&_blockquote]:border-l-4 [&_blockquote]:border-[#d990a8] [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:my-2.5 [&_hr]:my-4 [&_hr]:border-line [&_a]:text-[#d990a8] [&_a]:underline [&_a]:cursor-pointer [&_ul]:list-disc [&_ul]:ml-6 [&_ol]:list-decimal [&_ol]:ml-6`}
      />

      {/* TELEMETRY FOOTER & CUSTOMIZABLE WORD GOAL BAR */}

      <div className="bg-[#fcf9fa] border-t border-line rounded-b-2xl px-4 py-2 flex flex-wrap justify-between items-center gap-3 text-[11px] font-semibold text-muted tabular-nums select-none">
        <div className="flex flex-wrap items-center gap-2.5">
          <span>Daily Word Target:</span>
          <select
            aria-label="Word Goal Target"
            value={wordGoal}
            onChange={(e) => onWordGoalChange(Number(e.target.value))}
            className="bg-white border border-line rounded px-1.5 py-0.5 text-[10.5px] font-bold text-ink cursor-pointer"
          >
            <option value={100}>100w</option>
            <option value={200}>200w</option>
            <option value={350}>350w</option>
            <option value={500}>500w</option>
            <option value={750}>750w</option>
          </select>
          <div className="w-24 h-2 bg-white border border-line rounded-full overflow-hidden">
            <div
              className="h-full bg-linear-to-r from-[#d990a8] to-[#a55f78] transition-all duration-300"
              style={{ width: `${goalProgress}%` }}
            />
          </div>
          <span className="text-[10.5px] font-bold text-[#a55f78]">
            {goalProgress}%
          </span>

          {!isZenMode && (
            <button
              type="button"
              onClick={onOpenTemplateModal}
              className="ml-2 inline-flex items-center gap-1 text-[11px] font-bold text-[#a55f78] hover:underline cursor-pointer"
            >
              <BookMarked className="w-3 h-3" />
              <span>Browse 54 Templates</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span>
            <strong className="text-ink">{wordCount}</strong> words
          </span>
          <span>•</span>
          <span>{sentenceCount} sentences</span>
          <span>•</span>
          <span>{paragraphCount} paragraphs</span>
          <span>•</span>
          <span>{charCount} chars</span>
          <span>•</span>
          <span>~{readMins} min read</span>
        </div>
      </div>
    </div>
  );
};

export default function JournalPage() {
  const router = useRouter();
  const tabFirstName = useUserFirstName();
  const editingSnapshotRef = useRef<{
    id: string;
    title: string;
    entryDate: string;
    createdAt: string | null;
    wordCount: number;
  } | null>(null);
  const logJournalAction = useCallback((input: TrackJournalEventInput) => {
    trackJournalActivity(input);
  }, []);
  const [notes, setNotes] = useState<JournalEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedMonth, setSelectedMonth] = useState<string>("all");
  const [selectedAuraFilter, setSelectedAuraFilter] = useState<string>("all");
  const [lengthFilter, setLengthFilter] = useState<
    "all" | "short" | "medium" | "long"
  >("all");
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [viewMode, setViewMode] = useState<ArchiveViewMode>("timeline");
  const [onlyStarred, setOnlyStarred] = useState(false);
  const [onlyPinned, setOnlyPinned] = useState(false);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [overallTotalCount, setOverallTotalCount] = useState<number | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [exportingAll, setExportingAll] = useState(false);
  const [serverStats, setServerStats] = useState<ServerJournalStats | null>(null);
  const loadedOffsetRef = useRef(0);
  const loadingMoreRef = useRef(false);
  const fetchSeqRef = useRef(0);
  const hasInitializedPrefsRef = useRef(false);
  useEffect(() => {
    const trimmed = searchTerm.trim();
    const timer = window.setTimeout(
      () => setDebouncedSearch(trimmed),
      trimmed ? 280 : 0,
    );
    return () => window.clearTimeout(timer);
  }, [searchTerm]);
  const [expandedNoteIds, setExpandedNoteIds] = useState<
    Record<string, boolean>
  >({});
  const [readingNote, setReadingNote] = useState<JournalEntry | null>(null);
  const [readerFontOffset, setReaderFontOffset] = useState(0);
  const [readerShowPaper, setReaderShowPaper] = useState(false);
  const [readerWide, setReaderWide] = useState(false);
  const [readerProgress, setReaderProgress] = useState(0);
  const [readerSpeaking, setReaderSpeaking] = useState(false);
  const readerScrollRef = useRef<HTMLDivElement | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [isComposing, setIsComposing] = useState(false);
  const [isZenMode, setIsZenMode] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [openComposerPanels, setOpenComposerPanels] = useState({
    templates: false,
    context: false,
    tags: false,
  });

  const [userDefaultPrefs, setUserDefaultPrefs] =
    useState<JournalStylePrefs>(DEFAULT_STYLE_PREFS);
  const [paperStyle, setPaperStyle] = useState<PaperStyle>(
    DEFAULT_STYLE_PREFS.paperStyle,
  );
  const [fontFamilyId, setFontFamilyId] = useState<FontFamilyId>(
    DEFAULT_STYLE_PREFS.fontFamilyId,
  );
  const [customFontName, setCustomFontName] = useState<string>(
    DEFAULT_STYLE_PREFS.customFontName,
  );
  const [fontSizePx, setFontSizePx] = useState<number>(
    DEFAULT_STYLE_PREFS.fontSizePx,
  );
  const [lineSpacing, setLineSpacing] = useState<LineSpacingOption>(
    DEFAULT_STYLE_PREFS.lineSpacing,
  );
  const [marginWidth, setMarginWidth] = useState<MarginWidthOption>(
    DEFAULT_STYLE_PREFS.marginWidth,
  );
  const [wordGoal, setWordGoal] = useState<number>(
    DEFAULT_STYLE_PREFS.wordGoal,
  );

  const [promptIndex, setPromptIndex] = useState(0);
  const [editorSyncKey, setEditorSyncKey] = useState("init");
  const [activeUserId, setActiveUserId] = useState("local-user");

  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [templateCategory, setTemplateCategory] = useState<string>("All");
  const [templateSearch, setTemplateSearch] = useState("");

  const {
    soundMode,
    isPlaying,
    customTrackName,
    hasCustomAudio,
    volume,
    selectSoundscape,
    togglePlayPause,
    handleUploadCustomMp3,
    handleVolumeChange,
  } = useAmbientSoundscape();
  const mp3InputRef = useRef<HTMLInputElement | null>(null);



  const [customTimerMins, setCustomTimerMins] = useState<number>(15);
  const [timerSeconds, setTimerSeconds] = useState<number>(15 * 60);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const [showTimerConfig, setShowTimerConfig] = useState<boolean>(false);
  const [customMinInput, setCustomMinInput] = useState<string>("15");
  const timerEndTimeRef = useRef<number | null>(null);
  const timerCompletedLockRef = useRef<boolean>(false);
  const timerSecondsRef = useRef<number>(15 * 60);
  const customTimerMinsRef = useRef<number>(15);

  useEffect(() => {
    timerSecondsRef.current = timerSeconds;
  }, [timerSeconds]);

  useEffect(() => {
    customTimerMinsRef.current = customTimerMins;
  }, [customTimerMins]);

  useEffect(() => {
    if (!timerRunning) {
      timerEndTimeRef.current = null;
      return;
    }

    if (!timerEndTimeRef.current) {
      const startSecs =
        timerSecondsRef.current > 0
          ? timerSecondsRef.current
          : customTimerMinsRef.current * 60;
      if (timerSecondsRef.current <= 0) setTimerSeconds(startSecs);
      timerCompletedLockRef.current = false;
      timerEndTimeRef.current = Date.now() + startSecs * 1000;
    }

    const interval = setInterval(() => {
      if (!timerEndTimeRef.current) return;
      const remaining = Math.max(
        0,
        Math.ceil((timerEndTimeRef.current - Date.now()) / 1000),
      );
      setTimerSeconds((prev) => (prev === remaining ? prev : remaining));
    }, 250);

    return () => clearInterval(interval);
  }, [timerRunning]);

  useEffect(() => {
    if (!timerRunning || timerSeconds > 0 || timerCompletedLockRef.current) {
      return;
    }
    timerCompletedLockRef.current = true;
    timerEndTimeRef.current = null;
    setTimerRunning(false);
    playGentleChime();
  }, [timerRunning, timerSeconds]);

  const applyCustomTimerMinutes = (mins: number) => {
    const clamped = Math.max(1, Math.min(240, Math.round(mins || 15)));
    setCustomTimerMins(clamped);
    setCustomMinInput(String(clamped));
    timerEndTimeRef.current = null;
    timerCompletedLockRef.current = false;
    setTimerRunning(false);
    setTimerSeconds(clamped * 60);
    setShowTimerConfig(false);
  };

  const [entryDate, setEntryDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tagInput, setTagInput] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [currentCreatedAt, setCurrentCreatedAt] = useState<string | null>(null);
  const [currentUpdatedAt, setCurrentUpdatedAt] = useState<string | null>(null);
  const draftCreatedAtRef = useRef<string | null>(null);
  const hasRestoredDraftRef = useRef(false);
  const hasHydratedUrlEntryRef = useRef(false);
  const prefsSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isComposingRef = useRef(false);
  const notesRef = useRef<JournalEntry[]>([]);
  const userDefaultPrefsRef = useRef<JournalStylePrefs>(DEFAULT_STYLE_PREFS);

  useEffect(() => {
    isComposingRef.current = isComposing;
  }, [isComposing]);

  useEffect(() => {
    notesRef.current = notes;
  }, [notes]);

  useEffect(() => {
    userDefaultPrefsRef.current = userDefaultPrefs;
  }, [userDefaultPrefs]);

  const supabase = useMemo(() => createClient(), []);

  const currentStylePrefs = useMemo<JournalStylePrefs>(
    () => ({
      fontFamilyId,
      customFontName,
      paperStyle,
      lineSpacing,
      marginWidth,
      fontSizePx,
      wordGoal,
    }),
    [
      fontFamilyId,
      customFontName,
      fontSizePx,
      paperStyle,
      lineSpacing,
      marginWidth,
      wordGoal,
    ],
  );

  const syncBrowserHistory = useCallback(
    (
      entry: { id: string; title?: string | null; entry_date?: string | null } | null,
      view: "read" | "edit" | "new" | null,
      replace = false,
    ) => {
      if (typeof window === "undefined") return;
      const basePath = window.location.pathname || "/journal";
      let targetUrl = basePath;
      let nextTitle = DEFAULT_JOURNAL_TAB_TITLE;
      if (entry?.id && (view === "read" || view === "edit")) {
        targetUrl = buildJournalEntryHref(entry, view, basePath);
        nextTitle = formatEntryTabTitle(
          entry.title,
          entry.entry_date,
          view === "edit" ? "Editing: " : "",
          view === "read" ? "Sanctuary Reader" : "Journal",
        );
      } else if (view === "new") {
        targetUrl = `${basePath}?mode=new`;
        nextTitle = "New Reflection — Journal | MoonDay";
      }
      const currentFull = `${window.location.pathname}${window.location.search}`;
      const journalMarker = { id: entry?.id || null, view };
      let nextState: Record<string, unknown> = {
        __moondayJournal: journalMarker,
      };
      if (window.history.state && typeof window.history.state === "object") {
        nextState = {
          ...(window.history.state as Record<string, unknown>),
          __moondayJournal: journalMarker,
        };
      }
      const useReplace = replace || currentFull === targetUrl;
      try {
        if (useReplace) {
          window.history.replaceState(nextState, "", targetUrl);
        } else {
          window.history.pushState(nextState, "", targetUrl);
        }
      } catch {
        try {
          if (useReplace) {
            window.history.replaceState(
              { __moondayJournal: journalMarker },
              "",
              targetUrl,
            );
          } else {
            window.history.pushState(
              { __moondayJournal: journalMarker },
              "",
              targetUrl,
            );
          }
        } catch {
          // Ignore restricted history environments
        }
      }
      const fullTitle = appendUserFirstNameToTitle(nextTitle);
      document.title = fullTitle;
      window.requestAnimationFrame(() => {
        document.title = fullTitle;
      });
    },
    [],
  );

  const desiredTabTitle = useMemo(() => {
    let base = DEFAULT_JOURNAL_TAB_TITLE;
    if (readingNote) {
      base = formatEntryTabTitle(
        readingNote.title,
        readingNote.entry_date,
        "",
        "Sanctuary Reader",
      );
    } else if (isComposing) {
      if (editingId) {
        base = formatEntryTabTitle(title, entryDate, "Editing: ", "Journal");
      } else {
        base = title.trim()
          ? formatEntryTabTitle(title, entryDate, "", "Journal")
          : "New Reflection — Journal | MoonDay";
      }
    }
    return appendUserFirstNameToTitle(base, tabFirstName);
  }, [readingNote, isComposing, editingId, title, entryDate, tabFirstName]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.title = desiredTabTitle;
    const t = window.setTimeout(() => {
      if (document.title !== desiredTabTitle) {
        document.title = desiredTabTitle;
      }
    }, 150);
    return () => window.clearTimeout(t);
  }, [desiredTabTitle]);

  useEffect(() => {
    ensureGoogleFontsLoaded(fontFamilyId, customFontName);
  }, [fontFamilyId, customFontName]);
  useEffect(() => {
    return () => {
      if (prefsSyncTimerRef.current) clearTimeout(prefsSyncTimerRef.current);
    };
  }, []);

  const starredIds = useMemo<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    notes.forEach((n) => {
      if (n.is_starred) map[n.id] = true;
    });
    return map;
  }, [notes]);

  const pinnedIds = useMemo<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    notes.forEach((n) => {
      if (n.is_pinned) map[n.id] = true;
    });
    return map;
  }, [notes]);
  const fetchJournalStats = useCallback(async () => {
    try {
      const todayStr = format(new Date(), "yyyy-MM-dd");
      const { data, error } = await supabase.rpc(
        "get_journal_sanctuary_stats",
        { p_today: todayStr },
      );
      if (!error && data && typeof data === "object") {
        const parsed = data as ServerJournalStats;
        setServerStats(parsed);
        if (typeof parsed.total_entries === "number") {
          setOverallTotalCount(parsed.total_entries);
        }
        writeInstantCache("journal_stats", parsed);
      }
    } catch (err) {
      console.error("Failed to fetch journal stats:", err);
    }
  }, [supabase]);
  useEffect(() => {
    if (!activeUserId || activeUserId === "local-user") return;
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      const cached = readInstantCache<ServerJournalStats>("journal_stats");
      if (cached) {
        setServerStats(cached);
        if (typeof cached.total_entries === "number") {
          setOverallTotalCount(cached.total_entries);
        }
      }
      void fetchJournalStats();
    });
    return () => {
      active = false;
    };
  }, [activeUserId, fetchJournalStats]);

  useEffect(() => {
    if (!activeUserId || activeUserId === "local-user") return;
    const channel = supabase
      .channel(`moonday-journal-sync-${activeUserId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "personal_notes",
          filter: `user_id=eq.${activeUserId}`,
        },
        (payload) => {
          if (payload.eventType === "UPDATE" && payload.new) {
            const updated = payload.new as JournalEntry;
            setNotes((prev) => {
              const next = prev.map((n) =>
                n.id === updated.id ? { ...n, ...updated } : n,
              );
              writeInstantCache(
                "journal_notes",
                next.slice(0, JOURNAL_PAGE_SIZE),
              );
              return next;
            });
            setReadingNote((prev) =>
              prev?.id === updated.id ? { ...prev, ...updated } : prev,
            );
          } else if (payload.eventType === "INSERT" && payload.new) {
            const inserted = payload.new as JournalEntry;
            let didInsert = false;
            setNotes((prev) => {
              if (prev.some((n) => n.id === inserted.id)) return prev;
              didInsert = true;
              const next = [inserted, ...prev];
              writeInstantCache(
                "journal_notes",
                next.slice(0, JOURNAL_PAGE_SIZE),
              );
              return next;
            });
            if (didInsert) {
              loadedOffsetRef.current += 1;
              setTotalCount((c) => (c !== null ? c + 1 : c));
              setOverallTotalCount((c) => (c !== null ? c + 1 : c));
            }
          } else if (payload.eventType === "DELETE" && payload.old?.id) {
            const deletedId = String(payload.old.id);
            let didRemove = false;
            setNotes((prev) => {
              const next = prev.filter((n) => String(n.id) !== deletedId);
              if (next.length !== prev.length) {
                didRemove = true;
                writeInstantCache(
                  "journal_notes",
                  next.slice(0, JOURNAL_PAGE_SIZE),
                );
              }
              return next;
            });
            if (didRemove) {
              loadedOffsetRef.current = Math.max(0, loadedOffsetRef.current - 1);
              setTotalCount((c) => (c !== null ? Math.max(0, c - 1) : c));
              setOverallTotalCount((c) =>
                c !== null ? Math.max(0, c - 1) : c,
              );
            }
            setReadingNote((prev) =>
              String(prev?.id) === deletedId ? null : prev,
            );
          }
          void fetchJournalStats();
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeUserId, supabase, fetchJournalStats]);
  const toggleStarEntry = useCallback(
    async (note: JournalEntry, actionSource = "card") => {
      if (!note?.id) return;
      const prevStarred = Boolean(note.is_starred);
      const nextStarred = !prevStarred;

      setNotes((prev) => {
        const next = prev.map((n) =>
          n.id === note.id ? { ...n, is_starred: nextStarred } : n,
        );
        writeInstantCache("journal_notes", next.slice(0, JOURNAL_PAGE_SIZE));
        return next;
      });
      setReadingNote((prev) =>
        prev?.id === note.id ? { ...prev, is_starred: nextStarred } : prev,
      );
      setServerStats((prev) => {
        if (!prev) return prev;
        const updated = {
          ...prev,
          starred_count: Math.max(0, prev.starred_count + (nextStarred ? 1 : -1)),
        };
        writeInstantCache("journal_stats", updated);
        return updated;
      });

      if (String(note.id).startsWith("offline-")) return;

      const { error } = await supabase
        .from("personal_notes")
        .update({ is_starred: nextStarred })
        .eq("id", note.id);

      if (error) {
   
        setNotes((prev) => {
          const reverted = prev.map((n) =>
            n.id === note.id ? { ...n, is_starred: prevStarred } : n,
          );
          writeInstantCache("journal_notes", reverted.slice(0, JOURNAL_PAGE_SIZE));
          return reverted;
        });
        setReadingNote((prev) =>
          prev?.id === note.id ? { ...prev, is_starred: prevStarred } : prev,
        );
        setServerStats((prev) => {
          if (!prev) return prev;
          const reverted = {
            ...prev,
            starred_count: Math.max(0, prev.starred_count + (prevStarred ? 1 : -1)),
          };
          writeInstantCache("journal_stats", reverted);
          return reverted;
        });
        console.error("Failed to sync starred journal:", error.message);
        return;
      }

      logJournalAction({
        action: nextStarred ? "star" : "unstar",
        journalId: String(note.id),
        journalTitle: note.title || "Untitled Reflection",
        entryDate: note.entry_date,
        entryCreatedAt: note.created_at || note.updated_at || null,
        actionSource,
      });
    },
    [supabase, logJournalAction],
  );

  const togglePinEntry = useCallback(
    async (note: JournalEntry, actionSource = "card") => {
      if (!note?.id) return;
      const prevPinned = Boolean(note.is_pinned);
      const prevPinnedAt = note.pinned_at || null;
      const nextPinned = !prevPinned;
      const nextPinnedAt = nextPinned ? new Date().toISOString() : null;


      setNotes((prev) => {
        const next = prev.map((n) =>
          n.id === note.id
            ? { ...n, is_pinned: nextPinned, pinned_at: nextPinnedAt }
            : n,
        );
        writeInstantCache("journal_notes", next.slice(0, JOURNAL_PAGE_SIZE));
        return next;
      });
      setReadingNote((prev) =>
        prev?.id === note.id
          ? { ...prev, is_pinned: nextPinned, pinned_at: nextPinnedAt }
          : prev,
      );
      setServerStats((prev) => {
        if (!prev) return prev;
        const updated = {
          ...prev,
          pinned_count: Math.max(0, prev.pinned_count + (nextPinned ? 1 : -1)),
        };
        writeInstantCache("journal_stats", updated);
        return updated;
      });

      if (String(note.id).startsWith("offline-")) return;

      const { error } = await supabase
        .from("personal_notes")
        .update({ is_pinned: nextPinned, pinned_at: nextPinnedAt })
        .eq("id", note.id);

      if (error) {
        setNotes((prev) => {
          const reverted = prev.map((n) =>
            n.id === note.id
              ? { ...n, is_pinned: prevPinned, pinned_at: prevPinnedAt }
              : n,
          );
          writeInstantCache("journal_notes", reverted.slice(0, JOURNAL_PAGE_SIZE));
          return reverted;
        });
        setReadingNote((prev) =>
          prev?.id === note.id
            ? { ...prev, is_pinned: prevPinned, pinned_at: prevPinnedAt }
            : prev,
        );
        setServerStats((prev) => {
          if (!prev) return prev;
          const reverted = {
            ...prev,
            pinned_count: Math.max(0, prev.pinned_count + (prevPinned ? 1 : -1)),
          };
          writeInstantCache("journal_stats", reverted);
          return reverted;
        });
        console.error("Failed to sync pinned journal:", error.message);
        return;
      }

      logJournalAction({
        action: nextPinned ? "pin" : "unpin",
        journalId: String(note.id),
        journalTitle: note.title || "Untitled Reflection",
        entryDate: note.entry_date,
        entryCreatedAt: note.created_at || note.updated_at || null,
        actionSource,
      });
    },
    [supabase, logJournalAction],
  );

  const applyStylePrefsToState = useCallback((prefs: JournalStylePrefs) => {
    setFontFamilyId(prefs.fontFamilyId);
    setFontSizePx(prefs.fontSizePx);
    setCustomFontName(prefs.customFontName);
    setPaperStyle(prefs.paperStyle);
    setLineSpacing(prefs.lineSpacing);
    setMarginWidth(prefs.marginWidth);
    setWordGoal(prefs.wordGoal);
    ensureGoogleFontsLoaded(prefs.fontFamilyId, prefs.customFontName);
  }, []);

  const {
    isOnline,
    status,
    lastSavedAt,
    syncError,
    conflict,
    saveEntry,
    triggerAutosave,
    checkExistingDraft,
    clearDraft,
    resolveKeepLocal,
    resolveKeepServer,
  } = useOfflineResilience({
    userId: activeUserId,
    date: entryDate,
    table: "personal_notes",
    dateColumn: "entry_date",
    recordId: editingId,
    draftKeySuffix: editingId || "new_journal_draft",
    initialServerUpdatedAt: currentUpdatedAt,
    onServerRestore: (rawServerData: unknown) => {
      const serverData =
        rawServerData && typeof rawServerData === "object"
          ? (rawServerData as Record<string, unknown>)
          : {};
      const serverTags = Array.isArray(serverData.tags)
        ? serverData.tags.filter((t): t is string => typeof t === "string")
        : [];
      const sTitle = typeof serverData.title === "string" ? serverData.title : "";
      const sContent = typeof serverData.content === "string" ? serverData.content : "";
      const sCreated = typeof serverData.created_at === "string" ? serverData.created_at : null;
      const sUpdated = typeof serverData.updated_at === "string" ? serverData.updated_at : null;
      setTitle(sTitle);
      setContent(sContent);
      setTags(serverTags);
      applyStylePrefsToState(
        extractStyleFromTags(serverTags, DEFAULT_STYLE_PREFS),
      );
      setCurrentCreatedAt(sCreated);
      setCurrentUpdatedAt(sUpdated);
      draftCreatedAtRef.current = sCreated;
      setEditorSyncKey(
        (prev) => `restore-${(Number(prev.split("-").pop()) || 0) + 1}`,
      );
    },
  });

  const resetComposer = useCallback(() => {
    setEntryDate(format(new Date(), "yyyy-MM-dd"));
    setTitle("");
    setContent("");
    setTags([]);
    setEditingId(null);
    setCurrentCreatedAt(null);
    setCurrentUpdatedAt(null);
    draftCreatedAtRef.current = null;
    editingSnapshotRef.current = null;
    applyStylePrefsToState(userDefaultPrefsRef.current);
    setOpenComposerPanels({ templates: false, context: false, tags: false });
    setEditorSyncKey((prev) => `reset-${(Number(prev.split("-").pop()) || 0) + 1}`);
  }, [applyStylePrefsToState]);

  const openReader = useCallback(
    (
      note: JournalEntry,
      options?: { skipHistory?: boolean; source?: string },
    ) => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      setReaderSpeaking(false);
      setReaderProgress(0);
      setIsComposing(false);
      setIsZenMode(false);
      ensureFontsForHtml(note.content || "");
      setReadingNote(note);
      if (!options?.skipHistory) {
        syncBrowserHistory(
          { id: note.id, title: note.title, entry_date: note.entry_date },
          "read",
        );
      }
      logJournalAction({
        action: "reader_open",
        journalId: String(note.id),
        journalTitle: note.title || "Untitled Reflection",
        entryDate: note.entry_date,
        entryCreatedAt: note.created_at || note.updated_at || null,
        actionSource: options?.source || "reader",
        metadata: {
          word_count: stripHtmlToText(note.content || "")
            .split(/\s+/)
            .filter(Boolean).length,
        },
      });
    },
    [syncBrowserHistory, logJournalAction],
  );

  const closeReader = useCallback(
    (options?: { skipHistory?: boolean }) => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      setReaderSpeaking(false);
      setReaderProgress(0);
      setReadingNote(null);
      if (!options?.skipHistory) {
        syncBrowserHistory(null, null);
      }
    },
    [syncBrowserHistory],
  );

  const openEditor = useCallback(
    (
      note: JournalEntry,
      options?: { skipHistory?: boolean; source?: string },
    ) => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      setReaderSpeaking(false);
      setReadingNote(null);
      setEntryDate(note.entry_date);
      setTitle(note.title || "");
      setContent(note.content || "");
      const noteTags = Array.isArray(note.tags) ? note.tags : [];
      setTags(noteTags);
      applyStylePrefsToState(
        extractStyleFromTags(noteTags, DEFAULT_STYLE_PREFS),
      );
      setEditingId(note.id);
      const initialCreated = note.created_at || note.updated_at || null;
      setCurrentCreatedAt(initialCreated);
      setCurrentUpdatedAt(note.updated_at || null);
      draftCreatedAtRef.current = initialCreated;
      const wordCount = stripHtmlToText(note.content || "")
        .split(/\s+/)
        .filter(Boolean).length;
      editingSnapshotRef.current = {
        id: String(note.id),
        title: note.title || "Untitled Reflection",
        entryDate: note.entry_date,
        createdAt: initialCreated,
        wordCount,
      };
      setOpenComposerPanels({ templates: false, context: false, tags: false });
      setEditorSyncKey((prev) => `edit-${note.id}-${(Number(prev.split("-").pop()) || 0) + 1}`);
      setIsComposing(true);
      if (!options?.skipHistory) {
        syncBrowserHistory(
          { id: note.id, title: note.title, entry_date: note.entry_date },
          "edit",
        );
      }
      logJournalAction({
        action: "edit_open",
        journalId: String(note.id),
        journalTitle: note.title || "Untitled Reflection",
        entryDate: note.entry_date,
        entryCreatedAt: initialCreated,
        actionSource: options?.source || "editor",
        metadata: { word_count: wordCount },
      });
    },
    [applyStylePrefsToState, syncBrowserHistory, logJournalAction],
  );

  const isDefaultArchiveQuery =
    !debouncedSearch &&
    selectedMonth === "all" &&
    selectedAuraFilter === "all" &&
    !onlyStarred &&
    !onlyPinned &&
    sortBy === "newest";
  const fetchJournalPage = useCallback(
    async (userId: string, offset: number, limit = JOURNAL_PAGE_SIZE) => {
      const buildQuery = (withPinOrder: boolean) => {
        let q = supabase
          .from("personal_notes")
          .select(JOURNAL_LIST_COLUMNS, { count: "exact" })
          .eq("user_id", userId);
        if (onlyStarred) q = q.eq("is_starred", true);
        if (onlyPinned) q = q.eq("is_pinned", true);
        if (selectedMonth !== "all" && /^\d{4}-\d{2}$/.test(selectedMonth)) {
          const [yr, mo] = selectedMonth.split("-").map(Number);
          const nextYear = mo === 12 ? yr + 1 : yr;
          const nextMonth = mo === 12 ? 1 : mo + 1;
          const startStr = `${selectedMonth}-01`;
          const nextStartStr = `${nextYear}-${String(nextMonth).padStart(2, "0")}-01`;
          q = q.gte("entry_date", startStr).lt("entry_date", nextStartStr);
        }
        if (selectedAuraFilter !== "all") {
          q = q.contains("tags", [selectedAuraFilter]);
        }
        if (debouncedSearch) {
          const safe = debouncedSearch
            .replace(/[,()'"\\%]/g, " ")
            .replace(/\s+/g, " ")
            .trim();
          if (safe) {
            const filters = [
              `title.ilike.%${safe}%`,
              `content.ilike.%${safe}%`,
            ];
            if (/^[a-zA-Z0-9_-]+$/.test(safe)) {
              filters.push(`tags.cs.{${safe}}`);
            }
            q = q.or(filters.join(","));
          }
        }
        if (withPinOrder) {
          q = q
            .order("is_pinned", { ascending: false })
            .order("pinned_at", { ascending: false, nullsFirst: false });
        }
        if (sortBy === "oldest") {
          q = q
            .order("entry_date", { ascending: true })
            .order("created_at", { ascending: true });
        } else if (sortBy === "alphabetical") {
          q = q
            .order("title", { ascending: true, nullsFirst: false })
            .order("entry_date", { ascending: false });
        } else {
          q = q
            .order("entry_date", { ascending: false })
            .order("created_at", { ascending: false });
        }
        return q.range(offset, offset + limit - 1);
      };
      let res = await buildQuery(true);
      if (res.error) {
        res = await buildQuery(false);
      }
      return {
        rows: (res.data as JournalEntry[] | null) || [],
        count: typeof res.count === "number" ? res.count : null,
        error: res.error,
      };
    },
    [
      supabase,
      onlyStarred,
      onlyPinned,
      selectedMonth,
      selectedAuraFilter,
      debouncedSearch,
      sortBy,
    ],
  );
  const fetchNotes = useCallback(async () => {
    const seq = ++fetchSeqRef.current;
    loadingMoreRef.current = false;
    setLoadingMore(false);
    loadedOffsetRef.current = 0;
    const cachedNotes = readInstantCache<JournalEntry[]>("journal_notes");
    if (
      isDefaultArchiveQuery &&
      !hasInitializedPrefsRef.current &&
      cachedNotes &&
      cachedNotes.length > 0
    ) {
      const initialSlice = cachedNotes.slice(0, JOURNAL_PAGE_SIZE);
      setNotes(initialSlice);
      setLoading(false);
      if (!hasHydratedUrlEntryRef.current && typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        const urlEntryId = params.get("entry");
        const urlMode = params.get("mode");
        if (urlEntryId) {
          const cachedMatch = cachedNotes.find(
            (n) => String(n.id) === String(urlEntryId),
          );
          if (cachedMatch) {
            if (urlMode === "edit") {
              openEditor(cachedMatch, { skipHistory: true, source: "url_deep_link" });
            } else {
              openReader(cachedMatch, { skipHistory: true, source: "url_deep_link" });
            }
          }
        }
      }
    } else if (!hasInitializedPrefsRef.current) {
      setLoading(true);
    }
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || seq !== fetchSeqRef.current) return;
      setActiveUserId(user.id);
      if (!hasInitializedPrefsRef.current) {
        hasInitializedPrefsRef.current = true;
        const cloudPrefs = user.user_metadata?.journal_prefs as
          | Partial<JournalStylePrefs>
          | undefined;
        let localCachedPrefs: Partial<JournalStylePrefs> = {};
        if (typeof window !== "undefined") {
          try {
            localCachedPrefs = JSON.parse(
              localStorage.getItem(`moonday_journal_prefs_${user.id}`) || "{}",
            );
          } catch {}
        }
        const resolvedDefaults: JournalStylePrefs = {
          ...DEFAULT_STYLE_PREFS,
          ...localCachedPrefs,
          ...(cloudPrefs || {}),
          fontSizePx:
            typeof cloudPrefs?.fontSizePx === "number"
              ? cloudPrefs.fontSizePx
              : typeof localCachedPrefs?.fontSizePx === "number"
                ? localCachedPrefs.fontSizePx
                : DEFAULT_STYLE_PREFS.fontSizePx,
        };
        setUserDefaultPrefs(resolvedDefaults);
        if (!isComposingRef.current) {
          applyStylePrefsToState(resolvedDefaults);
        }
      }
      const { rows, count, error } = await fetchJournalPage(
        user.id,
        0,
        JOURNAL_PAGE_SIZE,
      );
      if (seq !== fetchSeqRef.current) return;
      if (!error) {
        let hydratedRows = rows;
        if (typeof window !== "undefined") {
          try {
            const rawLegacyStar = localStorage.getItem(
              "moonday_starred_journals",
            );
            const rawLegacyPin = localStorage.getItem(
              "moonday_pinned_journals",
            );
            if (rawLegacyStar || rawLegacyPin) {
              const legacyStars: Record<string, boolean> = rawLegacyStar
                ? JSON.parse(rawLegacyStar)
                : {};
              const legacyPins: Record<string, boolean> = rawLegacyPin
                ? JSON.parse(rawLegacyPin)
                : {};
              const nowIso = new Date().toISOString();
              const toStarIds = Object.keys(legacyStars).filter(
                (id) => legacyStars[id],
              );
              const toPinIds = Object.keys(legacyPins).filter(
                (id) => legacyPins[id],
              );
              await Promise.all([
                toStarIds.length > 0
                  ? supabase
                      .from("personal_notes")
                      .update({ is_starred: true })
                      .in("id", toStarIds)
                      .eq("user_id", user.id)
                  : Promise.resolve(),
                toPinIds.length > 0
                  ? supabase
                      .from("personal_notes")
                      .update({ is_pinned: true, pinned_at: nowIso })
                      .in("id", toPinIds)
                      .eq("user_id", user.id)
                  : Promise.resolve(),
              ]);
              if (toStarIds.length > 0 || toPinIds.length > 0) {
                hydratedRows = hydratedRows.map((n) => ({
                  ...n,
                  is_starred: n.is_starred || toStarIds.includes(n.id),
                  is_pinned: n.is_pinned || toPinIds.includes(n.id),
                  pinned_at:
                    n.pinned_at || (toPinIds.includes(n.id) ? nowIso : null),
                }));
              }
              localStorage.removeItem("moonday_starred_journals");
              localStorage.removeItem("moonday_pinned_journals");
            }
          } catch {}
        }
        if (seq !== fetchSeqRef.current) return;
        loadedOffsetRef.current = hydratedRows.length;
        setNotes(hydratedRows);
        setTotalCount(count);
        if (isDefaultArchiveQuery && count !== null) {
          setOverallTotalCount(count);
          writeInstantCache(
            "journal_notes",
            hydratedRows.slice(0, JOURNAL_PAGE_SIZE),
          );
        }
        setHasMore(
          count !== null
            ? hydratedRows.length < count && hydratedRows.length > 0
            : hydratedRows.length === JOURNAL_PAGE_SIZE,
        );
        hydratedRows.forEach((n) => {
          const entryPrefs = extractStyleFromTags(n.tags, DEFAULT_STYLE_PREFS);
          ensureGoogleFontsLoaded(
            entryPrefs.fontFamilyId,
            entryPrefs.customFontName,
          );
          ensureFontsForHtml(n.content || "");
        });
        if (!hasHydratedUrlEntryRef.current && typeof window !== "undefined") {
          hasHydratedUrlEntryRef.current = true;
          const params = new URLSearchParams(window.location.search);
          const urlEntryId = params.get("entry");
          const urlMode = params.get("mode");
          if (urlEntryId) {
            let matched = hydratedRows.find(
              (n) => String(n.id) === String(urlEntryId),
            );
            if (!matched) {
              const isUuid =
                /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
                  urlEntryId,
                );
              if (isUuid) {
                const { data: singleRow } = await supabase
                  .from("personal_notes")
                  .select(JOURNAL_LIST_COLUMNS)
                  .eq("id", urlEntryId)
                  .eq("user_id", user.id)
                  .maybeSingle();
                if (singleRow) {
                  matched = singleRow as JournalEntry;
                }
              } else if (cachedNotes?.length) {
                matched = cachedNotes.find(
                  (n) => String(n.id) === String(urlEntryId),
                );
              }
            }
            if (matched) {
              const matchedPrefs = extractStyleFromTags(
                matched.tags,
                DEFAULT_STYLE_PREFS,
              );
              ensureGoogleFontsLoaded(
                matchedPrefs.fontFamilyId,
                matchedPrefs.customFontName,
              );
              if (urlMode === "edit") {
                openEditor(matched, { skipHistory: true, source: "url_deep_link" });
                syncBrowserHistory(
                  {
                    id: matched.id,
                    title: matched.title,
                    entry_date: matched.entry_date,
                  },
                  "edit",
                  true,
                );
              } else {
                openReader(matched, { skipHistory: true, source: "url_deep_link" });
                syncBrowserHistory(
                  {
                    id: matched.id,
                    title: matched.title,
                    entry_date: matched.entry_date,
                  },
                  "read",
                  true,
                );
              }
            } else {
              closeReader({ skipHistory: true });
              syncBrowserHistory(null, null, true);
            }
          } else if (urlMode === "new") {
            resetComposer();
            setIsComposing(true);
            syncBrowserHistory(null, "new", true);
          }
        }
      }
    } catch (err) {
      console.error("Failed to fetch journals:", err);
    } finally {
      if (seq === fetchSeqRef.current) {
        setLoading(false);
      }
    }
  }, [
    supabase,
    isDefaultArchiveQuery,
    fetchJournalPage,
    applyStylePrefsToState,
    openEditor,
    openReader,
    closeReader,
    resetComposer,
    syncBrowserHistory,
  ]);
  const handleLoadMore = useCallback(async () => {
    if (loadingMoreRef.current || !hasMore || loading) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    const seq = fetchSeqRef.current;
    try {
      let uid = activeUserId;
      if (!uid || uid === "local-user") {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;
        uid = user.id;
        setActiveUserId(user.id);
      }
      const startOffset = loadedOffsetRef.current;
      const { rows, count, error } = await fetchJournalPage(
        uid,
        startOffset,
        JOURNAL_PAGE_SIZE,
      );
      if (seq !== fetchSeqRef.current || error) return;
      rows.forEach((n) => {
        const entryPrefs = extractStyleFromTags(n.tags, DEFAULT_STYLE_PREFS);
        ensureGoogleFontsLoaded(
          entryPrefs.fontFamilyId,
          entryPrefs.customFontName,
        );
        ensureFontsForHtml(n.content || "");
      });
      loadedOffsetRef.current = startOffset + rows.length;
      setNotes((prev) => {
        const seen = new Set(prev.map((n) => n.id));
        const uniqueNew = rows.filter((r) => !seen.has(r.id));
        return uniqueNew.length > 0 ? [...prev, ...uniqueNew] : prev;
      });
      if (count !== null) {
        setTotalCount(count);
        if (isDefaultArchiveQuery) {
          setOverallTotalCount(count);
        }
        setHasMore(loadedOffsetRef.current < count && rows.length > 0);
      } else {
        setHasMore(rows.length === JOURNAL_PAGE_SIZE);
      }
    } catch (err) {
      console.error("Failed to load more journals:", err);
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [
    activeUserId,
    fetchJournalPage,
    hasMore,
    isDefaultArchiveQuery,
    loading,
    supabase,
  ]);
  const handleMemoryLane = useCallback(async () => {
    const total = overallTotalCount ?? totalCount ?? notes.length;
    if (total <= 0) return;
    if (total > notes.length && activeUserId !== "local-user") {
      try {
        const randIdx = Math.floor(Math.random() * total);
        const { data } = await supabase
          .from("personal_notes")
          .select(JOURNAL_LIST_COLUMNS)
          .eq("user_id", activeUserId)
          .order("entry_date", { ascending: false })
          .range(randIdx, randIdx);
        const picked = (data?.[0] as JournalEntry | undefined) || null;
        if (picked) {
          const prefs = extractStyleFromTags(picked.tags, DEFAULT_STYLE_PREFS);
          ensureGoogleFontsLoaded(prefs.fontFamilyId, prefs.customFontName);
          openReader(picked, { source: "memory_lane" });
          return;
        }
      } catch {}
    }
    const fallback = notes[Math.floor(Math.random() * notes.length)];
    if (fallback) openReader(fallback, { source: "memory_lane" });
  }, [activeUserId, notes, openReader, overallTotalCount, supabase, totalCount]);
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void fetchNotes();
    });
    return () => {
      active = false;
    };
  }, [fetchNotes]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const urlEntryId = params.get("entry");
      const urlMode = params.get("mode");
      if (urlEntryId) {
        const matched = notesRef.current.find(
          (n) => String(n.id) === String(urlEntryId),
        );
        if (matched) {
          if (urlMode === "edit") {
            openEditor(matched, { skipHistory: true, source: "browser_history" });
          } else {
            openReader(matched, { skipHistory: true, source: "browser_history" });
          }
          return;
        }
      }
      if (urlMode === "new") {
        closeReader({ skipHistory: true });
        resetComposer();
        setIsComposing(true);
        return;
      }
      closeReader({ skipHistory: true });
      setIsComposing(false);
      setIsZenMode(false);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [openEditor, openReader, closeReader, resetComposer]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (showTemplateModal) {
        setShowTemplateModal(false);
      } else if (showTimerConfig) {
        setShowTimerConfig(false);
      } else if (readingNote) {
        closeReader();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showTemplateModal, showTimerConfig, readingNote, closeReader]);

  useEffect(() => {
    if (hasRestoredDraftRef.current || activeUserId === "local-user") return;
    hasRestoredDraftRef.current = true;

    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("entry")) return;
    }

    async function restoreUnsavedDraft() {
      const existing = await checkExistingDraft();
      if (existing && existing.payload) {
        const p = existing.payload as Record<string, unknown>;
        const rawTitle = typeof p.title === "string" ? p.title : "";
        const rawContent = typeof p.content === "string" ? p.content : "";
        if (rawContent || rawTitle) {
          const draftTags = Array.isArray(p.tags)
            ? p.tags.filter((t): t is string => typeof t === "string")
            : [];
          const restoredTitle = rawTitle === "Untitled Entry" ? "" : rawTitle;
          setEntryDate(existing.date || format(new Date(), "yyyy-MM-dd"));
          setTitle(restoredTitle);
          setContent(rawContent);
          setTags(draftTags);
          applyStylePrefsToState(
            extractStyleFromTags(draftTags, userDefaultPrefsRef.current),
          );
          setEditingId(existing.recordId || null);
          if (typeof p.created_at === "string") {
            setCurrentCreatedAt(p.created_at);
            draftCreatedAtRef.current = p.created_at;
          }
          if (typeof p.updated_at === "string") {
            setCurrentUpdatedAt(p.updated_at);
          }
          setEditorSyncKey(
            (prev) => `draft-${(Number(prev.split("-").pop()) || 0) + 1}`,
          );
          setIsComposing(true);
          if (existing.recordId) {
            syncBrowserHistory(
              {
                id: existing.recordId,
                title: restoredTitle,
                entry_date: existing.date,
              },
              "edit",
              true,
            );
          } else {
            syncBrowserHistory(null, "new", true);
          }
        }
      }
    }
    restoreUnsavedDraft();
  }, [
    activeUserId,
    checkExistingDraft,
    applyStylePrefsToState,
    syncBrowserHistory,
  ]);

  const generatePayload = useCallback(
    (
      currentTitle: string,
      currentContent: string,
      currentTags: string[],
      styleOverride?: JournalStylePrefs,
    ) => {
      const timestamps = buildSyncTimestamps({
        created_at: currentCreatedAt || draftCreatedAtRef.current,
        updated_at: currentUpdatedAt,
      });

      if (!draftCreatedAtRef.current) {
        draftCreatedAtRef.current = timestamps.created_at;
      }

      const mergedTags = mergeStyleIntoTags(
        currentTags,
        styleOverride || currentStylePrefs,
      );

      const existingNote = editingId
        ? notesRef.current.find((n) => n.id === editingId)
        : null;

      return {
        id: editingId || undefined,
        title: currentTitle || "Untitled Reflection",
        content: currentContent,
        tags: mergedTags,
        is_pinned: Boolean(existingNote?.is_pinned),
        is_starred: Boolean(existingNote?.is_starred),
        pinned_at: existingNote?.pinned_at ?? null,
        created_at: timestamps.created_at,
        updated_at: timestamps.updated_at,
      };
    },
    [editingId, currentCreatedAt, currentUpdatedAt, currentStylePrefs],
  );

  const updateStylePreference = useCallback(
    (patch: Partial<JournalStylePrefs>) => {
      const nextPrefs: JournalStylePrefs = {
        ...currentStylePrefs,
        ...patch,
        customFontName:
          patch.customFontName !== undefined
            ? sanitizeCustomFontName(patch.customFontName)
            : currentStylePrefs.customFontName,
      };

      applyStylePrefsToState(nextPrefs);

      const nextTags = mergeStyleIntoTags(tags, nextPrefs);
      setTags(nextTags);

      if (isComposing && (stripHtmlToText(content) || title.trim())) {
        triggerAutosave(
          generatePayload(title, content, nextTags, nextPrefs),
          false,
        );
      }

      if (!editingId) {
        setUserDefaultPrefs(nextPrefs);

        if (typeof window !== "undefined" && activeUserId !== "local-user") {
          try {
            localStorage.setItem(
              `moonday_journal_prefs_${activeUserId}`,
              JSON.stringify(nextPrefs),
            );
          } catch {}
        }

        if (prefsSyncTimerRef.current) clearTimeout(prefsSyncTimerRef.current);
        prefsSyncTimerRef.current = setTimeout(() => {
          supabase.auth
            .updateUser({ data: { journal_prefs: nextPrefs } })
            .catch(() => {});
        }, 900);
      }
    },
    [
      currentStylePrefs,
      applyStylePrefsToState,
      tags,
      editingId,
      activeUserId,
      isComposing,
      content,
      title,
      triggerAutosave,
      generatePayload,
      supabase,
    ],
  );

  const addTagValue = (rawTag: string) => {
    const newTag = rawTag.trim().replace(/^#/, "");
    if (!newTag) return;
    if (!tags.includes(newTag)) {
      const newTags = [...tags, newTag];
      setTags(newTags);
      triggerAutosave(generatePayload(title, content, newTags), false);
    }
  };

  const togglePrefixTag = (prefix: string, fullTag: string) => {
    const withoutPrefix = tags.filter((t) => !t.startsWith(`${prefix}:`));
    const isAlreadySelected = tags.includes(fullTag);
    const nextTags = isAlreadySelected
      ? withoutPrefix
      : [...withoutPrefix, fullTag];
    setTags(nextTags);
    triggerAutosave(generatePayload(title, content, nextTags), false);
  };

  const handleApplyTemplate = (tpl: JournalTemplate) => {
    const nextTitle = title.trim() ? title : tpl.title;
    const nextContent = content.trim() ? `${content}<br>${tpl.html}` : tpl.html;
    const nextTags = tags.includes(tpl.tag) ? tags : [...tags, tpl.tag];
    setTitle(nextTitle);
    setContent(nextContent);
    setTags(nextTags);
    setEditorSyncKey((prev) => `tpl-${tpl.id}-${(Number(prev.split("-").pop()) || 0) + 1}`);
    setShowTemplateModal(false);
    setOpenComposerPanels((p) => ({ ...p, templates: false }));
    if (!isComposing) {
      setIsComposing(true);
      syncBrowserHistory(null, "new");
    }
    triggerAutosave(generatePayload(nextTitle, nextContent, nextTags), false);
  };

  const handleInsertSoulPrompt = () => {
    const promptText = SOUL_PROMPTS[promptIndex % SOUL_PROMPTS.length];
    setPromptIndex((prev) => prev + 1);
    const promptBlock = `<blockquote style="padding: 12px 16px; border-left: 4px solid #d990a8; background: rgba(217, 144, 168, 0.1); border-radius: 10px; margin: 10px 0;"><span style="display: block; font-size: 10px; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #a55f78; margin-bottom: 4px;">Reflection Prompt</span><em>${escapeHtml(promptText)}</em></blockquote><p><br></p>`;
    const nextContent = content.trim()
      ? `${content}${promptBlock}`
      : promptBlock;
    setContent(nextContent);
    setEditorSyncKey((prev) => `prompt-${(Number(prev.split("-").pop()) || 0) + 1}`);
    triggerAutosave(generatePayload(title, nextContent, tags), false);
  };

  const handleAddTag = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && tagInput.trim()) {
      e.preventDefault();
      addTagValue(tagInput);
      setTagInput("");
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    const newTags = tags.filter((t) => t !== tagToRemove);
    setTags(newTags);
    triggerAutosave(generatePayload(title, content, newTags), false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving || !stripHtmlToText(content).trim()) return;
    setIsSaving(true);

    try {
      const wasEditingId = editingId;
      const snapshot = editingSnapshotRef.current;
      const savedEntryDate = entryDate;
      const nextWordCount = stripHtmlToText(content)
        .split(/\s+/)
        .filter(Boolean).length;
      const payload = generatePayload(title, content, tags);
      const success = await saveEntry(payload, true);

      if (!editingId) {
        if (prefsSyncTimerRef.current) {
          clearTimeout(prefsSyncTimerRef.current);
          prefsSyncTimerRef.current = null;
        }
        try {
          await supabase.auth.updateUser({
            data: { journal_prefs: currentStylePrefs },
          });
        } catch {}
      }

      if (success) {
        logJournalAction({
          action: wasEditingId ? "edit_save" : "create_save",
          journalId: wasEditingId ? String(wasEditingId) : null,
          journalTitle: payload.title || "Untitled Reflection",
          previousTitle: wasEditingId ? snapshot?.title ?? null : null,
          entryDate: savedEntryDate,
          entryCreatedAt: snapshot?.createdAt || payload.created_at || null,
          actionSource: wasEditingId ? "editor_save" : "composer_save",
          metadata: {
            word_count: nextWordCount,
            word_delta: snapshot ? nextWordCount - snapshot.wordCount : nextWordCount,
            title_changed: Boolean(
              snapshot && snapshot.title !== (payload.title || "Untitled Reflection"),
            ),
          },
        });
        selectSoundscape("off");
        setIsComposing(false);
        setIsZenMode(false);
        resetComposer();
        syncBrowserHistory(null, null);
        await Promise.all([fetchNotes(), fetchJournalStats()]);
        router.refresh();
      } else if (!isOnline) {
        const offlineEntry = {
          id: editingId || `offline-${Date.now()}`,
          entry_date: entryDate,
          title: payload.title,
          content: payload.content,
          tags: payload.tags,
          is_pinned: payload.is_pinned,
          is_starred: payload.is_starred,
          pinned_at: payload.pinned_at,
          created_at: payload.created_at,
          updated_at: payload.updated_at,
        };
        setNotes((prev) => {
          const next = editingId
            ? prev.map((n) => (n.id === editingId ? offlineEntry : n))
            : [offlineEntry, ...prev];
          writeInstantCache("journal_notes", next.slice(0, JOURNAL_PAGE_SIZE));
          return next;
        });
        selectSoundscape("off");
        setIsComposing(false);
        setIsZenMode(false);
        resetComposer();
        syncBrowserHistory(null, null);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string, actionSource = "card") => {
    const targetNote =
      notesRef.current.find((n) => String(n.id) === String(id)) ||
      (readingNote && String(readingNote.id) === String(id) ? readingNote : null);
    if (!confirm("Are you sure you want to delete this journal entry?")) return;
    const { error } = await supabase
      .from("personal_notes")
      .delete()
      .eq("id", id);
    if (error) {
      alert("Error deleting note: " + error.message);
      return;
    }
    logJournalAction({
      action: "delete",
      journalId: String(id),
      journalTitle: targetNote?.title || "Untitled Reflection",
      entryDate: targetNote?.entry_date || null,
      entryCreatedAt: targetNote?.created_at || targetNote?.updated_at || null,
      actionSource,
    });
    setNotes((prev) => {
      const next = prev.filter((n) => n.id !== id);
      if (isDefaultArchiveQuery) {
        writeInstantCache("journal_notes", next.slice(0, JOURNAL_PAGE_SIZE));
      }
      return next;
    });
    loadedOffsetRef.current = Math.max(0, loadedOffsetRef.current - 1);
    setTotalCount((c) => {
      const nextCount = c !== null ? Math.max(0, c - 1) : c;
      if (nextCount !== null) {
        setHasMore(loadedOffsetRef.current < nextCount);
      }
      return nextCount;
    });
    setOverallTotalCount((c) => (c !== null ? Math.max(0, c - 1) : c));
    if (readingNote?.id === id) {
      closeReader();
    }
    if (editingId === id) {
      setIsComposing(false);
      setIsZenMode(false);
      resetComposer();
      syncBrowserHistory(null, null);
    }
    void fetchJournalStats();
    router.refresh();
  };
  const handleCancel = async () => {
    selectSoundscape("off");
    await clearDraft();
    resetComposer();
    setIsComposing(false);
    setIsZenMode(false);
    syncBrowserHistory(null, null);
  };

  const handleExportEntryMarkdown = (
    note: JournalEntry,
    actionSource = "card",
  ) => {
    logJournalAction({
      action: "download_md",
      journalId: String(note.id),
      journalTitle: note.title || "Untitled Reflection",
      entryDate: note.entry_date,
      entryCreatedAt: note.created_at || note.updated_at || null,
      actionSource,
      metadata: { format: "md" },
    });
    const plain = stripHtmlToText(note.content);
    const visibleTags = (note.tags || []).filter(
      (t: string) => !isInternalTag(t),
    );

    const md = `# ${note.title || "Untitled Reflection"}\n**Date:** ${note.entry_date}\n**Tags:** ${visibleTags.map((t: string) => `#${t}`).join(" ")}\n\n---\n\n${plain}\n`;
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `journal_${note.entry_date}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportAllAnthology = async (formatType: "md" | "json") => {
    if (exportingAll || (notes.length === 0 && !overallTotalCount)) return;
    setExportingAll(true);
    try {
      let allEntries: JournalEntry[] = notes;
      if (
        (hasMore ||
          (overallTotalCount !== null && overallTotalCount > notes.length)) &&
        activeUserId !== "local-user"
      ) {
        const { data } = await supabase
          .from("personal_notes")
          .select(JOURNAL_LIST_COLUMNS)
          .eq("user_id", activeUserId)
          .order("entry_date", { ascending: false })
          .order("created_at", { ascending: false });
        if (data && data.length > 0) {
          allEntries = data as JournalEntry[];
        }
      }
      if (allEntries.length === 0) return;
      logJournalAction({
        action: "export_anthology",
        journalTitle:
          formatType === "json"
            ? "Journal Anthology (JSON)"
            : "Complete Journal Book (.MD)",
        actionSource: "toolbar",
        metadata: { format: formatType, entry_count: allEntries.length },
      });
      if (formatType === "json") {
        const blob = new Blob([JSON.stringify(allEntries, null, 2)], {
          type: "application/json",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `moonday_journal_anthology_${format(new Date(), "yyyy-MM-dd")}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        return;
      }
      const anthologyMd = allEntries
        .map(
          (n) =>
            `# ${n.title || "Untitled"}\n*Date: ${n.entry_date}*\n\n${stripHtmlToText(n.content)}\n\n---\n`,
        )
        .join("\n");
      const blob = new Blob([anthologyMd], {
        type: "text/markdown;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `moonday_complete_journal_${format(new Date(), "yyyy-MM-dd")}.md`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } finally {
      setExportingAll(false);
    }
  };
  const handleCopyEntry = async (
    note: JournalEntry,
    actionSource = "card",
  ) => {
    const plain = `${note.title}\n(${note.entry_date})\n\n${stripHtmlToText(note.content)}`;
    try {
      await navigator.clipboard.writeText(plain);
      setCopiedId(note.id);
      setTimeout(() => setCopiedId(null), 2000);
      logJournalAction({
        action: "copy",
        journalId: String(note.id),
        journalTitle: note.title || "Untitled Reflection",
        entryDate: note.entry_date,
        entryCreatedAt: note.created_at || note.updated_at || null,
        actionSource,
      });
    } catch {}
  };

  const journalStats = useMemo(() => {
    const today = new Date();
    if (serverStats) {
      const wordsByDate = serverStats.words_by_date || {};
      const heatmapDays = Array.from({ length: 84 }).map((_, idx) => {
        const d = subDays(today, 83 - idx);
        const dateStr = format(d, "yyyy-MM-dd");
        const words = Number(wordsByDate[dateStr] || 0);
        return {
          dateStr,
          label: format(d, "MMM d, yyyy"),
          words,
        };
      });
      return {
        totalEntries: serverStats.total_entries,
        totalWords: serverStats.total_words,
        streak: serverStats.streak,
        starredCount: serverStats.starred_count,
        pinnedCount: serverStats.pinned_count,
        heatmapDays,
        auraCounts: serverStats.aura_counts || {},
      };
    }
    let totalWords = 0;
    const uniqueDates = new Set<string>();
    const wordsByDate: Record<string, number> = {};
    const auraCounts: Record<string, number> = {};
    notes.forEach((n) => {
      const w = getWordCount(n.content || "");
      totalWords += w;
      if (n.entry_date) {
        uniqueDates.add(n.entry_date);
        wordsByDate[n.entry_date] = (wordsByDate[n.entry_date] || 0) + w;
      }
      if (Array.isArray(n.tags)) {
        const mTag = n.tags.find((t: string) => t.startsWith("mood:"));
        if (mTag) {
          auraCounts[mTag] = (auraCounts[mTag] || 0) + 1;
        }
      }
    });
    const sortedDates = Array.from(uniqueDates).sort().reverse();
    let streak = 0;
    if (sortedDates.length > 0) {
      const daysSinceLatest = differenceInCalendarDays(
        today,
        safeParseDate(sortedDates[0]),
      );
      if (daysSinceLatest <= 2) {
        streak = 1;
        for (let i = 1; i < sortedDates.length; i++) {
          const diff = differenceInCalendarDays(
            safeParseDate(sortedDates[i - 1]),
            safeParseDate(sortedDates[i]),
          );
          if (diff <= 2) streak += 1;
          else break;
        }
      }
    }
    const heatmapDays = Array.from({ length: 84 }).map((_, idx) => {
      const d = subDays(today, 83 - idx);
      const dateStr = format(d, "yyyy-MM-dd");
      const words = wordsByDate[dateStr] || 0;
      return {
        dateStr,
        label: format(d, "MMM d, yyyy"),
        words,
      };
    });
    const starredCount = notes.filter((n) => Boolean(n.is_starred)).length;
    const pinnedCount = notes.filter((n) => Boolean(n.is_pinned)).length;
    return {
      totalEntries:
        overallTotalCount !== null
          ? overallTotalCount
          : totalCount !== null
            ? totalCount
            : notes.length,
      totalWords,
      streak,
      starredCount,
      pinnedCount,
      heatmapDays,
      auraCounts,
    };
  }, [notes, overallTotalCount, totalCount, serverStats]);
  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    if (selectedMonth !== "all") set.add(selectedMonth);
    if (serverStats?.available_months) {
      serverStats.available_months.forEach((m) => {
        if (m && m.length >= 7) set.add(m.slice(0, 7));
      });
    }
    notes.forEach((n) => {
      if (n.entry_date && n.entry_date.length >= 7) {
        set.add(n.entry_date.slice(0, 7));
      }
    });
    return Array.from(set).sort().reverse();
  }, [notes, selectedMonth, serverStats]);
  const allExistingTags = useMemo(() => {
    if (serverStats?.top_tags && serverStats.top_tags.length > 0) {
      return serverStats.top_tags;
    }
    const set = new Set<string>();
    notes.forEach((n) => {
      if (Array.isArray(n.tags)) {
        n.tags.forEach((t: string) => {
          if (t && t.trim() && !isInternalTag(t)) {
            set.add(t.trim());
          }
        });
      }
    });
    return Array.from(set).slice(0, 14);
  }, [notes, serverStats]);
  const processedNotes = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();

    const filtered = notes.filter((n) => {
      if (onlyStarred && !n.is_starred) return false;
      if (onlyPinned && !n.is_pinned) return false;
      if (selectedMonth !== "all" && !n.entry_date?.startsWith(selectedMonth)) {
        return false;
      }
      if (
        selectedAuraFilter !== "all" &&
        (!Array.isArray(n.tags) || !n.tags.includes(selectedAuraFilter))
      ) {
        return false;
      }
      if (lengthFilter !== "all") {
        const w = getWordCount(n.content || "");
        if (lengthFilter === "short" && w >= 100) return false;
        if (lengthFilter === "medium" && (w < 100 || w > 300)) return false;
        if (lengthFilter === "long" && w <= 300) return false;
      }
      if (!q) return true;

      const plainBody = stripHtmlToText(n.content || "").toLowerCase();
      const titleMatch = (n.title || "").toLowerCase().includes(q);
      const tagMatch =
        Array.isArray(n.tags) &&
        n.tags.some(
          (t: string) =>
            !STYLE_TAG_PREFIXES.some((prefix) => t.startsWith(prefix)) &&
            t.toLowerCase().includes(q),
        );
      return titleMatch || plainBody.includes(q) || tagMatch;
    });

    return [...filtered].sort((a, b) => {
      const aPinned = a.is_pinned ? 1 : 0;
      const bPinned = b.is_pinned ? 1 : 0;
      if (aPinned !== bPinned) return bPinned - aPinned;
      if (aPinned && bPinned) {
        const pinDiff = String(b.pinned_at || "").localeCompare(
          String(a.pinned_at || ""),
        );
        if (pinDiff !== 0) return pinDiff;
      }

      if (sortBy === "newest") {
        const dateDiff = (b.entry_date || "").localeCompare(a.entry_date || "");
        return dateDiff !== 0
          ? dateDiff
          : String(b.created_at || "").localeCompare(
              String(a.created_at || ""),
            );
      }
      if (sortBy === "oldest") {
        const dateDiff = (a.entry_date || "").localeCompare(b.entry_date || "");
        return dateDiff !== 0
          ? dateDiff
          : String(a.created_at || "").localeCompare(
              String(b.created_at || ""),
            );
      }
      if (sortBy === "longest") {
        return getWordCount(b.content || "") - getWordCount(a.content || "");
      }
      if (sortBy === "shortest") {
        return getWordCount(a.content || "") - getWordCount(b.content || "");
      }
      if (sortBy === "alphabetical") {
        return (a.title || "").localeCompare(b.title || "");
      }
      return 0;
    });
  }, [
    notes,
    searchTerm,
    selectedMonth,
    selectedAuraFilter,
    lengthFilter,
    sortBy,
    onlyStarred,
    onlyPinned,
  ]);
  const noteMetaMap = useMemo(() => {
    const map = new Map<
      string,
      {
        parsedDate: Date;
        words: number;
        readMins: number;
        isLongNote: boolean;
        moodObj: (typeof MOOD_AURAS)[number] | undefined;
        weatherObj: (typeof WEATHER_STAMPS)[number] | undefined;
        phaseObj: (typeof CYCLE_SEASONS)[number] | undefined;
        displayTags: string[];
        noteStyle: JournalStylePrefs;
        noteFontCss: string;
        noteFontSizePx: number;
      }
    >();
    for (const note of processedNotes) {
      const parsedDate = safeParseDate(note.entry_date);
      const plain = stripHtmlToText(note.content || "");
      const words = plain ? plain.split(/\s+/).filter(Boolean).length : 0;
      const readMins = getReadingTimeMinutes(words);
      const isLongNote = plain.length > 260;
      const noteTags = Array.isArray(note.tags) ? note.tags : [];
      const moodTag = noteTags.find((t: string) => t.startsWith("mood:"));
      const weatherTag = noteTags.find((t: string) => t.startsWith("weather:"));
      const phaseTag = noteTags.find((t: string) => t.startsWith("phase:"));
      const moodObj = MOOD_AURAS.find((m) => m.tag === moodTag);
      const weatherObj = WEATHER_STAMPS.find((w) => w.tag === weatherTag);
      const phaseObj = CYCLE_SEASONS.find((p) => p.tag === phaseTag);
      const displayTags = noteTags.filter((t: string) => !isInternalTag(t));
      const noteStyle = extractStyleFromTags(note.tags, DEFAULT_STYLE_PREFS);
      const noteFontCss = resolveFontCss(
        noteStyle.fontFamilyId,
        noteStyle.customFontName,
      );
      const noteFontSizePx = resolveFontSizePx(noteStyle.fontFamilyId, 16);
      map.set(note.id, {
        parsedDate,
        words,
        readMins,
        isLongNote,
        moodObj,
        weatherObj,
        phaseObj,
        displayTags,
        noteStyle,
        noteFontCss,
        noteFontSizePx,
      });
    }
    return map;
  }, [processedNotes]);
  const remainingCount =
    totalCount !== null ? Math.max(0, totalCount - notes.length) : null;
  const nextBatchSize =
    remainingCount !== null
      ? Math.min(JOURNAL_PAGE_SIZE, remainingCount)
      : JOURNAL_PAGE_SIZE;
  const readingNoteIndex = useMemo(() => {
    if (!readingNote) return -1;
    return processedNotes.findIndex((n) => n.id === readingNote.id);
  }, [processedNotes, readingNote]);
  const prevReadingNote =
    readingNoteIndex > 0 ? processedNotes[readingNoteIndex - 1] : null;
  const nextReadingNote =
    readingNoteIndex >= 0 && readingNoteIndex < processedNotes.length - 1
      ? processedNotes[readingNoteIndex + 1]
      : null;
  const toggleReaderSpeech = useCallback(() => {
    if (
      typeof window === "undefined" ||
      !("speechSynthesis" in window) ||
      !readingNote
    ) {
      return;
    }
    if (readerSpeaking) {
      window.speechSynthesis.cancel();
      setReaderSpeaking(false);
      return;
    }
    const plain = [
      readingNote.title || "",
      stripHtmlToText(readingNote.content || ""),
    ]
      .filter(Boolean)
      .join(". ");
    if (!plain.trim()) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(plain);
    utterance.rate = 0.94;
    utterance.onend = () => setReaderSpeaking(false);
    utterance.onerror = () => setReaderSpeaking(false);
    setReaderSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }, [readerSpeaking, readingNote]);
  const handleReaderScroll = useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      const el = e.currentTarget;
      const maxScroll = el.scrollHeight - el.clientHeight;
      if (maxScroll <= 8) {
        setReaderProgress(0);
        return;
      }
      const pct = Math.min(100, Math.max(0, (el.scrollTop / maxScroll) * 100));
      setReaderProgress(pct);
    },
    [],
  );
  useEffect(() => {
    if (!readingNote || typeof window === "undefined") return;
    const handleArrowNav = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === "ArrowLeft" && prevReadingNote) {
        e.preventDefault();
        openReader(prevReadingNote, { source: "reader_nav" });
      } else if (e.key === "ArrowRight" && nextReadingNote) {
        e.preventDefault();
        openReader(nextReadingNote, { source: "reader_nav" });
      }
    };
    window.addEventListener("keydown", handleArrowNav);
    return () => window.removeEventListener("keydown", handleArrowNav);
  }, [readingNote, prevReadingNote, nextReadingNote, openReader]);
  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);
  useEffect(() => {
    if (readingNote?.id) {
      readerScrollRef.current?.scrollTo({ top: 0 });
    }
  }, [readingNote?.id]);
  const readerMeta = useMemo(() => {
    if (!readingNote) return null;
    const parsedDate = safeParseDate(readingNote.entry_date);
    const words = getWordCount(readingNote.content || "");
    const mins = getReadingTimeMinutes(words);
    const prefs = extractStyleFromTags(readingNote.tags, DEFAULT_STYLE_PREFS);
    const fontCss = resolveFontCss(prefs.fontFamilyId, prefs.customFontName);
    const fontLabel =
      prefs.fontFamilyId === "custom" && prefs.customFontName
        ? prefs.customFontName
        : FONT_FAMILIES.find((f) => f.id === prefs.fontFamilyId)?.label ||
          "Literary Serif";
    const baseFontPx = resolveFontSizePx(prefs.fontFamilyId, prefs.fontSizePx);
    const fontSizePx = Math.max(
      14,
      Math.min(34, baseFontPx + readerFontOffset),
    );
    const linePx = Math.max(
      28,
      Math.round(fontSizePx * (Number(prefs.lineSpacing) || 1.8)),
    );
    const rTags = Array.isArray(readingNote.tags) ? readingNote.tags : [];
    const mood = MOOD_AURAS.find((m) => rTags.includes(m.tag));
    const phase = CYCLE_SEASONS.find((p) => rTags.includes(p.tag));
    const weather = WEATHER_STAMPS.find((w) => rTags.includes(w.tag));
    const energy = ENERGY_LEVELS.find((en) => rTags.includes(en.tag));
    const visibleTags = rTags.filter((t: string) => !isInternalTag(t));
    const hasStationeryPaper = prefs.paperStyle !== "blank";
    let stationerySurfaceStyle: React.CSSProperties = {};
    if (readerShowPaper && hasStationeryPaper) {
      if (prefs.paperStyle === "ruled") {
        stationerySurfaceStyle = {
          backgroundImage:
            "linear-gradient(to bottom, rgba(165, 95, 120, 0.16) 1px, transparent 1px)",
          backgroundSize: `100% ${linePx}px`,
          backgroundAttachment: "local",
        };
      } else if (prefs.paperStyle === "cornell") {
        stationerySurfaceStyle = {
          backgroundImage:
            "linear-gradient(to right, transparent 48px, rgba(217, 144, 168, 0.35) 48px, rgba(217, 144, 168, 0.35) 50px, transparent 50px), linear-gradient(to bottom, rgba(165, 95, 120, 0.16) 1px, transparent 1px)",
          backgroundSize: `100% 100%, 100% ${linePx}px`,
          backgroundAttachment: "local",
        };
      } else if (prefs.paperStyle === "dots") {
        stationerySurfaceStyle = {
          backgroundImage:
            "radial-gradient(circle, rgba(165, 95, 120, 0.28) 1.2px, transparent 1.2px)",
          backgroundSize: `${linePx}px ${linePx}px`,
          backgroundAttachment: "local",
        };
      } else if (prefs.paperStyle === "grid") {
        stationerySurfaceStyle = {
          backgroundImage:
            "linear-gradient(to right, rgba(165, 95, 120, 0.1) 1px, transparent 1px), linear-gradient(to bottom, rgba(165, 95, 120, 0.16) 1px, transparent 1px)",
          backgroundSize: `${linePx}px ${linePx}px`,
          backgroundAttachment: "local",
        };
      } else if (prefs.paperStyle === "linen") {
        stationerySurfaceStyle = {
          backgroundImage:
            "linear-gradient(to bottom, rgba(165, 95, 120, 0.14) 1px, transparent 1px), repeating-linear-gradient(45deg, transparent, transparent 11px, rgba(165, 95, 120, 0.05) 11px, rgba(165, 95, 120, 0.05) 12px)",
          backgroundSize: `100% ${linePx}px, auto`,
          backgroundAttachment: "local",
        };
      }
    }
    return {
      cleanContent: sanitizeReaderProseHtml(readingNote.content || ""),
      parsedDate,
      words,
      mins,
      prefs,
      fontCss,
      fontLabel,
      fontSizePx,
      mood,
      phase,
      weather,
      energy,
      visibleTags,
      hasStationeryPaper,
      stationerySurfaceStyle,
    };
  }, [readingNote, readerFontOffset, readerShowPaper]);



  const filteredTemplates = useMemo(() => {
    const q = templateSearch.toLowerCase().trim();
    return JOURNAL_TEMPLATES.filter((t) => {
      if (templateCategory !== "All" && t.category !== templateCategory) {
        return false;
      }
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.label.toLowerCase().includes(q) ||
        t.subtitle.toLowerCase().includes(q) ||
        t.tag.toLowerCase().includes(q)
      );
    });
  }, [templateCategory, templateSearch]);

  const activeMoodTag = tags.find((t) => t.startsWith("mood:"));
  const activeWeatherTag = tags.find((t) => t.startsWith("weather:"));
  const activePhaseTag = tags.find((t) => t.startsWith("phase:"));
  const activeEnergyTag = tags.find((t) => t.startsWith("energy:"));

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  return (
    <div className="animate-in fade-in duration-300 max-w-310 mx-auto pb-16 text-ink">
      <NetworkStatusBanner
        isOnline={isOnline}
        conflict={conflict}
        syncError={syncError}
        onKeepLocal={resolveKeepLocal}
        onKeepServer={resolveKeepServer}
      />

      {/* 1. SANCTUARY MASTHEAD */}

      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#a55f78] mb-1">
            <Feather className="w-3.5 h-3.5 text-[#d990a8]" />
            <span>Private Literary Sanctuary • Encrypted Reflections</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="inline-flex items-center gap-2.5 text-[26px] sm:text-[32px] font-extrabold text-ink tracking-tight leading-none">
              <span>Personal Journal Studio</span>
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#fff0f3] border border-[#f4c2c2] text-[#a55f78] shrink-0">
                <SanctuaryGlyph name="journal" className="w-5 h-5" />
              </span>
            </h2>
            {isComposing && (
              <SaveStatusBadge status={status} lastSavedAt={lastSavedAt} />
            )}
          </div>
          <p className="text-[13px] text-muted mt-1.5">
            An intimate, distraction-free writing studio with 54 guided
            templates, 6 stationery canvases, and custom MP3 soundscapes.
          </p>
        </div>

        {!isComposing && (
          <div className="flex flex-wrap items-center gap-2">
            {notes.length > 0 && (
              <button
                type="button"
                onClick={() => void handleMemoryLane()}
                title="Rediscover a random past reflection"
                className="flex items-center gap-1.5 px-3.5 py-2.5 bg-white border border-line hover:border-[#d990a8] text-muted hover:text-ink rounded-xl text-[12px] font-bold transition-all shadow-2xs cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5 text-[#a55f78]" />
                <span className="hidden sm:inline">Memory Lane</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowTemplateModal(true)}
              className="flex items-center gap-1.5 px-4 py-2.5 bg-white border border-line hover:border-[#d990a8] text-ink rounded-xl text-[12.5px] font-bold transition-all shadow-2xs cursor-pointer"
            >
              <BookMarked className="w-4 h-4 text-[#a55f78]" />
              <span>54 Templates</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const promptText =
                  SOUL_PROMPTS[promptIndex % SOUL_PROMPTS.length];
                setPromptIndex((prev) => prev + 1);
                const promptBlock = `<blockquote style="padding: 12px 16px; border-left: 4px solid #d990a8; background: rgba(217, 144, 168, 0.1); border-radius: 10px; margin: 10px 0;"><span style="display: block; font-size: 10px; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #a55f78; margin-bottom: 4px;">Reflection Prompt</span><em>${escapeHtml(promptText)}</em></blockquote><p><br></p>`;

                resetComposer();
                setContent(promptBlock);
                setEditorSyncKey((prev) => `prompt-new-${(Number(prev.split("-").pop()) || 0) + 1}`);
                setIsComposing(true);
                syncBrowserHistory(null, "new");
              }}
              className="flex items-center gap-1.5 px-4 py-2.5 bg-white border border-line hover:border-[#d990a8] text-[#a55f78] rounded-xl text-[12.5px] font-bold transition-all shadow-2xs cursor-pointer"
            >
              <Wand2 className="w-4 h-4 text-[#d990a8]" />
              <span>Write with Prompt</span>
            </button>

            <button
              type="button"
              onClick={() => {
                resetComposer();
                setIsComposing(true);
                syncBrowserHistory(null, "new");
              }}
              className="flex items-center gap-2 px-5 py-2.5 bg-[#d990a8] text-white rounded-xl text-[13px] font-bold hover:brightness-95 transition-all shadow-[0_6px_20px_-6px_rgba(217,144,168,0.65)] active:scale-[0.98] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New Reflection</span>
            </button>
          </div>
        )}
      </div>

      {/* 2. EXECUTIVE SANCTUARY TELEMETRY + 12-WEEK CONSISTENCY HEATMAP */}

      {!isComposing && (
        <div className="space-y-4 mb-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white border border-line rounded-2xl p-4 shadow-soft flex items-center justify-between">
              <div>
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-muted block">
                  Total Reflections
                </span>
                <span className="text-[26px] font-extrabold text-ink tabular-nums">
                  {journalStats.totalEntries}
                </span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[#fff0f3] border border-[#f4c2c2] flex items-center justify-center text-[#a55f78]">
                <BookOpen className="w-4 h-4" />
              </div>
            </div>

            <div className="bg-white border border-line rounded-2xl p-4 shadow-soft flex items-center justify-between">
              <div>
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-muted block">
                  Words Penned
                </span>
                <span className="text-[26px] font-extrabold text-ink tabular-nums">
                  {journalStats.totalWords.toLocaleString()}
                </span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[#fff0f3] border border-[#f4c2c2] flex items-center justify-center text-[#a55f78]">
                <FileText className="w-4 h-4" />
              </div>
            </div>

            <div className="bg-white border border-line rounded-2xl p-4 shadow-soft flex items-center justify-between">
              <div>
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-muted block">
                  Mindful Streak
                </span>
                <span className="text-[26px] font-extrabold text-ink tabular-nums">
                  {journalStats.streak}{" "}
                  <span className="text-[12px] font-bold text-muted">days</span>
                </span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[#fff0f3] border border-[#f4c2c2] flex items-center justify-center text-[#a55f78]">
                <Flame className="w-4 h-4" />
              </div>
            </div>

            <div className="bg-white border border-line rounded-2xl p-4 shadow-soft flex items-center justify-between">
              <div>
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-muted block">
                  Starred Memories
                </span>
                <span className="text-[26px] font-extrabold text-ink tabular-nums">
                  {journalStats.starredCount}
                </span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[#fff0f3] border border-[#f4c2c2] flex items-center justify-center text-[#a55f78]">
                <Star className="w-4 h-4" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 bg-white border border-line rounded-2xl p-4 shadow-soft flex flex-col justify-between">
              <div className="flex items-center justify-between mb-2.5">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#a55f78] block">
                    84-Day Writing Consistency Cadence
                  </span>
                  <span className="text-[11.5px] text-muted">
                    Each square represents a day of mindful reflection
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-[10px] font-bold text-muted">
                  <span>Rest</span>
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#fcf9fa] border border-line" />
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#d990a8]/50" />
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#d990a8]" />
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#a55f78]" />
                  <span>Deep</span>
                </div>
              </div>

              <div className="grid grid-cols-12 sm:grid-cols-28 gap-1.5 pt-1">
                {journalStats.heatmapDays.map((cell) => {
                  const intensityClass =
                    cell.words === 0
                      ? "bg-[#fcf9fa] border border-line/70"
                      : cell.words < 80
                        ? "bg-[#d990a8]/45 border border-[#d990a8]"
                        : cell.words < 200
                          ? "bg-[#d990a8] border border-[#d990a8]"
                          : "bg-[#a55f78] border border-[#a55f78]";
                  return (
                    <div
                      key={cell.dateStr}
                      title={`${cell.label}: ${cell.words} words`}
                      className={`h-3.5 rounded-xs transition-transform hover:scale-125 ${intensityClass}`}
                    />
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5 bg-white border border-line rounded-2xl p-4 shadow-soft flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#a55f78]">
                    Emotional Aura Spectrum
                  </span>
                  {selectedAuraFilter !== "all" && (
                    <button
                      type="button"
                      onClick={() => setSelectedAuraFilter("all")}
                      className="text-[10.5px] font-bold text-[#a55f78] underline cursor-pointer"
                    >
                      Clear Aura
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {MOOD_AURAS.map((aura) => {
                    const count = journalStats.auraCounts[aura.tag] || 0;
                    const isSelected = selectedAuraFilter === aura.tag;
                    return (
                      <button
                        key={aura.id}
                        type="button"
                        onClick={() =>
                          setSelectedAuraFilter(isSelected ? "all" : aura.tag)
                        }
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                          isSelected
                            ? "bg-[#a55f78] text-white border-[#a55f78]"
                            : "bg-[#fcf9fa] text-muted border-line hover:text-ink"
                        }`}
                      >
                        <SanctuaryGlyph
                          name={aura.glyph}
                          className="w-3.5 h-3.5"
                          color={isSelected ? "#ffffff" : aura.color}
                        />
                        <span>{aura.label}</span>
                        {count > 0 && (
                          <span className="opacity-75 tabular-nums">
                            ({count})
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 mt-3 border-t border-line/60">
                <span className="text-[11px] font-bold text-muted">
                  Anthology Backup:
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={exportingAll}
                    onClick={() => void handleExportAllAnthology("md")}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#fcf9fa] border border-line text-[11px] font-bold text-ink hover:border-[#d990a8] cursor-pointer"
                  >
                    <Download className="w-3 h-3 text-[#a55f78]" />
                    <span>Book .MD</span>
                  </button>
                  <button
                    type="button"
                    disabled={exportingAll}
                    onClick={() => void handleExportAllAnthology("json")}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#fcf9fa] border border-line text-[11px] font-bold text-ink hover:border-[#d990a8] cursor-pointer"
                  >
                    <FileJson className="w-3 h-3 text-[#a55f78]" />
                    <span>JSON</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3.WRITING COMPOSER */}

      {isComposing ? (
        <div
          className={
            isZenMode
              ? "fixed inset-0 z-80 bg-(--bg) overflow-y-auto p-4 sm:p-8 md:p-10 animate-in fade-in duration-200"
              : ""
          }
        >
          {isZenMode && (
            <div className="max-w-260 mx-auto mb-3">
              <NetworkStatusBanner
                isOnline={isOnline}
                conflict={conflict}
                syncError={syncError}
                onKeepLocal={resolveKeepLocal}
                onKeepServer={resolveKeepServer}
              />
            </div>
          )}
          <form
            onSubmit={handleSave}
            className={`bg-white border border-[#d990a8]/60 rounded-3xl p-5 sm:p-8 shadow-[0_16px_48px_-16px_rgba(165,95,120,0.18)] mb-8 animate-in fade-in duration-200 ${
              isZenMode ? "max-w-260 mx-auto" : ""
            }`}
          >
            {/* Header Bar */}

            <div className="flex flex-wrap justify-between items-center gap-3 pb-4 mb-4 border-b border-line/80">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#fff0f3] border border-[#f4c2c2] flex items-center justify-center text-[#a55f78]">
                  <Feather className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-[16px] font-extrabold text-ink leading-tight">
                    {editingId
                      ? "Refine Your Reflection"
                      : "New Sanctuary Reflection"}
                  </h3>
                  <p className="text-[11.5px] text-muted">
                    Encrypted &amp; autosaved locally on every keystroke
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={mp3InputRef}
                  type="file"
                  accept=".mp3,audio/*"
                  aria-label="Upload custom MP3 audio file"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      handleUploadCustomMp3(file);
                    }
                    e.currentTarget.value = "";
                  }}
                />

                {/* Ambient Soundscape + Play/Pause Toggle + Custom MP3 Bar */}

                <div className="inline-flex flex-wrap items-center gap-1.5 bg-[#fcf9fa] border border-line rounded-xl px-2.5 py-1 text-[11px] font-bold">
                  <Music
                    className={`w-3.5 h-3.5 ${
                      isPlaying
                        ? "text-[#d990a8] animate-pulse"
                        : "text-[#a55f78]"
                    }`}
                  />
                  <select
                    aria-label="Ambient Soundscape"
                    value={soundMode}
                    onChange={(e) =>
                      selectSoundscape(e.target.value as SoundscapeMode)
                    }
                    className="bg-transparent border-0 outline-none text-[11px] font-bold text-ink cursor-pointer max-w-38.75 truncate"
                  >
                    <option value="off">Ambience: Off</option>
                    <option value="rain">Soft Rain</option>
                    <option value="pink">Pink Noise</option>
                    <option value="zen432">432Hz Zen Drone</option>
                    {hasCustomAudio && (
                      <option value="custom">
                        MP3: {customTrackName || "Custom Track"}
                      </option>
                    )}
                  </select>

                  {soundMode !== "off" && (
                    <button
                      type="button"
                      onClick={togglePlayPause}
                      title={
                        isPlaying
                          ? "Pause music/ambience"
                          : "Play music/ambience"
                      }
                      className={`p-1 rounded-lg border transition-colors cursor-pointer ${
                        isPlaying
                          ? "bg-[#fff0f3] text-[#a55f78] border-[#f4c2c2]"
                          : "bg-white text-ink border-line"
                      }`}
                    >
                      {isPlaying ? (
                        <Pause className="w-3 h-3" />
                      ) : (
                        <Play className="w-3 h-3" />
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => mp3InputRef.current?.click()}
                    title="Upload your own MP3 or audio file from your device"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#fff0f3] border border-[#f4c2c2] text-[#a55f78] text-[10.5px] font-extrabold hover:brightness-95 transition-all cursor-pointer"
                  >
                    <Upload className="w-3 h-3" />
                    <span>{hasCustomAudio ? "Change MP3" : "Upload MP3"}</span>
                  </button>

                  {soundMode !== "off" && (
                    <input
                      type="range"
                      min={0.05}
                      max={1}
                      step={0.05}
                      value={volume}
                      onChange={(e) =>
                        handleVolumeChange(Number(e.target.value))
                      }
                      title={`Volume: ${Math.round(volume * 100)}%`}
                      aria-label="Soundscape Volume"
                      className="w-14 h-1 accent-[#d990a8] cursor-pointer"
                    />
                  )}
                </div>

                {/* Customizable Mindful Flow Timer */}

                <div className="relative inline-flex items-center gap-1.5 bg-[#fcf9fa] border border-line rounded-xl px-2.5 py-1 text-[11px] font-bold tabular-nums">
                  <Clock className="w-3.5 h-3.5 text-[#d990a8]" />
                  <button
                    type="button"
                    onClick={() => setShowTimerConfig((p) => !p)}
                    title="Click to customize flow timer duration"
                    className="text-ink hover:text-[#a55f78] underline decoration-dotted underline-offset-2 cursor-pointer font-extrabold"
                  >
                    {formatTimer(timerSeconds)}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTimerRunning((p) => !p)}
                    title={timerRunning ? "Pause timer" : "Start focus timer"}
                    className="p-0.5 rounded text-[#a55f78] hover:text-ink cursor-pointer"
                  >
                    {timerRunning ? (
                      <Pause className="w-3.5 h-3.5" />
                    ) : (
                      <Play className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      timerEndTimeRef.current = null;
                      timerCompletedLockRef.current = false;
                      setTimerRunning(false);
                      setTimerSeconds(customTimerMins * 60);
                    }}
                    title={`Reset to ${customTimerMins}m`}
                    className="p-0.5 rounded text-muted hover:text-ink cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowTimerConfig((p) => !p)}
                    className="px-1.5 py-0.5 rounded bg-white border border-line text-[10px] font-bold text-muted hover:text-ink cursor-pointer"
                  >
                    Set Time
                  </button>

                  {showTimerConfig && (
                    <div className="absolute right-0 top-full mt-2 z-50 w-64 p-3.5 rounded-2xl bg-white border border-line shadow-xl space-y-3 text-ink">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#a55f78]">
                          Custom Flow Timer
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowTimerConfig(false)}
                          className="text-muted hover:text-ink cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-5 gap-1">
                        {[5, 10, 15, 25, 45].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => applyCustomTimerMinutes(preset)}
                            className={`py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                              customTimerMins === preset
                                ? "bg-[#a55f78] text-white border-[#a55f78]"
                                : "bg-[#fcf9fa] text-muted border-line hover:text-ink"
                            }`}
                          >
                            {preset}m
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={1}
                          max={240}
                          value={customMinInput}
                          onChange={(e) => setCustomMinInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              applyCustomTimerMinutes(Number(customMinInput));
                            }
                          }}
                          placeholder="Minutes (1–240)"
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#fcf9fa] border border-line text-[12px] font-bold text-ink outline-none focus:border-[#d990a8]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            applyCustomTimerMinutes(Number(customMinInput))
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#d990a8] text-white text-[11px] font-bold cursor-pointer"
                        >
                          Apply
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 bg-[#fcf9fa] border border-line rounded-xl px-3 py-1 focus-within:border-[#d990a8]">
                  <CalendarIcon className="w-3.5 h-3.5 text-[#a55f78]" />
                  <input
                    type="date"
                    value={entryDate}
                    onChange={(e) => {
                      setEntryDate(e.target.value);
                      triggerAutosave(
                        generatePayload(title, content, tags),
                        false,
                      );
                    }}
                    required
                    aria-label="Journal entry date"
                    className="bg-transparent outline-none text-[12px] font-bold text-ink cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* COLLAPSIBLE DROPDOWNS */}

            {!isZenMode && (
              <div className="space-y-2.5 mb-4">
                {/* 1. Templates & Prompts Dropdown */}

                <StudioDropdown
                  title="Templates & Reflection Prompts"
                  subtitle="54 guided frameworks & deep prompt shuffler"
                  icon={BookMarked}
                  isOpen={openComposerPanels.templates}
                  onToggle={() =>
                    setOpenComposerPanels((p) => ({
                      ...p,
                      templates: !p.templates,
                    }))
                  }
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {JOURNAL_TEMPLATES.slice(0, 5).map((tpl) => (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => handleApplyTemplate(tpl)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-line hover:border-[#d990a8] text-[11px] font-bold text-ink hover:text-[#a55f78] transition-all cursor-pointer"
                        >
                          <SanctuaryGlyph
                            name={tpl.glyph}
                            className="w-3.5 h-3.5 text-[#a55f78]"
                          />
                          <span>{tpl.label}</span>
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setShowTemplateModal(true)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#fff0f3] border border-[#f4c2c2] text-[#a55f78] text-[11px] font-extrabold hover:brightness-95 transition-all cursor-pointer"
                      >
                        <BookMarked className="w-3 h-3" />
                        <span>All 54 Templates →</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleInsertSoulPrompt}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white border border-line hover:border-[#d990a8] text-[#a55f78] text-[11px] font-bold transition-all cursor-pointer"
                    >
                      <Wand2 className="w-3 h-3 text-[#d990a8]" />
                      <span>Shuffle Deep Prompt</span>
                    </button>
                  </div>
                </StudioDropdown>

                {/* 2. Mood Aura, Cycle Season, Weather & Energy Dropdown */}

                <StudioDropdown
                  title="Mood Aura, Cycle Season & Context"
                  subtitle="Tag emotional aura, inner season, weather & energy"
                  badge={
                    [
                      MOOD_AURAS.find((a) => a.tag === activeMoodTag)?.label,
                      CYCLE_SEASONS.find((s) => s.tag === activePhaseTag)
                        ?.label,
                      WEATHER_STAMPS.find((w) => w.tag === activeWeatherTag)
                        ?.label,
                      ENERGY_LEVELS.find((e) => e.tag === activeEnergyTag)
                        ?.label,
                    ]
                      .filter(Boolean)
                      .join(" • ") || undefined
                  }
                  icon={Sparkles}
                  isOpen={openComposerPanels.context}
                  onToggle={() =>
                    setOpenComposerPanels((p) => ({
                      ...p,
                      context: !p.context,
                    }))
                  }
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10.5px] font-bold uppercase tracking-wider text-muted w-24 shrink-0">
                        Mood Aura:
                      </span>
                      {MOOD_AURAS.map((aura) => {
                        const isSelected = activeMoodTag === aura.tag;
                        return (
                          <button
                            key={aura.id}
                            type="button"
                            onClick={() => togglePrefixTag("mood", aura.tag)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                              isSelected
                                ? "bg-[#a55f78] text-white border-[#a55f78]"
                                : "bg-white text-muted border-line hover:text-ink"
                            }`}
                          >
                            <SanctuaryGlyph
                              name={aura.glyph}
                              className="w-3.5 h-3.5"
                              color={isSelected ? "#ffffff" : aura.color}
                            />
                            <span>{aura.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line/60">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10.5px] font-bold uppercase tracking-wider text-muted mr-1">
                          Cycle Season:
                        </span>
                        {CYCLE_SEASONS.map((s) => {
                          const isSelected = activePhaseTag === s.tag;
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => togglePrefixTag("phase", s.tag)}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border transition-all cursor-pointer ${
                                isSelected
                                  ? "bg-[#a55f78] text-white border-[#a55f78]"
                                  : "bg-white text-muted border-line hover:text-ink"
                              }`}
                            >
                              <SanctuaryGlyph
                                name={s.glyph}
                                className="w-3.5 h-3.5"
                                color={isSelected ? "#ffffff" : "#a55f78"}
                              />
                              <span>{s.label}</span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {WEATHER_STAMPS.map((w) => {
                          const isSelected = activeWeatherTag === w.tag;
                          return (
                            <button
                              key={w.id}
                              type="button"
                              onClick={() => togglePrefixTag("weather", w.tag)}
                              title={w.label}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                                isSelected
                                  ? "bg-[#a55f78] text-white border-[#a55f78]"
                                  : "bg-white text-muted border-line hover:text-ink"
                              }`}
                            >
                              <SanctuaryGlyph
                                name={w.glyph}
                                className="w-3.5 h-3.5"
                                color={isSelected ? "#ffffff" : "#a55f78"}
                              />
                              <span>{w.label}</span>
                            </button>
                          );
                        })}

                        {ENERGY_LEVELS.map((en) => {
                          const isSelected = activeEnergyTag === en.tag;
                          return (
                            <button
                              key={en.id}
                              type="button"
                              onClick={() => togglePrefixTag("energy", en.tag)}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold border transition-all cursor-pointer ${
                                isSelected
                                  ? "bg-[#a55f78] text-white border-[#a55f78]"
                                  : "bg-white text-muted border-line hover:text-ink"
                              }`}
                            >
                              <SanctuaryGlyph
                                name={en.glyph}
                                className="w-3.5 h-3.5"
                                color={isSelected ? "#ffffff" : "#a55f78"}
                              />
                              <span>{en.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </StudioDropdown>
              </div>
            )}

            {/* Editorial Title Input */}

            <div className="mb-4">
              <input
                type="text"
                spellCheck={false}
                placeholder="Give your reflection an expressive title..."
                value={title}
                onChange={(e) => {
                  const nextTitle = e.target.value;
                  setTitle(nextTitle);
                  triggerAutosave(
                    generatePayload(nextTitle, content, tags),
                    false,
                  );
                }}
                style={{
                  fontFamily: resolveFontCss(fontFamilyId, customFontName),
                }}
                className="w-full px-4 py-3.5 bg-[#fcf9fa] border border-line rounded-2xl text-[18px] sm:text-[21px] font-extrabold text-ink placeholder:text-muted/55 outline-none focus:bg-white focus:border-[#d990a8] transition-colors tracking-tight"
              />
            </div>

            {/* Stationery Rich Text Editor */}

            <div className="mb-4">
              <RichTextEditor
                value={content}
                editorSyncKey={editorSyncKey}
                onChange={(html) => {
                  setContent(html);
                  triggerAutosave(generatePayload(title, html, tags), false);
                }}
                placeholder="Begin writing freely... Your font, paper canvas, and text formatting sync across all your devices."
                paperStyle={paperStyle}
                onPaperStyleChange={(p) =>
                  updateStylePreference({ paperStyle: p })
                }
                fontFamilyId={fontFamilyId}
                onFontFamilyChange={(id, customName) =>
                  updateStylePreference(
                    customName !== undefined
                      ? { fontFamilyId: id, customFontName: customName }
                      : { fontFamilyId: id },
                  )
                }
                customFontName={customFontName}
                fontSizePx={fontSizePx}
                onFontSizePxChange={(size) =>
                  updateStylePreference({ fontSizePx: size })
                }
                lineSpacing={lineSpacing}
                onLineSpacingChange={(sp) =>
                  updateStylePreference({ lineSpacing: sp })
                }
                marginWidth={marginWidth}
                onMarginWidthChange={(m) =>
                  updateStylePreference({ marginWidth: m })
                }
                wordGoal={wordGoal}
                onWordGoalChange={(g) => updateStylePreference({ wordGoal: g })}
                isZenMode={isZenMode}
                onToggleZenMode={() => setIsZenMode((p) => !p)}
                onOpenTemplateModal={() => setShowTemplateModal(true)}
              />
            </div>

            {/* 3. Collection Tags Dropdown */}

            {!isZenMode && (
              <div className="mb-5">
                <StudioDropdown
                  title="Collection Tags"
                  subtitle="Organize with #tags (press Enter to add)"
                  badge={
                    tags.filter((t) => !isInternalTag(t)).length > 0
                      ? `${tags.filter((t) => !isInternalTag(t)).length} tags`
                      : undefined
                  }
                  icon={Tag}
                  isOpen={openComposerPanels.tags}
                  onToggle={() =>
                    setOpenComposerPanels((p) => ({ ...p, tags: !p.tags }))
                  }
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {SUGGESTED_JOURNAL_TAGS.map((preset) => {
                        const active = tags.includes(preset);
                        return (
                          <button
                            key={preset}
                            type="button"
                            onClick={() =>
                              active
                                ? handleRemoveTag(preset)
                                : addTagValue(preset)
                            }
                            className={`text-[10.5px] font-bold px-2.5 py-0.5 rounded-full border transition-all cursor-pointer ${
                              active
                                ? "bg-[#a55f78] text-white border-[#a55f78]"
                                : "bg-white text-muted border-line hover:border-[#d990a8] hover:text-[#a55f78]"
                            }`}
                          >
                            +{preset}
                          </button>
                        );
                      })}
                    </div>

                    {tags.filter((t) => !isInternalTag(t)).length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {tags
                          .filter((t) => !isInternalTag(t))
                          .map((tag) => (
                            <span
                              key={tag}
                              className="inline-flex items-center gap-1.5 text-[11px] bg-[#fff0f3] text-[#a55f78] border border-[#f4c2c2] px-3 py-1 rounded-full font-bold"
                            >
                              #{tag}
                              <button
                                type="button"
                                onClick={() => handleRemoveTag(tag)}
                                className="text-[#a55f78] hover:text-red-500 transition-colors cursor-pointer"
                              >
                                ×
                              </button>
                            </span>
                          ))}
                      </div>
                    )}

                    <input
                      type="text"
                      placeholder="Add custom tag (e.g., healing, therapy, poetry)..."
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={handleAddTag}
                      className="w-full p-2.5 border border-line rounded-xl text-[12px] bg-white outline-none focus:border-[#d990a8] transition-colors"
                    />
                  </div>
                </StudioDropdown>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={handleCancel}
                className="sm:flex-1 py-3.5 bg-[#fcf9fa] border border-line text-muted hover:text-ink font-bold text-[13px] rounded-xl transition-all active:scale-[0.99] cursor-pointer"
              >
                Discard / Close
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="sm:flex-[2.4] flex items-center justify-center gap-2 py-3.5 bg-[#d990a8] text-white font-bold text-[13.5px] rounded-xl hover:brightness-95 transition-all shadow-[0_6px_20px_-6px_rgba(217,144,168,0.65)] active:scale-[0.99] cursor-pointer disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                <span>
                  {isSaving
                    ? "Saving..."
                    : editingId
                      ? "Update Journal Entry"
                      : "Save to Sanctuary"}
                </span>
              </button>
            </div>
          </form>
        </div>
      ) : (
        <>
          {/* 4. ARCHIVE COMMAND BAR */}

          <div className="bg-white border border-line rounded-2xl p-4 shadow-soft mb-6 space-y-3.5">
            <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
                <input
                  type="text"
                  placeholder="Search entries by title, keywords, feelings, or #tag..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-9 py-2.5 border border-line rounded-xl text-[13px] bg-[#fcf9fa] outline-none focus:bg-white focus:border-[#d990a8] transition-colors"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOnlyStarred((p) => !p)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[12px] font-bold border transition-all cursor-pointer ${
                    onlyStarred
                      ? "bg-[#fff0f3] text-[#a55f78] border-[#f4c2c2]"
                      : "bg-[#fcf9fa] text-muted border-line hover:text-ink"
                  }`}
                >
                  <Star
                    className={`w-3.5 h-3.5 ${
                      onlyStarred ? "fill-[#d990a8] text-[#d990a8]" : ""
                    }`}
                  />
                  <span>Starred</span>
                </button>

                <button
                  type="button"
                  onClick={() => setOnlyPinned((p) => !p)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[12px] font-bold border transition-all cursor-pointer ${
                    onlyPinned
                      ? "bg-[#fff0f3] text-[#a55f78] border-[#f4c2c2]"
                      : "bg-[#fcf9fa] text-muted border-line hover:text-ink"
                  }`}
                >
                  <Pin
                    className={`w-3.5 h-3.5 ${
                      onlyPinned ? "fill-[#a55f78] text-[#a55f78]" : ""
                    }`}
                  />
                  <span>
                    Pinned
                    {journalStats.pinnedCount > 0
                      ? ` (${journalStats.pinnedCount})`
                      : ""}
                  </span>
                </button>

                <div className="flex items-center gap-1.5 bg-[#fcf9fa] border border-line rounded-xl px-3 py-2 text-[12px] font-bold text-ink">
                  <FileText className="w-3.5 h-3.5 text-[#a55f78]" />
                  <select
                    aria-label="Filter by Length"
                    value={lengthFilter}
                    onChange={(e) =>
                      setLengthFilter(
                        e.target.value as "all" | "short" | "medium" | "long",
                      )
                    }
                    className="bg-transparent border-0 outline-none text-[12px] font-bold text-ink cursor-pointer"
                  >
                    <option value="all">Any Length</option>
                    <option value="short">Quick Notes (Under 100w)</option>
                    <option value="medium">Standard (100–300w)</option>
                    <option value="long">Deep Dives (300w+)</option>
                  </select>
                </div>

                {availableMonths.length > 0 && (
                  <div className="flex items-center gap-1.5 bg-[#fcf9fa] border border-line rounded-xl px-3 py-2 text-[12px] font-bold text-ink">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#a55f78]" />
                    <select
                      aria-label="Filter by Month"
                      value={selectedMonth}
                      onChange={(e) => setSelectedMonth(e.target.value)}
                      className="bg-transparent border-0 outline-none text-[12px] font-bold text-ink cursor-pointer"
                    >
                      <option value="all">All Dates</option>
                      {availableMonths.map((m) => (
                        <option key={m} value={m}>
                          {format(parseISO(`${m}-01`), "MMMM yyyy")}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="flex items-center gap-1.5 bg-[#fcf9fa] border border-line rounded-xl px-3 py-2 text-[12px] font-bold text-ink">
                  <ArrowUpDown className="w-3.5 h-3.5 text-[#a55f78]" />
                  <select
                    aria-label="Sort Journal Entries"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOption)}
                    className="bg-transparent border-0 outline-none text-[12px] font-bold text-ink cursor-pointer"
                  >
                    <option value="newest">Newest First</option>
                    <option value="oldest">Oldest First</option>
                    <option value="longest">Longest Reads</option>
                    <option value="shortest">Shortest First</option>
                    <option value="alphabetical">Title (A–Z)</option>
                  </select>
                </div>

                <div className="inline-flex bg-[#fcf9fa] border border-line rounded-xl p-1">
                  <button
                    type="button"
                    onClick={() => setViewMode("timeline")}
                    title="Editorial Timeline View"
                    className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                      viewMode === "timeline"
                        ? "bg-[#fff0f3] text-[#a55f78] border border-[#f4c2c2]"
                        : "text-muted hover:text-ink"
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("bento")}
                    title="2-Column Magazine Grid"
                    className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                      viewMode === "bento"
                        ? "bg-[#fff0f3] text-[#a55f78] border border-[#f4c2c2]"
                        : "text-muted hover:text-ink"
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("gallery")}
                    title="3-Column Moodboard Gallery"
                    className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                      viewMode === "gallery"
                        ? "bg-[#fff0f3] text-[#a55f78] border border-[#f4c2c2]"
                        : "text-muted hover:text-ink"
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("compact")}
                    title="Compact Index List"
                    className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                      viewMode === "compact"
                        ? "bg-[#fff0f3] text-[#a55f78] border border-[#f4c2c2]"
                        : "text-muted hover:text-ink"
                    }`}
                  >
                    <Rows3 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {allExistingTags.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pt-1 pb-0.5">
                <span className="text-[11px] font-bold text-muted shrink-0 mr-1">
                  Topics:
                </span>
                {allExistingTags.map((t) => {
                  const isSelected =
                    searchTerm.toLowerCase() === t.toLowerCase();
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setSearchTerm(isSelected ? "" : t)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 border transition-all cursor-pointer ${
                        isSelected
                          ? "bg-[#a55f78] text-white border-[#a55f78]"
                          : "bg-[#fcf9fa] text-muted border-line hover:border-[#d990a8] hover:text-[#a55f78]"
                      }`}
                    >
                      #{t}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 5. JOURNAL ARCHIVE COLLECTION */}

          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-36 bg-white border border-line rounded-2xl animate-pulse"
                />
              ))}
            </div>
          ) : processedNotes.length > 0 ? (
            <>
            <div
              className={
                viewMode === "bento"
                  ? "grid grid-cols-1 md:grid-cols-2 gap-4"
                  : viewMode === "gallery"
                    ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
                    : viewMode === "compact"
                      ? "space-y-2"
                      : "space-y-4"
              }
            >
              {processedNotes.map((note) => {
                const meta = noteMetaMap.get(note.id);
                if (!meta) return null;
                const {
                  parsedDate,
                  words,
                  readMins,
                  isLongNote,
                  moodObj,
                  weatherObj,
                  phaseObj,
                  displayTags,
                  noteStyle,
                  noteFontCss,
                  noteFontSizePx,
                } = meta;
                const isExpanded = Boolean(expandedNoteIds[note.id]);
                const isStarred = Boolean(starredIds[note.id]);
                const isPinned = Boolean(pinnedIds[note.id]);
                if (viewMode === "compact") {
                  return (
                    <div
                      key={note.id}
                      style={{
                        contentVisibility: "auto",
                        containIntrinsicSize: "auto 56px",
                      }}
                      className="bg-white border border-line hover:border-[#d990a8] rounded-xl px-4 py-3 shadow-2xs flex flex-wrap items-center justify-between gap-3 transition-all"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => togglePinEntry(note, "compact")}
                          title="Pin to top"
                          className="text-muted hover:text-[#a55f78] cursor-pointer shrink-0"
                        >
                          <Pin
                            className={`w-3.5 h-3.5 ${
                              isPinned ? "fill-[#a55f78] text-[#a55f78]" : ""
                            }`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleStarEntry(note, "compact")}
                          aria-label="Star entry"
                          className="text-muted hover:text-[#d990a8] cursor-pointer shrink-0"
                        >
                          <Star
                            className={`w-4 h-4 ${
                              isStarred ? "fill-[#d990a8] text-[#d990a8]" : ""
                            }`}
                          />
                        </button>
                        <span className="text-[11.5px] font-bold text-[#a55f78] tabular-nums shrink-0 w-24">
                          {format(parsedDate, "MMM dd, yyyy")}
                        </span>
                        <a
                          href={buildJournalEntryHref(note, "read")}
                          onClick={(e) => {
                            if (
                              e.metaKey ||
                              e.ctrlKey ||
                              e.shiftKey ||
                              e.altKey
                            ) {
                              return;
                            }
                            e.preventDefault();
                            openReader(note, { source: "compact_title" });
                          }}
                          className="text-[14px] font-bold text-ink hover:text-[#a55f78] truncate text-left cursor-pointer"
                        >
                          {note.title || "Untitled Reflection"}
                        </a>
                        {moodObj && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#fcf9fa] border border-line text-muted shrink-0">
                            <SanctuaryGlyph
                              name={moodObj.glyph}
                              className="w-3 h-3"
                              color={moodObj.color}
                            />
                            <span>{moodObj.label}</span>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] font-semibold text-muted tabular-nums">
                          {words}w • {readMins}m
                        </span>
                        <a
                          href={buildJournalEntryHref(note, "read")}
                          onClick={(e) => {
                            if (
                              e.metaKey ||
                              e.ctrlKey ||
                              e.shiftKey ||
                              e.altKey
                            ) {
                              return;
                            }
                            e.preventDefault();
                            openReader(note, { source: "compact_read" });
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#fcf9fa] border border-line text-[11px] font-bold text-muted hover:text-ink cursor-pointer"
                        >
                          Read
                        </a>
                        <button
                          type="button"
                          onClick={() => openEditor(note, { source: "compact" })}
                          className="px-2.5 py-1 rounded-lg bg-[#fcf9fa] border border-line text-[11px] font-bold text-[#a55f78] cursor-pointer"
                        >
                          Edit
                        </button>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={note.id}
                    style={{
                      contentVisibility: "auto",
                      containIntrinsicSize: "auto 240px",
                    }}
                    className={`bg-white border rounded-2xl p-5 sm:p-6 shadow-soft hover:border-[#d990a8]/70 hover:shadow-[0_10px_32px_-14px_rgba(165,95,120,0.16)] transition-all flex flex-col justify-between group ${
                      isPinned ? "border-[#d990a8]" : "border-line"
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-4 mb-3.5">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-12 h-12 rounded-xl bg-[#fff0f3] border border-[#f4c2c2] flex flex-col items-center justify-center shrink-0">
                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#a55f78] leading-none">
                              {format(parsedDate, "MMM")}
                            </span>
                            <span className="text-[16px] font-extrabold text-ink leading-tight mt-0.5 tabular-nums">
                              {format(parsedDate, "dd")}
                            </span>
                          </div>

                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {isPinned && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-extrabold uppercase bg-[#fff0f3] text-[#a55f78] border border-[#f4c2c2]">
                                  Pinned
                                </span>
                              )}
                              <a
                                href={buildJournalEntryHref(note, "read")}
                                onClick={(e) => {
                                  if (
                                    e.metaKey ||
                                    e.ctrlKey ||
                                    e.shiftKey ||
                                    e.altKey
                                  ) {
                                    return;
                                  }
                                  e.preventDefault();
                                  openReader(note, { source: "card_title" });
                                }}
                                className="text-[16px] sm:text-[17px] font-extrabold text-ink hover:text-[#a55f78] tracking-tight truncate text-left cursor-pointer transition-colors"
                              >
                                {note.title || "Untitled Reflection"}
                              </a>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-muted font-medium mt-0.5 tabular-nums">
                              <span className="text-[#a55f78] font-semibold">
                                {format(parsedDate, "EEEE, MMMM d, yyyy")}
                              </span>
                              <span>•</span>
                              <span>{words} words</span>
                              <span>•</span>
                              <span>~{readMins} min read</span>
                            </div>

                            {(moodObj || weatherObj || phaseObj) && (
                              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                                {moodObj && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#fcf9fa] border border-line text-muted">
                                    <SanctuaryGlyph
                                      name={moodObj.glyph}
                                      className="w-3 h-3"
                                      color={moodObj.color}
                                    />
                                    <span>{moodObj.label}</span>
                                  </span>
                                )}
                                {phaseObj && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#fcf9fa] border border-line text-muted">
                                    <SanctuaryGlyph
                                      name={phaseObj.glyph}
                                      className="w-3 h-3"
                                      color="#a55f78"
                                    />
                                    <span>{phaseObj.label}</span>
                                  </span>
                                )}
                                {weatherObj && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#fcf9fa] border border-line text-muted">
                                    <SanctuaryGlyph
                                      name={weatherObj.glyph}
                                      className="w-3 h-3"
                                      color="#a55f78"
                                    />
                                    <span>{weatherObj.label}</span>
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => togglePinEntry(note, "card")}
                            title={isPinned ? "Unpin entry" : "Pin to top"}
                            className="p-2 rounded-lg bg-[#fcf9fa] border border-line text-muted hover:text-[#a55f78] transition-colors cursor-pointer"
                          >
                            <Pin
                              className={`w-3.5 h-3.5 ${
                                isPinned ? "fill-[#a55f78] text-[#a55f78]" : ""
                              }`}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleStarEntry(note, "card")}
                            title={
                              isStarred ? "Remove star" : "Star reflection"
                            }
                            className="p-2 rounded-lg bg-[#fcf9fa] border border-line text-muted hover:text-[#d990a8] transition-colors cursor-pointer"
                          >
                            <Star
                              className={`w-3.5 h-3.5 ${
                                isStarred ? "fill-[#d990a8] text-[#d990a8]" : ""
                              }`}
                            />
                          </button>
                          <a
                            href={buildJournalEntryHref(note, "read")}
                            onClick={(e) => {
                              if (
                                e.metaKey ||
                                e.ctrlKey ||
                                e.shiftKey ||
                                e.altKey
                              ) {
                                return;
                              }
                              e.preventDefault();
                              openReader(note, { source: "eye_icon" });
                            }}
                            title="Open in Sanctuary Reader"
                            className="p-2 rounded-lg bg-[#fcf9fa] border border-line text-muted hover:text-ink transition-colors cursor-pointer inline-flex items-center justify-center"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </a>
                          <button
                            type="button"
                            onClick={() => openEditor(note, { source: "card" })}
                            className="inline-flex items-center gap-1 text-[11.5px] text-ink hover:text-[#a55f78] hover:border-[#d990a8] font-bold bg-[#fcf9fa] px-2.5 py-1.5 rounded-lg border border-line transition-colors cursor-pointer"
                          >
                            <PenLine className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(note.id, "card")}
                            aria-label="Delete entry"
                            className="text-red-400 hover:text-red-600 hover:bg-red-50 font-bold bg-[#fcf9fa] p-2 rounded-lg border border-line hover:border-red-200 flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div
                        dangerouslySetInnerHTML={{ __html: note.content }}
                        style={{
                          fontFamily: noteFontCss,
                          fontSize: `${noteFontSizePx}px`,
                          lineHeight: noteStyle.lineSpacing,
                        }}
                        className={`text-ink/90 mb-3 overflow-hidden wrap-break-word [&_hr]:my-3 [&_hr]:border-line [&_b]:font-bold [&_strong]:font-bold [&_i]:italic [&_em]:italic [&_u]:underline [&_s]:line-through [&_strike]:line-through [&_a]:text-[#d990a8] [&_a]:underline [&_ul]:list-disc [&_ul]:ml-5 [&_ol]:list-decimal [&_ol]:ml-5 [&_blockquote]:border-l-3 [&_blockquote]:border-[#d990a8] [&_blockquote]:pl-3 [&_blockquote]:italic ${
                          !isExpanded ? "line-clamp-3" : ""
                        }`}
                      />

                      {isLongNote && (
                        <div className="flex items-center gap-3 mb-3">
                          <button
                            type="button"
                            onClick={() => {
                              const nextExpanded = !isExpanded;
                              setExpandedNoteIds((prev) => ({
                                ...prev,
                                [note.id]: nextExpanded,
                              }));
                              logJournalAction({
                                action: nextExpanded
                                  ? "expand_inline"
                                  : "collapse_inline",
                                journalId: String(note.id),
                                journalTitle:
                                  note.title || "Untitled Reflection",
                                entryDate: note.entry_date,
                                entryCreatedAt:
                                  note.created_at || note.updated_at || null,
                                actionSource: "card",
                              });
                            }}
                            className="text-[12px] font-bold text-[#a55f78] hover:underline cursor-pointer"
                          >
                            {isExpanded ? "Collapse preview" : "Expand inline"}
                          </button>
                          <span className="text-muted text-xs">•</span>
                          <a
                            href={buildJournalEntryHref(note, "read")}
                            onClick={(e) => {
                              if (
                                e.metaKey ||
                                e.ctrlKey ||
                                e.shiftKey ||
                                e.altKey
                              ) {
                                return;
                              }
                              e.preventDefault();
                              openReader(note, { source: "expand_link" });
                            }}
                            className="text-[12px] font-bold text-muted hover:text-ink cursor-pointer"
                          >
                            Open Sanctuary Reader →
                          </a>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-line/60">
                      <div className="flex flex-wrap gap-1.5">
                        {displayTags.length > 0 ? (
                          displayTags.map((tag: string) => (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => setSearchTerm(tag)}
                              className="text-[11px] font-bold bg-[#fcf9fa] hover:bg-[#fff0f3] text-muted hover:text-[#a55f78] px-2.5 py-0.5 rounded-full border border-line hover:border-[#f4c2c2] transition-colors cursor-pointer"
                            >
                              #{tag}
                            </button>
                          ))
                        ) : (
                          <span className="text-[11px] text-muted/60">
                            Private entry
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopyEntry(note, "card")}
                          title="Copy text"
                          className="p-1.5 rounded-lg text-muted hover:text-ink cursor-pointer"
                        >
                          {copiedId === note.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExportEntryMarkdown(note, "card")}
                          title="Export as Markdown (.md)"
                          className="p-1.5 rounded-lg text-muted hover:text-ink cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            {/* PAGINATION FOOTER — STRICTLY 10 MORE PER CLICK */}
            <div className="mt-6 flex flex-col items-center justify-center gap-2.5">
              <p className="text-[11.5px] font-semibold text-muted tabular-nums">
                {totalCount !== null
                  ? `Showing ${processedNotes.length} of ${totalCount} ${totalCount === 1 ? "journal" : "journals"}`
                  : `Showing ${processedNotes.length} ${processedNotes.length === 1 ? "journal" : "journals"}`}
              </p>
              {hasMore ? (
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => void handleLoadMore()}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-white border border-[#d990a8]/80 hover:border-[#a55f78] hover:bg-[#fff8fa] text-[#a55f78] text-[13px] font-extrabold shadow-soft transition-all active:scale-[0.98] disabled:opacity-60 disabled:cursor-wait cursor-pointer"
                >
                  {loadingMore ? (
                    <>
                      <span
                        className="w-3.5 h-3.5 rounded-full border-2 border-[#d990a8]/35 border-t-[#a55f78] animate-spin"
                        aria-hidden="true"
                      />
                      <span>Loading {nextBatchSize} more journals...</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-4 h-4" />
                      <span>
                        Load {nextBatchSize} More{" "}
                        {nextBatchSize === 1 ? "Journal" : "Journals"}
                      </span>
                    </>
                  )}
                </button>
              ) : (
                notes.length >= JOURNAL_PAGE_SIZE && (
                  <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted/70">
                    All reflections loaded
                  </span>
                )
              )}
            </div>
            </>
          ) : (
            <div className="text-center py-16 px-6 bg-white border border-line rounded-3xl shadow-soft">
              <div className="w-12 h-12 rounded-2xl bg-[#fff0f3] border border-[#f4c2c2] text-[#a55f78] flex items-center justify-center mx-auto mb-3">
                <BookOpen className="w-5 h-5" />
              </div>
              <h3 className="text-[16px] font-extrabold text-ink mb-1">
                {searchTerm ||
                onlyStarred ||
                onlyPinned ||
                selectedMonth !== "all" ||
                selectedAuraFilter !== "all"
                  ? "No matching reflections found"
                  : "Your literary sanctuary awaits"}
              </h3>
              <p className="text-[13px] text-muted max-w-95 mx-auto mb-5">
                {searchTerm ||
                onlyStarred ||
                onlyPinned ||
                selectedMonth !== "all" ||
                selectedAuraFilter !== "all"
                  ? "Try clearing your active filters or searching for a different keyword."
                  : "Choose from 54 guided templates, shuffle a deep prompt, or write freely on 6 stationery canvases."}
              </p>
              <div className="flex items-center justify-center gap-2.5">
                {(searchTerm ||
                  onlyStarred ||
                  onlyPinned ||
                  selectedMonth !== "all" ||
                  selectedAuraFilter !== "all") && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm("");
                      setOnlyStarred(false);
                      setOnlyPinned(false);
                      setSelectedMonth("all");
                      setSelectedAuraFilter("all");
                      setLengthFilter("all");
                    }}
                    className="px-4 py-2 rounded-xl bg-[#fff0f3] border border-[#f4c2c2] text-[#a55f78] text-[12px] font-bold cursor-pointer"
                  >
                    Reset Archive Filters
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowTemplateModal(true)}
                  className="px-4 py-2 rounded-xl bg-[#d990a8] text-white text-[12px] font-bold cursor-pointer"
                >
                  Explore 54 Writing Templates
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* 6.TEMPLATE LIBRARY MODAL */}

      {showTemplateModal && (
        <div className="fixed inset-0 z-95 flex items-center justify-center p-4 sm:p-6">
          <div
            onClick={() => setShowTemplateModal(false)}
            className="absolute inset-0 bg-ink/40 backdrop-blur-xs animate-in fade-in duration-200"
          />
          <div className="relative bg-white border border-line rounded-3xl max-w-245 w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200 text-ink">
            <div className="p-5 sm:p-6 border-b border-line flex items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#a55f78] mb-1">
                  <Sparkles className="w-3.5 h-3.5 text-[#d990a8]" />
                  <span>54 Curated Journaling Frameworks</span>
                </div>
                <h2 className="text-[20px] sm:text-[24px] font-extrabold text-ink tracking-tight">
                  Sanctuary Template Library
                </h2>
                <p className="text-[12.5px] text-muted mt-0.5">
                  Select any template to pre-fill your reflection with guided
                  prompts and structure.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTemplateModal(false)}
                className="w-9 h-9 rounded-full bg-[#fcf9fa] border border-line flex items-center justify-center text-muted hover:text-ink cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 sm:px-6 py-3.5 bg-[#fcf9fa] border-b border-line space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={templateSearch}
                  onChange={(e) => setTemplateSearch(e.target.value)}
                  placeholder="Search 54 templates (e.g., luteal, anxiety, gratitude, unsent letter, CBT, dream)..."
                  className="w-full pl-10 pr-4 py-2 bg-white border border-line rounded-xl text-[12.5px] text-ink outline-none focus:border-[#d990a8]"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {(
                  [
                    "All",
                    "Gratitude & Daily",
                    "Cycle & Somatic",
                    "Emotional & Shadow",
                    "CBT & Clarity",
                    "Goals & Vision",
                    "Letters & Creative",
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setTemplateCategory(cat)}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold shrink-0 border transition-all cursor-pointer ${
                      templateCategory === cat
                        ? "bg-[#a55f78] text-white border-[#a55f78]"
                        : "bg-white text-muted border-line hover:text-ink"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredTemplates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleApplyTemplate(tpl)}
                  className="text-left p-4 rounded-2xl bg-[#fcf9fa] border border-line hover:border-[#d990a8] hover:bg-white transition-all flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#a55f78]">
                        <SanctuaryGlyph
                          name={tpl.glyph}
                          className="w-3.5 h-3.5 text-[#a55f78]"
                        />
                        <span>{tpl.category}</span>
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#fff0f3] text-[#a55f78] border border-[#f4c2c2]">
                        #{tpl.tag}
                      </span>
                    </div>
                    <h4 className="text-[14px] font-extrabold text-ink group-hover:text-[#a55f78] transition-colors mb-1">
                      {tpl.label} — {tpl.title}
                    </h4>
                    <p className="text-[11.5px] text-muted leading-relaxed">
                      {tpl.subtitle}
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-line/60 text-[11px] font-bold text-[#a55f78] flex items-center justify-between">
                    <span>Use Template</span>
                    <span>→</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 7. SANCTUARY READER MODAL — EDITORIAL FOLIO EDITION */}
      {readingNote && readerMeta && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Sanctuary Reader: ${readingNote.title || "Untitled Reflection"}`}
          className="fixed inset-0 z-90 flex items-center justify-center p-2.5 sm:p-6 md:p-8"
        >
          {/* Atmospheric Backdrop */}
          <div
            onClick={() => closeReader()}
            className="absolute inset-0 bg-ink/55 backdrop-blur-md animate-in fade-in duration-250"
          />
          {/* Luxury Editorial Folio Container */}
          <div
            className={`relative bg-white border border-line rounded-3xl w-full ${
              readerWide ? "max-w-5xl" : "max-w-3xl"
            } max-h-[92vh] flex flex-col overflow-hidden shadow-[0_32px_90px_-20px_rgba(32,16,24,0.45),0_0_0_1px_rgba(217,144,168,0.14)] animate-in zoom-in-95 fade-in duration-250 transition-[max-width] text-ink`}
          >
            {/* Reading Progress Hairline */}
            <div className="h-0.75 w-full bg-white shrink-0 overflow-hidden">
              <div
                className="h-full bg-linear-to-r from-[#d990a8] via-[#a55f78] to-[#d990a8] transition-[width] duration-150 ease-out"
                style={{ width: `${readerProgress}%` }}
              />
            </div>
            {/* Sticky Top Utility Chrome */}
            <div className="px-4 sm:px-6 py-3 bg-white border-b border-line/80 flex flex-wrap items-center justify-between gap-2 shrink-0">
              {/* Left: Page-Flip Controls & Folio Counter */}
              <div className="flex items-center gap-1.5">
                <div className="inline-flex items-center rounded-xl bg-white border border-line p-0.5 shadow-2xs">
                  <button
                    type="button"
                    disabled={!prevReadingNote}
                    onClick={() =>
                      prevReadingNote &&
                      openReader(prevReadingNote, { source: "reader_nav" })
                    }
                    title={
                      prevReadingNote
                        ? `Previous: ${prevReadingNote.title || "Untitled"} (←)`
                        : "First entry"
                    }
                    className="p-1.5 rounded-lg text-muted hover:text-[#a55f78] hover:bg-[#fff0f3] disabled:opacity-30 transition-colors cursor-pointer disabled:cursor-default"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-2 text-[11px] font-bold text-muted tabular-nums select-none">
                    {readingNoteIndex >= 0
                      ? `${readingNoteIndex + 1} / ${processedNotes.length}`
                      : "Folio"}
                  </span>
                  <button
                    type="button"
                    disabled={!nextReadingNote}
                    onClick={() =>
                      nextReadingNote &&
                      openReader(nextReadingNote, { source: "reader_nav" })
                    }
                    title={
                      nextReadingNote
                        ? `Next: ${nextReadingNote.title || "Untitled"} (→)`
                        : "Last entry"
                    }
                    className="p-1.5 rounded-lg text-muted hover:text-[#a55f78] hover:bg-[#fff0f3] disabled:opacity-30 transition-colors cursor-pointer disabled:cursor-default"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                {readingNote.is_pinned && (
                  <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-[#fff0f3] text-[#a55f78] border border-[#f4c2c2]">
                    <Pin className="w-2.5 h-2.5 fill-[#a55f78]" />
                    <span>Pinned</span>
                  </span>
                )}
              </div>
              {/* Right: Reader Studio Controls */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleReaderSpeech}
                  title={readerSpeaking ? "Stop reading aloud" : "Listen to reflection"}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                    readerSpeaking
                      ? "bg-[#a55f78] text-white border-[#a55f78]"
                      : "bg-white text-muted border-line hover:text-[#a55f78] hover:border-[#d990a8]"
                  }`}
                >
                  {readerSpeaking ? (
                    <>
                      <VolumeX className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Stop</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5 text-[#a55f78]" />
                      <span className="hidden sm:inline">Listen</span>
                    </>
                  )}
                </button>
                <div
                  className="inline-flex items-center rounded-xl bg-white border border-line px-1 py-0.5"
                  title="Adjust reader text size"
                >
                  <button
                    type="button"
                    onClick={() => setReaderFontOffset((v) => Math.max(-4, v - 2))}
                    className="px-1.5 py-1 rounded-lg text-[10.5px] font-extrabold text-muted hover:text-ink hover:bg-[#fcf9fa] cursor-pointer"
                  >
                    A-
                  </button>
                  <span className="w-px h-3 bg-line" />
                  <button
                    type="button"
                    onClick={() => setReaderFontOffset((v) => Math.min(8, v + 2))}
                    className="px-1.5 py-1 rounded-lg text-[10.5px] font-extrabold text-muted hover:text-ink hover:bg-[#fcf9fa] cursor-pointer"
                  >
                    A+
                  </button>
                </div>
                {readerMeta.hasStationeryPaper && (
                  <button
                    type="button"
                    onClick={() => setReaderShowPaper((p) => !p)}
                    title="Toggle original stationery paper lines"
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                      readerShowPaper
                        ? "bg-[#fff0f3] text-[#a55f78] border-[#f4c2c2]"
                        : "bg-white text-muted border-line hover:text-ink"
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span className="hidden md:inline">Paper</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setReaderWide((p) => !p)}
                  title={readerWide ? "Standard book measure" : "Wide folio view"}
                  className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-xl bg-white border border-line text-muted hover:text-ink hover:border-[#d990a8] transition-colors cursor-pointer"
                >
                  {readerWide ? (
                    <Minimize2 className="w-3.5 h-3.5" />
                  ) : (
                    <Maximize2 className="w-3.5 h-3.5" />
                  )}
                </button>
                <span className="w-px h-4 bg-line mx-0.5 hidden sm:inline-block" />
                <button
                  type="button"
                  onClick={() => togglePinEntry(readingNote, "reader")}
                  title={readingNote.is_pinned ? "Unpin entry" : "Pin to top"}
                  className={`w-8 h-8 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                    readingNote.is_pinned
                      ? "bg-[#fff0f3] border-[#f4c2c2] text-[#a55f78]"
                      : "bg-white border-line text-muted hover:text-[#a55f78]"
                  }`}
                >
                  <Pin
                    className={`w-3.5 h-3.5 ${
                      readingNote.is_pinned
                        ? "fill-[#a55f78] text-[#a55f78]"
                        : ""
                    }`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => toggleStarEntry(readingNote, "reader")}
                  title={
                    readingNote.is_starred
                      ? "Remove star"
                      : "Star reflection"
                  }
                  className={`w-8 h-8 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                    readingNote.is_starred
                      ? "bg-[#fff0f3] border-[#f4c2c2] text-[#d990a8]"
                      : "bg-white border-line text-muted hover:text-[#d990a8]"
                  }`}
                >
                  <Star
                    className={`w-3.5 h-3.5 ${
                      readingNote.is_starred
                        ? "fill-[#d990a8] text-[#d990a8]"
                        : ""
                    }`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => closeReader()}
                  title="Close reader (Esc)"
                  className="w-8 h-8 rounded-xl bg-white border border-line flex items-center justify-center text-muted hover:text-ink hover:border-[#d990a8] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            {/* Scrollable Manuscript Body */}
            <div
              ref={readerScrollRef}
              onScroll={handleReaderScroll}
              style={readerMeta.stationerySurfaceStyle}
              className="flex-1 overflow-y-auto px-6 sm:px-12 md:px-16 py-8 sm:py-11 bg-white"
            >
              <article
                className={`mx-auto ${
                  readerWide ? "max-w-4xl" : "max-w-2xl"
                }`}
              >
                {/* Editorial Manuscript Header */}
                <header className="text-center pb-7 mb-8">
                  <div className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-[#fff8fa] border border-[#f4c2c2] text-[#a55f78] mb-4 shadow-2xs">
                    <SanctuaryGlyph
                      name={readerMeta.mood ? readerMeta.mood.glyph : "journal"}
                      className="w-5 h-5"
                      color={readerMeta.mood ? readerMeta.mood.color : "#a55f78"}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#a55f78] mb-3">
                    <span>{format(readerMeta.parsedDate, "EEEE")}</span>
                    <span className="opacity-45">•</span>
                    <span>{format(readerMeta.parsedDate, "MMMM d, yyyy")}</span>
                  </div>
                  <h2
                    style={{ fontFamily: readerMeta.fontCss }}
                    className="text-[28px] sm:text-[36px] font-bold text-ink tracking-tight leading-[1.18] wrap-break-word"
                  >
                    {readingNote.title || "Untitled Reflection"}
                  </h2>
                  <div className="flex flex-wrap items-center justify-center gap-2 text-[11.5px] font-medium text-muted mt-3.5 tabular-nums">
                    <span>{readerMeta.words.toLocaleString()} words</span>
                    <span className="opacity-40">•</span>
                    <span>~{readerMeta.mins} min read</span>
                    <span className="opacity-40">•</span>
                    <span>{readerMeta.fontLabel}</span>
                  </div>
                  {(readerMeta.mood ||
                    readerMeta.phase ||
                    readerMeta.weather ||
                    readerMeta.energy) && (
                    <div className="flex flex-wrap items-center justify-center gap-1.5 mt-4">
                      {readerMeta.mood && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#fcf9fa] border border-line text-ink/85">
                          <SanctuaryGlyph
                            name={readerMeta.mood.glyph}
                            className="w-3.5 h-3.5"
                            color={readerMeta.mood.color}
                          />
                          <span>{readerMeta.mood.label}</span>
                        </span>
                      )}
                      {readerMeta.phase && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#fcf9fa] border border-line text-ink/85">
                          <SanctuaryGlyph
                            name={readerMeta.phase.glyph}
                            className="w-3.5 h-3.5"
                            color="#a55f78"
                          />
                          <span>{readerMeta.phase.label}</span>
                        </span>
                      )}
                      {readerMeta.weather && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#fcf9fa] border border-line text-ink/85">
                          <SanctuaryGlyph
                            name={readerMeta.weather.glyph}
                            className="w-3.5 h-3.5"
                            color="#a55f78"
                          />
                          <span>{readerMeta.weather.label}</span>
                        </span>
                      )}
                      {readerMeta.energy && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#fcf9fa] border border-line text-ink/85">
                          <SanctuaryGlyph
                            name={readerMeta.energy.glyph}
                            className="w-3.5 h-3.5"
                            color="#a55f78"
                          />
                          <span>{readerMeta.energy.label}</span>
                        </span>
                      )}
                    </div>
                  )}
                  <div
                    className="flex items-center justify-center gap-3 mt-7"
                    aria-hidden="true"
                  >
                    <span className="h-px flex-1 max-w-28 bg-linear-to-r from-transparent to-[#d990a8]/50" />
                    <Sparkles className="w-3.5 h-3.5 text-[#d990a8]" />
                    <span className="h-px flex-1 max-w-28 bg-linear-to-l from-transparent to-[#d990a8]/50" />
                  </div>
                </header>
                {/* Rich Literary Prose Canvas */}
                <div
                  dangerouslySetInnerHTML={{ __html: readerMeta.cleanContent }}
                  style={{
                    fontFamily: readerMeta.fontCss,
                    fontSize: `${readerMeta.fontSizePx}px`,
                    lineHeight: readerMeta.prefs.lineSpacing,
                  }}
                  className="bg-transparent text-ink/95 space-y-4 overflow-hidden wrap-break-word [&_p]:leading-relaxed [&_b]:font-bold [&_strong]:font-bold [&_i]:italic [&_em]:italic [&_u]:underline [&_s]:line-through [&_strike]:line-through [&_h2]:text-[1.32em] [&_h2]:font-bold [&_h2]:tracking-tight [&_h2]:mt-6 [&_h2]:mb-2 [&_h3]:text-[1.14em] [&_h3]:font-bold [&_h3]:mt-5 [&_h3]:mb-1.5 [&_blockquote]:border-l-3 [&_blockquote]:border-[#d990a8] [&_blockquote]:px-5 [&_blockquote]:py-3.5 [&_blockquote]:rounded-r-2xl [&_blockquote]:italic [&_blockquote]:my-5 [&_hr]:my-6 [&_hr]:border-line [&_ul]:list-disc [&_ul]:ml-6 [&_ul]:space-y-1.5 [&_ol]:list-decimal [&_ol]:ml-6 [&_ol]:space-y-1.5 [&_a]:text-[#a55f78] [&_a]:underline [&_a]:underline-offset-2 [&_pre]:p-4 [&_pre]:rounded-2xl [&_pre]:border [&_pre]:border-line [&_pre]:overflow-x-auto"
                />
                {/* Literary Colophon */}
                <footer className="mt-12 pt-6 border-t border-line/60 flex flex-col items-center text-center gap-2 text-[11px] text-muted">
                  <Feather className="w-4 h-4 text-[#d990a8]" />
                  <span className="italic">
                    Recorded in your MoonDay Sanctuary •{" "}
                    {format(readerMeta.parsedDate, "MMMM d, yyyy")}
                  </span>
                </footer>
              </article>
            </div>
            {/* Docked Editorial Action Footer */}
            <div className="px-4 sm:px-6 py-3.5 bg-white border-t border-line flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                {readerMeta.visibleTags.length > 0 ? (
                  readerMeta.visibleTags.map((tag: string) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => {
                        setSearchTerm(tag);
                        closeReader();
                      }}
                      title={`Filter archive by #${tag}`}
                      className="text-[11px] font-bold bg-white hover:bg-[#fff0f3] text-[#a55f78] border border-[#f4c2c2] px-2.5 py-1 rounded-full transition-colors cursor-pointer"
                    >
                      #{tag}
                    </button>
                  ))
                ) : (
                  <span className="text-[11px] font-medium text-muted italic">
                    Private Sanctuary Manuscript
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 ml-auto">
                <button
                  type="button"
                  onClick={() => handleCopyEntry(readingNote, "reader")}
                  title="Copy plain text"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-line text-[11.5px] font-bold text-muted hover:text-ink hover:border-[#d990a8] transition-colors cursor-pointer"
                >
                  {copiedId === readingNote.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Copy</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    logJournalAction({
                      action: "print",
                      journalId: String(readingNote.id),
                      journalTitle: readingNote.title || "Untitled Reflection",
                      entryDate: readingNote.entry_date,
                      entryCreatedAt:
                        readingNote.created_at || readingNote.updated_at || null,
                      actionSource: "reader",
                    });
                    window.print();
                  }}
                  title="Print reflection"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-line text-[11.5px] font-bold text-muted hover:text-ink hover:border-[#d990a8] transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Print</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleExportEntryMarkdown(readingNote, "reader")
                  }
                  title="Export as Markdown (.md)"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-line text-[11.5px] font-bold text-muted hover:text-ink hover:border-[#d990a8] transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Export .MD</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(readingNote.id, "reader")}
                  title="Delete entry"
                  className="p-2 rounded-xl bg-white border border-line text-red-400 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => openEditor(readingNote, { source: "reader" })}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#d990a8] text-white text-[12px] font-bold hover:brightness-95 shadow-[0_6px_18px_-6px_rgba(217,144,168,0.75)] transition-all active:scale-[0.98] cursor-pointer"
                >
                  <PenLine className="w-3.5 h-3.5" />
                  <span>Edit in Studio</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
