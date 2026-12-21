import { Source } from "./api";

export interface Message {
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
}

export interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  createdAt: number;
  updatedAt: number;
}

const STORAGE_KEY = "hr-chatbot-history-v1";

export function loadConversations(): Conversation[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveConversations(conversations: Conversation[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
  } catch {
    // localStorage unavailable (private mode, quota exceeded, etc.) — fail silently.
  }
}

const MAX_TITLE_LENGTH = 48;

// Leading phrases that carry no topical content — stripped before titling.
const FILLER_PREFIXES = [
  /^(hi|hello|hey|please|ok|okay)[,!\s]+/i,
  /^(can|could|would) you (please )?(tell me|explain|let me know|help me understand)\s*/i,
  /^(i want to know|i'd like to know|i would like to know)\s*/i,
  /^(do you know)\s*/i,
  /^(tell me)\s*/i,
];

function stripFillerPrefixes(text: string): string {
  let result = text;
  let changed = true;
  while (changed) {
    changed = false;
    for (const re of FILLER_PREFIXES) {
      const next = result.replace(re, "");
      if (next !== result) {
        result = next;
        changed = true;
      }
    }
  }
  return result;
}

function truncateAtWord(text: string, max: number): string {
  if (text.length <= max) return text;
  const slice = text.slice(0, max);
  const lastSpace = slice.lastIndexOf(" ");
  const cut = lastSpace > max * 0.6 ? slice.slice(0, lastSpace) : slice;
  return cut.trimEnd() + "…";
}

export function makeTitle(firstQuestion: string): string {
  let text = firstQuestion.trim().replace(/\s+/g, " ");
  if (!text) return "New chat";

  text = stripFillerPrefixes(text).trim();
  text = text.replace(/[?!.]+$/, "");
  if (!text) return "New chat";

  text = text.charAt(0).toUpperCase() + text.slice(1);
  return truncateAtWord(text, MAX_TITLE_LENGTH);
}

export function makeId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}
