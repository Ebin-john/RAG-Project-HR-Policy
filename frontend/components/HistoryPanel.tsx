"use client";

import { useMemo, useState } from "react";
import { Conversation } from "@/lib/history";

function formatRelative(ts: number): string {
  const diff = Date.now() - ts;
  const day = 24 * 60 * 60 * 1000;
  if (diff < day) return "Today";
  if (diff < 2 * day) return "Yesterday";
  return new Date(ts).toLocaleDateString();
}

export default function HistoryPanel({
  conversations,
  activeId,
  open,
  onSelect,
  onNew,
  onDelete,
  onRename,
  onClose,
}: {
  conversations: Conversation[];
  activeId: string | null;
  open: boolean;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");

  const filtered = useMemo(() => {
    const sorted = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt);
    const q = query.trim().toLowerCase();
    if (!q) return sorted;
    return sorted.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [conversations, query]);

  const startRename = (c: Conversation) => {
    setEditingId(c.id);
    setEditValue(c.title);
  };

  const commitRename = (id: string) => {
    const title = editValue.trim();
    if (title) onRename(id, title);
    setEditingId(null);
  };

  return (
    <aside className={`sidebar ${open ? "open" : ""}`}>
      <div className="org-brand">
        <span className="org-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
            <path
              d="M4 21V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v16"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M14 10h4a1 1 0 0 1 1 1v10"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M7 8h2M7 12h2M7 16h2"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M17 14h1M17 18h1"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M9 21v-3a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v3"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
        <span className="org-name">Inox Consultancy</span>
      </div>

      <div className="sidebar-header">
        <button className="new-chat" onClick={onNew}>
          <span aria-hidden="true">+</span> New chat
        </button>
        <button
          className="sidebar-close"
          onClick={onClose}
          aria-label="Close history"
        >
          ✕
        </button>
      </div>

      <input
        className="history-search"
        type="search"
        placeholder="Search conversations..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label="Search chat history"
      />

      <p className="history-label">Conversations</p>

      <ul className="history-list">
        {filtered.length === 0 && (
          <li className="history-empty">
            {query ? "No matches." : "No conversations yet."}
          </li>
        )}
        {filtered.map((c) => (
          <li
            key={c.id}
            className={`history-item ${c.id === activeId ? "active" : ""}`}
          >
            {editingId === c.id ? (
              <input
                className="history-rename-input"
                value={editValue}
                autoFocus
                onChange={(e) => setEditValue(e.target.value)}
                onBlur={() => commitRename(c.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commitRename(c.id);
                  if (e.key === "Escape") setEditingId(null);
                }}
              />
            ) : (
              <button
                className="history-item-main"
                onClick={() => onSelect(c.id)}
                title={c.title}
              >
                <span className="history-title">{c.title}</span>
                <span className="history-date">{formatRelative(c.updatedAt)}</span>
              </button>
            )}

            <div className="history-actions">
              <button
                className="history-action"
                onClick={() => startRename(c)}
                aria-label={`Rename ${c.title}`}
                title="Rename"
              >
                ✎
              </button>
              <button
                className="history-action"
                onClick={() => onDelete(c.id)}
                aria-label={`Delete ${c.title}`}
                title="Delete"
              >
                🗑
              </button>
            </div>
          </li>
        ))}
      </ul>
    </aside>
  );
}
