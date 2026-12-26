"use client";

import { useEffect } from "react";

/**
 * "Gifts you've given": a guest has no account, so we remember their
 * receipts on this phone only (localStorage). Nothing is sent anywhere.
 */
const KEY = "impano:given";

export interface RememberedGift {
  reference: string;
  title: string;
  slug: string;
  at: string;
}

export function readGivenGifts(): RememberedGift[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function RememberGift({ reference, title, slug }: { reference: string; title: string; slug: string }) {
  useEffect(() => {
    try {
      const list = readGivenGifts().filter((g) => g.reference !== reference);
      list.unshift({ reference, title, slug, at: new Date().toISOString() });
      localStorage.setItem(KEY, JSON.stringify(list.slice(0, 50)));
    } catch {
      /* storage blocked (private mode): nothing to remember */
    }
  }, [reference, title, slug]);
  return null;
}
