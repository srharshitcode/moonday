"use client";
import {
  useEffect,
  useMemo,
  useRef,
  useCallback,
  useSyncExternalStore,
} from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import {
  DEFAULT_APP_TAB_TITLE,
  appendUserFirstNameToTitle,
  extractFirstName,
  getCachedUserFirstName,
  setCachedUserFirstName,
  stripFirstNameSuffix,
  subscribeUserFirstName,
} from "@/utils/userTabTitle";
interface AuthUserLike {
  id: string;
  user_metadata?: Record<string, unknown> | null;
}
function isAuthPathname(pathname?: string | null): boolean {
  if (!pathname) return false;
  return (
    pathname.startsWith("/login") ||
    pathname.startsWith("/signin") ||
    pathname.startsWith("/signup") ||
    pathname.startsWith("/register") ||
    pathname.startsWith("/auth")
  );
}
function extractMetaFirstName(
  meta?: Record<string, unknown> | null,
): string {
  if (!meta) return "";
  const raw =
    (typeof meta.display_name === "string" && meta.display_name) ||
    (typeof meta.full_name === "string" && meta.full_name) ||
    (typeof meta.first_name === "string" && meta.first_name) ||
    (typeof meta.name === "string" && meta.name) ||
    "";
  return extractFirstName(raw);
}
export function useUserFirstName(): string {
  return useSyncExternalStore(
    subscribeUserFirstName,
    getCachedUserFirstName,
    () => "",
  );
}
export default function TabTitleSync() {
  const pathname = usePathname();
  const supabase = useMemo(() => createClient(), []);
  const activeFirstNameRef = useRef<string>("");
  const activeUserIdRef = useRef<string | null>(null);
  const syncSeqRef = useRef<number>(0);
  const isApplyingRef = useRef<boolean>(false);
  const prevPathnameRef = useRef<string | null>(null);
  const applyTitle = useCallback(
    (nextFirstName: string, prevFirstName = "", forceBaseTitle?: string) => {
      if (typeof document === "undefined") return;
      isApplyingRef.current = true;
      try {
        const base =
          forceBaseTitle ??
          stripFirstNameSuffix(document.title || DEFAULT_APP_TAB_TITLE, [
            prevFirstName,
            nextFirstName,
          ]);
        const target = appendUserFirstNameToTitle(
          base || DEFAULT_APP_TAB_TITLE,
          nextFirstName,
        );
        if (document.title !== target) {
          document.title = target;
        }
      } finally {
        isApplyingRef.current = false;
      }
    },
    [],
  );
  const syncUserFirstName = useCallback(
    async (knownUser?: AuthUserLike | null) => {
      const seq = ++syncSeqRef.current;
      try {
        let user: AuthUserLike | null = knownUser ?? null;
        if (knownUser === undefined) {
          const {
            data: { session },
          } = await supabase.auth.getSession();
          if (seq !== syncSeqRef.current) return;
          if (session?.user) {
            user = session.user as AuthUserLike;
          } else {
            const {
              data: { user: fetchedUser },
            } = await supabase.auth.getUser();
            if (seq !== syncSeqRef.current) return;
            user = (fetchedUser as AuthUserLike | null) ?? null;
          }
        }
        if (!user) {
          const prev = activeFirstNameRef.current;
          activeUserIdRef.current = null;
          activeFirstNameRef.current = "";
          setCachedUserFirstName("");
          applyTitle("", prev);
          return;
        }
        activeUserIdRef.current = user.id;
        const metaFirst = extractMetaFirstName(user.user_metadata);
        if (metaFirst && metaFirst !== activeFirstNameRef.current) {
          const prev = activeFirstNameRef.current;
          activeFirstNameRef.current = metaFirst;
          setCachedUserFirstName(metaFirst);
          applyTitle(metaFirst, prev);
        }
        const { data: profile } = await supabase
          .from("profiles")
          .select("display_name")
          .eq("id", user.id)
          .maybeSingle();
        if (seq !== syncSeqRef.current) return;
        const profileFirst =
          typeof profile?.display_name === "string"
            ? extractFirstName(profile.display_name)
            : "";
        const nextFirst = profileFirst || metaFirst;
        const prevFirst = activeFirstNameRef.current;
        activeFirstNameRef.current = nextFirst;
        setCachedUserFirstName(nextFirst);
        applyTitle(nextFirst, prevFirst);
        window.requestAnimationFrame(() => {
          if (activeFirstNameRef.current === nextFirst) {
            applyTitle(nextFirst, prevFirst);
          }
        });
      } catch {}
    },
    [supabase, applyTitle],
  );
  useEffect(() => {
    activeFirstNameRef.current = getCachedUserFirstName();
    if (activeFirstNameRef.current) {
      applyTitle(activeFirstNameRef.current);
    }
    void syncUserFirstName();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        syncSeqRef.current += 1;
        const prev = activeFirstNameRef.current;
        activeUserIdRef.current = null;
        activeFirstNameRef.current = "";
        setCachedUserFirstName("");
        applyTitle("", prev, DEFAULT_APP_TAB_TITLE);
      } else {
        void syncUserFirstName(
          (session?.user as AuthUserLike | undefined) ?? undefined,
        );
      }
    });
    const headEl = document.head;
    const observer =
      headEl && typeof MutationObserver !== "undefined"
        ? new MutationObserver(() => {
            if (isApplyingRef.current) return;
            if (activeFirstNameRef.current) {
              applyTitle(activeFirstNameRef.current);
            }
          })
        : null;
    if (observer && headEl) {
      observer.observe(headEl, {
        childList: true,
        characterData: true,
        subtree: true,
      });
    }
    return () => {
      syncSeqRef.current += 1;
      subscription.unsubscribe();
      observer?.disconnect();
    };
  }, [supabase, applyTitle, syncUserFirstName]);
  useEffect(() => {
    const prevPath = prevPathnameRef.current;
    prevPathnameRef.current = pathname;
    const isCustomTitleRoute =
      pathname?.startsWith("/journal") || pathname?.startsWith("/pomodoro");
    if (!isCustomTitleRoute) {
      applyTitle(activeFirstNameRef.current, "", DEFAULT_APP_TAB_TITLE);
    } else if (activeFirstNameRef.current) {
      applyTitle(activeFirstNameRef.current);
    }
    const crossedAuthBoundary =
      isAuthPathname(prevPath) || isAuthPathname(pathname);
    if (crossedAuthBoundary || !activeFirstNameRef.current) {
      void syncUserFirstName();
    }
  }, [pathname, applyTitle, syncUserFirstName]);
  return null;
}
