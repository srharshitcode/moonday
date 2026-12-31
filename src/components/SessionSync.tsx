"use client";

import { useEffect, useRef, useCallback, useMemo } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { collectClientDeviceMeta } from "@/utils/Info";

type SyncState = "open" | "sync" | "input" | "focus" | "idle" | "close";

const ENDPOINT = "/api/session-sync";
const SYNC_INTERVAL_MS = 10_000;
const IDLE_INTERVAL_MS = 25_000;
const INPUT_THROTTLE_MS = 2_000;
const CLICK_DEDUPE_MS = 350;
const DEVICE_CONTROL_BC = "moonday_device_control";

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
  "/admin": "Admin Panel",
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

function describeElement(target: EventTarget | null): {
  detail: string;
  isInteractive: boolean;
} {
  if (!(target instanceof HTMLElement)) {
    return { detail: "page_click", isInteractive: false };
  }
  const interactive = target.closest(
    "button, a, [role='button'], input[type='checkbox'], input[type='radio']",
  ) as HTMLElement | null;

  if (!interactive) {
    return { detail: "page_click", isInteractive: false };
  }

  const label = (
    interactive.getAttribute("aria-label") ||
    interactive.getAttribute("title") ||
    interactive.textContent ||
    ""
  )
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);

  return {
    detail: label ? `click: ${label}` : "button_click",
    isInteractive: true,
  };
}

