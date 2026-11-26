"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const CORE_ROUTES = [
  "/",
  "/journal",
  "/pomodoro",
  "/calendar",
  "/log",
  "/reports",
  "/history",
  "/self-care",
];

export default function RouteWarmup() {
  const router = useRouter();

  useEffect(() => {
    const warm = () => {
      CORE_ROUTES.forEach((route) => {
        try {
          router.prefetch(route);
        } catch {}
      });
    };

    if (typeof window !== "undefined" && "requestIdleCallback" in window) {
      const id = (window as any).requestIdleCallback(warm, { timeout: 2500 });
      return () => (window as any).cancelIdleCallback(id);
    }

    const t = setTimeout(warm, 1200);
    return () => clearTimeout(t);
  }, [router]);

  return null;
}
