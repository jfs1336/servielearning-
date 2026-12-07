import { useSearchParams } from "react-router-dom";
import type { Store } from "./domain";
export function Filters({ s }: { s: Store }) {
  const [q, set] = useSearchParams();
  const update = (k: string, v: string) => {
    const next = new URLSearchParams(q);
    if (v) next.set(k, v);
    else next.delete(k);
    set(next);
  };
  return (
    <div className="filters">
      <label>
        Programme
        <select
          aria-label="Programme"
          value={q.get("project") || ""}
          onChange={(e) => update("project", e.target.value)}
        >
          <option value="">All programmes</option>
          {s.projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      {["from", "until"].map((k) => (
        <label key={k}>
          {k === "from" ? "From" : "Through"}
          <input
            type="date"
            value={q.get(k) || ""}
            onChange={(e) => update(k, e.target.value)}
          />
        </label>
      ))}
    </div>
  );
}
