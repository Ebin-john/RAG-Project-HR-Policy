import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import SourcesPanel from "./SourcesPanel";
import { Source } from "@/lib/api";

export default function MessageBubble({
  role,
  content,
  sources,
}: {
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
}) {
  if (role === "user") {
    return (
      <div className="bubble-row user">
        <div className="bubble user">{content}</div>
      </div>
    );
  }

  return (
    <div className="bubble-row assistant">
      <div className="avatar assistant" aria-hidden="true">
        AI
      </div>
      <div className="assistant-turn">
        {content ? (
          <div className="markdown">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
          </div>
        ) : (
          <span className="typing-dots" aria-label="Thinking">
            <span />
            <span />
            <span />
          </span>
        )}
        {sources && sources.length > 0 && <SourcesPanel sources={sources} />}
      </div>
    </div>
  );
}