export default function SessionSync() {
  const rawPathname = usePathname();
  const supabase = useMemo(() => createClient(), []);
  const normalizedRoute = normalizeRoute(rawPathname);

  const activeRouteRef = useRef<string | null>(null);
  const lastFlushAtRef = useRef<number | null>(null);
  const lastInputSentRef = useRef<number>(0);
  const lastClickSentRef = useRef<number>(0);
  const openGuardRef = useRef<{ route: string; ts: number }>({
    route: "",
    ts: 0,
  });
  const closeSentRef = useRef<boolean>(false);
  const signingOutRef = useRef<boolean>(false);
  const currentDeviceIdRef = useRef<string | null>(null);
  const currentUserIdRef = useRef<string | null>(null);
  const pulseChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(
    null,
  );

  const forceLocalSignOut = useCallback(async () => {
    if (signingOutRef.current) return;
    signingOutRef.current = true;
    try {
      window.sessionStorage.removeItem("moonday_unlocked");
    } catch {}
    try {
      await supabase.auth.signOut({ scope: "local" });
    } catch {}
    window.location.replace("/login?reason=signed_out");
  }, [supabase]);

  const emitAdminPulse = useCallback((kind: string) => {
    const ch = pulseChannelRef.current;
    if (!ch) return;
    ch.send({
      type: "broadcast",
      event: "pulse",
      payload: { kind, ts: Date.now() },
    }).catch(() => {});
  }, []);

  const consumeElapsed = useCallback((): number => {
    if (lastFlushAtRef.current === null) return 0;
    const now = Date.now();
    const elapsedSec = Math.floor((now - lastFlushAtRef.current) / 1000);
    if (elapsedSec > 0) {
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
      if (signingOutRef.current) return;

      const deviceMeta = collectClientDeviceMeta();
      if (deviceMeta.deviceId && !currentDeviceIdRef.current) {
        currentDeviceIdRef.current = deviceMeta.deviceId;
      }

      const body = JSON.stringify({
        ...payload,
        view: getViewLabel(payload.route),
        deviceMeta,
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
      })
        .then(async (res) => {
          if (!res.ok) return;
          try {
            const data = (await res.json()) as {
              revoked?: boolean;
              deviceId?: string;
            };
            if (data?.deviceId) {
              currentDeviceIdRef.current = data.deviceId;
            }
            if (data?.revoked) {
              await forceLocalSignOut();
              return;
            }
            emitAdminPulse(payload.state);
          } catch {}
        })
        .catch(() => {});
    },
    [emitAdminPulse, forceLocalSignOut],
  );

  useEffect(() => {
    let disposed = false;
    let pulseChannel: ReturnType<typeof supabase.channel> | null = null;
    let controlChannel: ReturnType<typeof supabase.channel> | null = null;
    let deviceRowsChannel: ReturnType<typeof supabase.channel> | null = null;

    const verifyRevocationNow = () => {
      const currentRoute = activeRouteRef.current || "/";
      postSync({
        state: document.visibilityState === "visible" ? "focus" : "idle",
        route: currentRoute,
        elapsed: 0,
        detail: "revocation_check",
      });
    };

    const matchesThisDevice = (payload: {
      userId?: string | null;
      deviceId?: string | null;
    }): boolean => {
      const myUser = currentUserIdRef.current;
      const myDev = currentDeviceIdRef.current;
      if (myUser && payload.userId && payload.userId !== myUser) return false;
      if (myDev && payload.deviceId && payload.deviceId !== myDev) return false;
      return Boolean(payload.userId || payload.deviceId);
    };

    const init = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (session?.access_token) {
          supabase.realtime.setAuth(session.access_token);
        }
        const userId = session?.user?.id || null;
        if (!userId || disposed) return;
        currentUserIdRef.current = userId;

        deviceRowsChannel = supabase
          .channel(`moonday-self-device-${userId}`)
          .on(
            "postgres_changes",
            {
              event: "UPDATE",
              schema: "public",
              table: "login_device_sessions",
              filter: `user_id=eq.${userId}`,
            },
            (payload) => {
              const row = payload.new as {
                device_id?: string | null;
                revoked_at?: string | null;
              } | null;
              if (!row?.revoked_at) return;
              const myDev = currentDeviceIdRef.current;
              if (myDev && row.device_id === myDev) {
                void forceLocalSignOut();
              } else if (!myDev) {
                verifyRevocationNow();
              }
            },
          )
          .subscribe();
      } catch {}

      if (disposed) return;

      pulseChannel = supabase.channel("moonday-admin-pulse", {
        config: { broadcast: { self: false } },
      });
      pulseChannel.subscribe();
      pulseChannelRef.current = pulseChannel;

      controlChannel = supabase
        .channel("moonday-device-control", {
          config: { broadcast: { self: false } },
        })
        .on("broadcast", { event: "force_sign_out" }, (msg) => {
          const data = (msg?.payload || {}) as {
            userId?: string;
            deviceId?: string;
          };
          if (matchesThisDevice(data)) {
            verifyRevocationNow();
          }
        })
        .subscribe();
    };

    void init();

    const {
      data: { subscription: authSub },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.access_token) {
        supabase.realtime.setAuth(session.access_token);
      }
      currentUserIdRef.current = session?.user?.id || null;
    });

    let bc: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== "undefined") {
        bc = new BroadcastChannel(DEVICE_CONTROL_BC);
        bc.onmessage = (event: MessageEvent) => {
          const data = (event?.data || {}) as {
            userId?: string;
            deviceId?: string;
          };
          if (matchesThisDevice(data)) {
            verifyRevocationNow();
          }
        };
      }
    } catch {}

    return () => {
      disposed = true;
      pulseChannelRef.current = null;
      authSub.unsubscribe();
      bc?.close();
      if (pulseChannel) void supabase.removeChannel(pulseChannel);
      if (controlChannel) void supabase.removeChannel(controlChannel);
      if (deviceRowsChannel) void supabase.removeChannel(deviceRowsChannel);
    };
  }, [supabase, postSync, forceLocalSignOut]);

  useEffect(() => {
    const prevRoute = activeRouteRef.current;
    const now = Date.now();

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

  useEffect(() => {
    const activeIntervalId = window.setInterval(() => {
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

    const idleIntervalId = window.setInterval(() => {
      const currentRoute = activeRouteRef.current;
      if (!currentRoute || document.visibilityState === "visible") return;
      postSync({
        state: "idle",
        route: currentRoute,
        elapsed: 0,
        detail: "tab_background",
      });
    }, IDLE_INTERVAL_MS);

    const handleVisibilityChange = () => {
      const currentRoute = activeRouteRef.current;
      if (!currentRoute) return;

      if (document.visibilityState === "hidden") {
        const elapsed = consumeElapsed();
        lastFlushAtRef.current = null;
        postSync({
          state: "idle",
          route: currentRoute,
          elapsed,
          detail: "tab_background",
        });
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

    const pushInputSync = (detail: string, isInteractive = false) => {
      const currentRoute = activeRouteRef.current;
      if (!currentRoute || document.visibilityState !== "visible") return;
      const now = Date.now();
      if (isInteractive) {
        if (now - lastClickSentRef.current < CLICK_DEDUPE_MS) return;
        lastClickSentRef.current = now;
        lastInputSentRef.current = now;
      } else {
        if (now - lastInputSentRef.current < INPUT_THROTTLE_MS) return;
        lastInputSentRef.current = now;
      }
      const elapsed = consumeElapsed();
      postSync({
        state: "input",
        route: currentRoute,
        elapsed,
        detail,
      });
    };

    const onClick = (e: MouseEvent) => {
      const info = describeElement(e.target);
      pushInputSync(info.detail, info.isInteractive);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.length === 1 || e.key === "Enter" || e.key === "Backspace") {
        pushInputSync("typing", false);
      }
    };
    const onSubmit = () => pushInputSync("form_submit", true);
    const onChange = () => pushInputSync("input_change", false);
    const onOnline = () => {
      const currentRoute = activeRouteRef.current;
      if (!currentRoute) return;
      lastFlushAtRef.current = Date.now();
      postSync({
        state: "focus",
        route: currentRoute,
        elapsed: 0,
        detail: "back_online",
      });
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", handlePageUnload);
    window.addEventListener("beforeunload", handlePageUnload);
    window.addEventListener("pageshow", handlePageShow);
    window.addEventListener("online", onOnline);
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
      window.clearInterval(activeIntervalId);
      window.clearInterval(idleIntervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", handlePageUnload);
      window.removeEventListener("beforeunload", handlePageUnload);
      window.removeEventListener("pageshow", handlePageShow);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("click", onClick, { capture: true });
      window.removeEventListener("keydown", onKeyDown, { capture: true });
      window.removeEventListener("submit", onSubmit, { capture: true });
      window.removeEventListener("change", onChange, { capture: true });
    };
  }, [consumeElapsed, postSync]);

  return null;
}
