"use client";

import { useEffect, useRef, useState } from "react";
import MessageBubble from "./MessageBubble";
import { streamChat } from "@/lib/api";
import { Message } from "@/lib/history";

const STARTER_PROMPTS = [
  "What types of leave does the company offer?",
  "What are the working hours and attendance rules?",
  "How do I raise a workplace grievance?",
  "What happens during the exit and separation process?",
];

export default function ChatWindow({
  messages,
  setMessages,
}: {
  messages: Message[];
  setMessages: React.Dispatch<React.SetStateAction<Message[]>>;
}) {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const updateLast = (patch: Partial<Message>) => {
    setMessages((prev) => {
      const copy = [...prev];
      copy[copy.length - 1] = { ...copy[copy.length - 1], ...patch };
      return copy;
    });
  };

  const ask = async (question: string) => {
    if (!question || loading) return;

    setInput("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
    setLoading(true);
    setMessages((prev) => [
      ...prev,
      { role: "user", content: question },
      { role: "assistant", content: "" },
    ]);

    await streamChat(question, {
      onToken: (token) =>
        setMessages((prev) => {
          const copy = [...prev];
          const last = copy[copy.length - 1];
          copy[copy.length - 1] = { ...last, content: last.content + token };
          return copy;
        }),
      onSources: (sources) => updateLast({ sources }),
      onDone: () => setLoading(false),
      onError: () => {
        updateLast({
          content: "Sorry, something went wrong. Is the backend running?",
        });
        setLoading(false);
      },
    });
  };

  const send = () => ask(input.trim());

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const onInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    const el = e.target;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  };

  return (
    <div className="chat">
      <div className="messages" role="log" aria-live="polite" aria-relevant="additions">
        <div className="messages-inner">
          {messages.length === 0 && (
            <div className="empty">
              <svg
                className="empty-icon"
                viewBox="0 0 24 24"
                width="56"
                height="56"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M8 3h8a1 1 0 0 1 1 1v1h1a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h1V4a1 1 0 0 1 1-1Z"
                  fill="currentColor"
                />
                <rect x="9" y="2" width="6" height="3" rx="1" fill="var(--bg)" />
                <path
                  d="M8.5 11h5M8.5 14.5h3.5"
                  stroke="var(--panel)"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                />
                <path
                  d="m7.3 10.9 1 .9 1.6-1.9M7.3 14.4l1 .9 1.6-1.9"
                  stroke="var(--panel)"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M17.5 13.3v3.4c0 2-1.6 3.1-3 3.6-1.4-.5-3-1.6-3-3.6v-3.4l3-1 3 1Z"
                  fill="var(--panel)"
                  stroke="currentColor"
                  strokeWidth="1.1"
                  strokeLinejoin="round"
                />
                <path
                  d="m13.6 16.2.8.8 1.6-1.7"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>Ask a question to get started.</span>
              <div className="starter-prompts">
                {STARTER_PROMPTS.map((p) => (
                  <button
                    key={p}
                    className="starter-chip"
                    onClick={() => ask(p)}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.map((m, i) => (
            <MessageBubble
              key={i}
              role={m.role}
              content={m.content}
              sources={m.sources}
            />
          ))}
          <div ref={endRef} />
        </div>
      </div>

      <div className="composer-wrap">
        <div className="composer">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={onInput}
            onKeyDown={onKeyDown}
            placeholder="Ask about leave, working hours, grievances..."
            aria-label="Message input"
            rows={1}
          />
          <button
            className="send-button"
            onClick={send}
            disabled={loading || !input.trim()}
            aria-label="Send message"
          >
            {loading ? (
              <span className="send-spinner" aria-hidden="true" />
            ) : (
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path
                  d="M3.4 20.6 21 12 3.4 3.4l.1 6.6L15 12 3.5 14l-.1 6.6Z"
                  fill="currentColor"
                />
              </svg>
            )}
          </button>
        </div>
        <p className="composer-hint">Enter to send · Shift+Enter for a new line</p>
      </div>
    </div>
  );
}
