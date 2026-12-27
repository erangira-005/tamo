/**
 * BRAND CONFIGURATION — the single place to rename or restyle the product.
 *
 * Change the name, tagline or colors here and the whole app follows:
 * the colors are injected as CSS variables in src/app/layout.tsx and used
 * by Tailwind through the tokens in src/app/globals.css.
 *
 * Design system by Elvis (Impano): Young Serif headings, Hanken Grotesk
 * body text, wine and blush colours, Imigongo zigzag progress bars.
 */
export const brand = {
  name: "Impano",
  meaning: "Impano is Kinyarwanda for “gift”.",
  tagline: "Gifts they’ll actually love, from everyone who loves them.",
  description:
    "Make one list for your wedding, birthday, new home or next big step. Share one link, and friends and family give a gift or chip in together.",
  /** Shown in the footer and on the contact page. Replace with your real address. */
  supportEmail: "hello@impano.rw",
  logo: {
    /** The Agaseke mark lives in src/app/icon.svg and components/layout/logo.tsx. */
    mark: "Impano",
  },
  social: {
    // Fill in real accounts (e.g. "https://instagram.com/impano.rw"); empty ones are hidden.
    instagram: "",
    x: "",
    whatsapp: "",
  },
  colors: {
    primary: "#6D2331", // wine
    primaryDark: "#561823",
    cream: "#FBF8F4", // paper (page background)
    offWhite: "#FFFFFF", // cards
    gold: "#DDA94B",
    goldDark: "#7D5210", // readable gold for text
    sage: "#DFE4D7",
    blush: "#F4E2D8",
    wall: "#E0BFB0", // warm wall colour behind scenes
    leaf: "#24483A", // forest green
    leafDark: "#193629",
    text: "#241D1A",
    textMuted: "#685A52",
    border: "#E5DBD2",
    success: "#24483A",
    warning: "#7D5210",
    error: "#A12C1C",
  },
} as const;

export type BrandColors = typeof brand.colors;
