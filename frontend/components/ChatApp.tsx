"use client";

import { useEffect, useRef, useState } from "react";
import ChatWindow from "./ChatWindow";
import HistoryPanel from "./HistoryPanel";
import ThemeToggle from "./ThemeToggle";
import {
  Conversation,
  Message,
  loadConversations,
  saveConversations,
  makeTitle,
  makeId,
} from "@/lib/history";

export default function ChatApp() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const hydrated = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setConversations(loadConversations());
    hydrated.current = true;
  }, []);

  useEffect(() => {
    if (!hydrated.current || messages.length === 0) return;

    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      setConversations((prev) => {
        const now = Date.now();
        const existing = activeId && prev.find((c) => c.id === activeId);
        let next: Conversation[];

        if (existing) {
          next = prev.map((c) =>
            c.id === existing.id ? { ...c, messages, updatedAt: now } : c
          );
        } else {
          const id = makeId();
          const firstUser = messages.find((m) => m.role === "user");
          const conv: Conversation = {
            id,
            title: makeTitle(firstUser?.content ?? ""),
            messages,
            createdAt: now,
            updatedAt: now,
          };
          next = [conv, ...prev];
          setActiveId(id);
        }

        saveConversations(next);
        return next;
      });
    }, 400);

    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [messages, activeId]);

  const startNewChat = () => {
    setActiveId(null);
    setMessages([]);
    setSidebarOpen(false);
  };

  const openChat = (id: string) => {
    const conv = conversations.find((c) => c.id === id);
    if (!conv) return;
    setActiveId(id);
    setMessages(conv.messages);
    setSidebarOpen(false);
  };

  const deleteChat = (id: string) => {
    setConversations((prev) => {
      const next = prev.filter((c) => c.id !== id);
      saveConversations(next);
      return next;
    });
    if (activeId === id) {
      setActiveId(null);
      setMessages([]);
    }
  };

  const renameChat = (id: string, title: string) => {
    setConversations((prev) => {
      const next = prev.map((c) => (c.id === id ? { ...c, title } : c));
      saveConversations(next);
      return next;
    });
  };

  return (
    <div className="app-shell">
      <HistoryPanel
        conversations={conversations}
        activeId={activeId}
        open={sidebarOpen}
        onSelect={openChat}
        onNew={startNewChat}
        onDelete={deleteChat}
        onRename={renameChat}
        onClose={() => setSidebarOpen(false)}
      />
      {sidebarOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <div className="main-col">
        <header className="header">
          <button
            className="sidebar-toggle"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open chat history"
          >
            ☰
          </button>
          <div className="header-title">
            <svg
              className="header-icon"
              viewBox="0 0 48 48"
              width="24"
              height="24"
              aria-hidden="true"
            >
              <circle cx="22" cy="10" r="2.6" fill="var(--muted)" />
              <rect x="20.8" y="12" width="2.4" height="4" fill="var(--muted)" />
              <rect
                x="7"
                y="15"
                width="30"
                height="25"
                rx="12.5"
                fill="var(--muted)"
              />
              <rect
                x="10.5"
                y="18.5"
                width="23"
                height="18"
                rx="9"
                fill="var(--panel)"
              />
              <circle cx="18.5" cy="27.5" r="3.4" fill="var(--accent)" />
              <circle cx="18.5" cy="27.5" r="1.4" fill="var(--panel)" />
              <circle cx="27.5" cy="27.5" r="3.4" fill="var(--accent)" />
              <circle cx="27.5" cy="27.5" r="1.4" fill="var(--panel)" />
              <rect x="18" y="37" width="10" height="3" rx="1.5" fill="var(--muted)" />
              <path
                d="M32 17h8a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-2.5l-3 3.2V29H32a3 3 0 0 1-3-3v-6a3 3 0 0 1 3-3Z"
                fill="var(--accent)"
              />
            </svg>
            <div>
              <h1>HR Policy Chatbot</h1>
              <p>Inox Consultancy HR policy</p>
            </div>
          </div>
          <ThemeToggle />
        </header>
        <ChatWindow messages={messages} setMessages={setMessages} />
      </div>
    </div>
  );
}
