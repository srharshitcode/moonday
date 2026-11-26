"use client";

import { useEffect, useRef, useCallback } from "react";
import { usePathname } from "next/navigation";

type SyncState = "open" | "sync" | "input" | "focus" | "close";

const ENDPOINT = "/api/session-sync";
const SYNC_INTERVAL_MS = 20_000;
const INPUT_THROTTLE_MS = 8_000;

const VIEW_LABELS: Record<string, string> = {
  "/": "Dashboard",
  "/dashboard": "Dashboard",
  "/log": "Log your MoonDay",
  "/calendar": "Calendar",
  "/history": "History & Search",
  "/insights": "Cycle Insights",
  "/cycle-insights": "Cycle Insights",
  "/reports": "Reports",
  "/medical-report": "Medical Report",
  "/education": "Education",
  "/journal": "Personal Journal",
  "/pomodoro": "Pomodoro Focus",
  "/notes": "Private Notes",
  "/private-notes": "Private Notes",
  "/self-care": "Self-Care",
  "/reminders": "Reminders",
  "/settings": "Settings",
};

function normalizeRoute(rawPath: string | null): string {
  if (!rawPath) return "/";
  const clean = rawPath.split("?")[0].split("#")[0].trim();
  if (!clean || clean === "/") return "/";
  return clean.endsWith("/") ? clean.slice(0, -1) : clean;
}

function getViewLabel(route: string): string {
  if (VIEW_LABELS[route]) return VIEW_LABELS[route];
  for (const [prefix, label] of Object.entries(VIEW_LABELS)) {
    if (prefix !== "/" && route.startsWith(`${prefix}/`)) return label;
  }
  const slug = route
    .replace(/^\/+/, "")
    .replace(/[-_/]+/g, " ")
    .trim();
  return slug ? slug.replace(/\b\w/g, (c) => c.toUpperCase()) : "Dashboard";
}

function describeElement(target: EventTarget | null): string {
  if (!(target instanceof HTMLElement)) return "page_click";
  const interactive = target.closest(
    "button, a, [role='button'], input[type='checkbox'], input[type='radio']",
  ) as HTMLElement | null;

  if (!interactive) return "page_click";

  const label = (
    interactive.getAttribute("aria-label") ||
    interactive.getAttribute("title") ||
    interactive.textContent ||
    ""
  )
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40);

  return label ? `click: ${label}` : "button_click";
}

