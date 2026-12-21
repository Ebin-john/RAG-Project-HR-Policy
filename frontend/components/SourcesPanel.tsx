import { Source } from "@/lib/api";

export default function SourcesPanel({ sources }: { sources: Source[] }) {
  return (
    <div className="sources">
      <p className="sources-label">Sources</p>
      <div className="sources-grid">
        {sources.map((s, i) => (
          <div className="source-card" key={i}>
            {s.page != null && (
              <span className="source-page">Page {s.page}</span>
            )}
            <span className="source-snippet">{s.snippet}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
