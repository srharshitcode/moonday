export const FIRST_NAME_STORAGE_KEY = "moonday_active_first_name";
export const FIRST_NAME_EVENT = "moonday:firstname-updated";
export const DEFAULT_APP_TAB_TITLE = "MoonDay Your Cycle, Your Space";
type MoonDayWindow = Window & {
  __moondayFirstName?: string;
};
export function extractFirstName(raw?: string | null): string {
  if (!raw || typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const firstToken = trimmed.split(/\s+/)[0] || "";
  return firstToken.replace(/[()]/g, "").trim().slice(0, 32);
}
export function getCachedUserFirstName(): string {
  if (typeof window === "undefined") return "";
  const w = window as MoonDayWindow;
  if (typeof w.__moondayFirstName === "string") {
    return w.__moondayFirstName;
  }
  try {
    const stored = extractFirstName(localStorage.getItem(FIRST_NAME_STORAGE_KEY));
    w.__moondayFirstName = stored;
    return stored;
  } catch {
    return "";
  }
}
export function setCachedUserFirstName(rawName?: string | null): string {
  const clean = extractFirstName(rawName);
  if (typeof window === "undefined") return clean;
  const w = window as MoonDayWindow;
  w.__moondayFirstName = clean;
  try {
    if (clean) {
      localStorage.setItem(FIRST_NAME_STORAGE_KEY, clean);
    } else {
      localStorage.removeItem(FIRST_NAME_STORAGE_KEY);
    }
  } catch {}
  window.dispatchEvent(new CustomEvent(FIRST_NAME_EVENT, { detail: clean }));
  return clean;
}
export function subscribeUserFirstName(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => onStoreChange();
  window.addEventListener(FIRST_NAME_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(FIRST_NAME_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}
export function stripFirstNameSuffix(
  title: string,
  knownNames: Array<string | null | undefined> = [],
): string {
  let result = (title || "").trim();
  const candidates = Array.from(
    new Set(
      [...knownNames, getCachedUserFirstName()]
        .map((n) => extractFirstName(n))
        .filter(Boolean),
    ),
  );
  for (const name of candidates) {
    const suffix = ` (${name})`;
    while (result.endsWith(suffix)) {
      result = result.slice(0, -suffix.length).trimEnd();
    }
  }
  return result;
}
export function appendUserFirstNameToTitle(
  baseTitle: string,
  explicitFirstName?: string | null,
): string {
  const firstName =
    explicitFirstName !== undefined
      ? extractFirstName(explicitFirstName)
      : getCachedUserFirstName();
  const cleanBase =
    stripFirstNameSuffix(baseTitle, [firstName]) || DEFAULT_APP_TAB_TITLE;
  return firstName ? `${cleanBase} (${firstName})` : cleanBase;
}
