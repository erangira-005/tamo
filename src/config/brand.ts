/**
 * BRAND CONFIGURATION — the single place to rename or restyle the product.
 *
 * Change the name, tagline or colors here and the whole app follows:
 * the colors are injected as CSS variables in src/app/layout.tsx and used
 * by Tailwind through the tokens in src/app/globals.css.
 */
export const brand = {
  name: "Tamo",
  tagline: "Big moments, made possible together.",
  description:
    "Create beautiful campaign pages for weddings, birthdays, wishlists and personal goals. Share one link and let everyone contribute.",
  /** Shown in the footer and emails. */
  supportEmail: "hello@tamo.rw",
  logo: {
    /** Text mark used by <Logo />. Replace with an image path when you have one. */
    mark: "tamo",
  },
  social: {
    instagram: "https://instagram.com/",
    x: "https://x.com/",
    whatsapp: "https://wa.me/",
  },
  colors: {
    primary: "#23483B", // forest green
    primaryDark: "#18382F",
    cream: "#F8F5EF",
    offWhite: "#FFFEFB",
    gold: "#C5A56B",
    goldDark: "#8A6D35", // darker gold for text on light backgrounds (contrast)
    sage: "#E8EEE8",
    text: "#222B27",
    textMuted: "#5F6863", // darkened from #78817C for WCAG AA on cream
    border: "#E9E7E0",
    success: "#21865C",
    warning: "#B7791F", // darkened from #D99A38 for readable text
    error: "#C24848",
  },
} as const;

export type BrandColors = typeof brand.colors;
