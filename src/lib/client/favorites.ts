"use client";

const KEY = "fm:favorites:v1";
export const FAVORITES_EVENT = "fm:favorites-changed";

export function getLocalFavorites(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

export function isLocallyFavorite(nftId: string): boolean {
  return getLocalFavorites().includes(nftId);
}

export function toggleLocalFavorite(nftId: string): boolean {
  if (typeof window === "undefined") return false;
  const current = new Set(getLocalFavorites());
  let favorited: boolean;
  if (current.has(nftId)) {
    current.delete(nftId);
    favorited = false;
  } else {
    current.add(nftId);
    favorited = true;
  }
  try {
    window.localStorage.setItem(KEY, JSON.stringify([...current]));
    window.dispatchEvent(new CustomEvent(FAVORITES_EVENT));
  } catch {
    /* ignore */
  }
  return favorited;
}

export function removeLocalFavorite(nftId: string): void {
  if (typeof window === "undefined") return;
  const current = new Set(getLocalFavorites());
  current.delete(nftId);
  try {
    window.localStorage.setItem(KEY, JSON.stringify([...current]));
    window.dispatchEvent(new CustomEvent(FAVORITES_EVENT));
  } catch {
    /* ignore */
  }
}
