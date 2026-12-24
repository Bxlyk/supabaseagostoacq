/** Decorative art, only from the Shadcn Space CDN (see .cursor/rules). Add a key here before using a new file. */
const SPACE_CDN = "https://images.shadcnspace.com/assets";

export const spaceIllustrationUrl = {
  /** `sidebar-01` promo card art. */
  sidebarPromo: `${SPACE_CDN}/backgrounds/download-img.png`,
  /** `login-11` glossy mascot dot. */
  glossyDot: `${SPACE_CDN}/profiles/glossy-dot.webp`,
} as const;

export type SpaceIllustration = keyof typeof spaceIllustrationUrl;
