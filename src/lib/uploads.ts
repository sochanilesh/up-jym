/** Upload rules shared by the browser (pre-checks) and the server (enforcement). */

export const DOCUMENT_TYPES = ["Aadhaar card", "PAN card", "Driving licence", "Voter ID", "Passport", "Other"] as const;

export const MAX_DOCUMENTS = 6;

/** Limits after browser compression. Kept under Vercel's 4.5 MB request limit. */
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
export const MAX_DOCUMENT_BYTES = 4 * 1024 * 1024;

/** Longest side after compression. */
export const PHOTO_MAX_PX = 800;
export const DOCUMENT_MAX_PX = 1800;

export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const DOCUMENT_MIME_TYPES = [...PHOTO_TYPES, "application/pdf"] as const;

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
