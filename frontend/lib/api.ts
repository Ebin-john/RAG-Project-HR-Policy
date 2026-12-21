export interface Source {
  page: number | null;
  snippet: string;
}

export interface StreamHandlers {
  onToken: (token: string) => void;
  onSources: (sources: Source[]) => void;
  onDone: () => void;
  onError: (err: unknown) => void;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

/**
 * POST a question to the backend's SSE streaming endpoint and dispatch
 * token / sources / done events as they arrive.
 */
export async function streamChat(question: string, handlers: StreamHandlers) {
  try {
    const res = await fetch(`${API_URL}/chat/stream`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
    });

    if (!res.ok || !res.body) {
      throw new Error(`Request failed: ${res.status}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split("\n\n");
      buffer = parts.pop() ?? "";

      for (const part of parts) {
        const line = part.trim();
        if (!line.startsWith("data:")) continue;
        const payload = JSON.parse(line.slice(5).trim());
        if (payload.type === "token") handlers.onToken(payload.value);
        else if (payload.type === "sources") handlers.onSources(payload.value);
        else if (payload.type === "done") handlers.onDone();
      }
    }
  } catch (err) {
    handlers.onError(err);
  }
}
