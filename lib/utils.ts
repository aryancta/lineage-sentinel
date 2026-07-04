import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const h = diff / 3600000;
  if (h < 1) return `${Math.max(1, Math.round(diff / 60000))}m ago`;
  if (h < 48) return `${Math.round(h)}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

export const PROJECT_SLUG = "lineage-sentinel";
export const API_KEYS_STORAGE = `${PROJECT_SLUG}_api_keys`;
export const PROPOSALS_STORAGE = `${PROJECT_SLUG}_proposals`;

export interface StoredKeys {
  anthropic?: string;
  datahubUrl?: string;
  datahubToken?: string;
  model?: string;
}

export function loadKeys(): StoredKeys {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(API_KEYS_STORAGE) || "{}");
  } catch {
    return {};
  }
}

export function saveKeys(keys: StoredKeys): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(API_KEYS_STORAGE, JSON.stringify(keys));
}