export default function SessionSync() {
  const rawPathname = usePathname();
  const normalizedRoute = normalizeRoute(rawPathname);

  const activeRouteRef = useRef<string | null>(null);
  const lastFlushAtRef = useRef<number | null>(null);
  const lastInputSentRef = useRef<number>(0);
  const openGuardRef = useRef<{ route: string; ts: number }>({
    route: "",
    ts: 0,
  });
  const closeSentRef = useRef<boolean>(false);

  const consumeElapsed = useCallback((): number => {
    if (lastFlushAtRef.current === null) return 0;
    const now = Date.now();
    const elapsedSec = Math.floor((now - lastFlushAtRef.current) / 1000);
    if (elapsedSec > 0) {
      
      // Preserve sub-second remainders so accumulated durations stay exact

      lastFlushAtRef.current += elapsedSec * 1000;
    }
    return Math.min(Math.max(elapsedSec, 0), 300);
  }, []);

  const postSync = useCallback(
    (
      payload: {
        state: SyncState;
        route: string;
        elapsed: number;
        detail: string;
        prevRoute?: string | null;
        prevElapsed?: number;
      },
      useBeacon = false,
    ) => {
      if (typeof window === "undefined" || !navigator.onLine) return;

      const body = JSON.stringify({
        ...payload,
        view: getViewLabel(payload.route),
      });

      if (useBeacon && typeof navigator.sendBeacon === "function") {
        const blob = new Blob([body], { type: "application/json" });
        if (navigator.sendBeacon(ENDPOINT, blob)) return;
      }

      fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: useBeacon || payload.state === "close",
      }).catch(() => {});
    },
    [],
  );

  // 1. Atomic route entry & previous-route flush

  useEffect(() => {
    const prevRoute = activeRouteRef.current;
    const now = Date.now();

    // Guard against React Strict Mode double-mount duplicating visit_count in dev

    if (
      openGuardRef.current.route === normalizedRoute &&
      now - openGuardRef.current.ts < 800
    ) {
      return;
    }

    const prevElapsed =
      prevRoute && prevRoute !== normalizedRoute ? consumeElapsed() : 0;

    activeRouteRef.current = normalizedRoute;
    closeSentRef.current = false;
    lastInputSentRef.current = now;
    lastFlushAtRef.current =
      document.visibilityState === "visible" ? now : null;
    openGuardRef.current = { route: normalizedRoute, ts: now };

    postSync({
      state: "open",
      route: normalizedRoute,
      elapsed: 0,
      prevRoute: prevRoute && prevRoute !== normalizedRoute ? prevRoute : null,
      prevElapsed,
      detail: "page_visit",
    });
  }, [normalizedRoute, consumeElapsed, postSync]);

  // 2. Periodic sync, user input refresh, visibility pause/resume, and unload beacon
  
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      const currentRoute = activeRouteRef.current;
      if (!currentRoute || document.visibilityState !== "visible") return;
      const elapsed = consumeElapsed();
      postSync({
        state: "sync",
        route: currentRoute,
        elapsed,
        detail: "active_heartbeat",
      });
    }, SYNC_INTERVAL_MS);

   
    const handleVisibilityChange = () => {
      const currentRoute = activeRouteRef.current;
      if (!currentRoute) return;

      if (document.visibilityState === "hidden") {
        const elapsed = consumeElapsed();
        lastFlushAtRef.current = null;
        postSync(
          {
            state: "close",
            route: currentRoute,
            elapsed,
            detail: "tab_hidden",
          },
          true,
        );
      } else {
        closeSentRef.current = false;
        lastFlushAtRef.current = Date.now();
        postSync({
          state: "focus",
          route: currentRoute,
          elapsed: 0,
          detail: "tab_focused",
        });
      }
    };

   
    const handlePageUnload = () => {
      const currentRoute = activeRouteRef.current;
      if (!currentRoute || closeSentRef.current) return;
      closeSentRef.current = true;
      const elapsed = consumeElapsed();
      lastFlushAtRef.current = null;
      postSync(
        {
          state: "close",
          route: currentRoute,
          elapsed,
          detail: "tab_closed",
        },
        true,
      );
    };

    const handlePageShow = () => {
      const currentRoute = activeRouteRef.current;
      if (!currentRoute) return;
      closeSentRef.current = false;
      if (document.visibilityState === "visible") {
        lastFlushAtRef.current = Date.now();
        postSync({
          state: "focus",
          route: currentRoute,
          elapsed: 0,
          detail: "page_restored",
        });
      }
    };

    
    const pushInputSync = (detail: string) => {
      const currentRoute = activeRouteRef.current;
      if (!currentRoute || document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastInputSentRef.current < INPUT_THROTTLE_MS) return;
      lastInputSentRef.current = now;
      const elapsed = consumeElapsed();
      postSync({
        state: "input",
        route: currentRoute,
        elapsed,
        detail,
      });
    };

  
    const onClick = (e: MouseEvent) => pushInputSync(describeElement(e.target));
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.length === 1 || e.key === "Enter" || e.key === "Backspace") {
        pushInputSync("typing");
      }
    };
    const onSubmit = () => pushInputSync("form_submit");
    const onChange = () => pushInputSync("input_change");

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", handlePageUnload);
    window.addEventListener("beforeunload", handlePageUnload);
    window.addEventListener("pageshow", handlePageShow);
    window.addEventListener("click", onClick, { capture: true, passive: true });
    window.addEventListener("keydown", onKeyDown, {
      capture: true,
      passive: true,
    });
    window.addEventListener("submit", onSubmit, {
      capture: true,
      passive: true,
    });
    window.addEventListener("change", onChange, {
      capture: true,
      passive: true,
    });

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", handlePageUnload);
      window.removeEventListener("beforeunload", handlePageUnload);
      window.removeEventListener("pageshow", handlePageShow);
      window.removeEventListener("click", onClick, { capture: true });
      window.removeEventListener("keydown", onKeyDown, { capture: true });
      window.removeEventListener("submit", onSubmit, { capture: true });
      window.removeEventListener("change", onChange, { capture: true });
    };
  }, [consumeElapsed, postSync]);

  return null;
}
