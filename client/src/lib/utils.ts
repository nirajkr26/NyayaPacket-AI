import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: string | Date | null | undefined): string {
  if (!date) return "N/A";
  const d = new Date(date);
  if (isNaN(d.getTime())) return "Invalid Date";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatDateTime(date: string | Date | null | undefined): string {
  if (!date) return "N/A";
  const d = new Date(date);
  if (isNaN(d.getTime())) return "Invalid Date";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatBytes(bytes: number | string | null | undefined, decimals = 2): string {
  if (!bytes) return "0 Bytes";
  const numBytes = typeof bytes === "string" ? parseInt(bytes, 10) : bytes;
  if (isNaN(numBytes) || numBytes === 0) return "0 Bytes";

  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ["Bytes", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(numBytes) / Math.log(k));

  return `${parseFloat((numBytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

export function getMinDateTimeLocal(): string {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 16);
}

/**
 * Same-length transform for live typing: capitalizes the first letter of each word/segment
 * without shifting cursor position.
 */
export function capitalizeNameInput(raw: string): string {
  return raw.replace(/(?:^|[\s.-])([a-z])/g, (match) => match.toUpperCase());
}

/**
 * Trims, collapses extra spaces, and Title-Cases each word/segment of a person's name.
 */
export function formatPersonName(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .filter(Boolean)
    .map((word) =>
      word.replace(/([^\s.-]+)/g, (part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    )
    .join(" ");
}

const PERSON_NAME_REGEX = /^[\p{L}][\p{L}\s.'-]{1,99}$/u;

/**
 * Validates a person's full name and returns an error message if invalid, or undefined if valid.
 */
export function validatePersonName(raw: string): string | undefined {
  const normalized = raw.trim().replace(/\s+/g, " ");
  if (normalized.length < 2) {
    return "Full name must be at least 2 characters.";
  }
  if (normalized.length > 100) {
    return "Full name cannot exceed 100 characters.";
  }
  if (!PERSON_NAME_REGEX.test(normalized)) {
    return "Use letters, spaces, periods, hyphens, or apostrophes only (no numbers or symbols).";
  }
  return undefined;
}
