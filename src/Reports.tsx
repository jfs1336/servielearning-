import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { canRead, money, type Store, type Role, type Page } from "./domain";
import { Filters } from "./FilterBar";
import { matches, slug } from "./filters";
import { Button, Paged } from "./ui";
export default function Reports({ s, role }: { s: Store; role: Role }) {
  const types = (["Finance", "Inventory", "Distributions"] as Page[]).filter(
    (p) => canRead(role, p),
  );
  const [type, set] = useState(types[0]),
    [search, find] = useState(""),
    [year, fy] = useState(""),
    [category, cat] = useState(""),
    [q] = useSearchParams();
  const headers = ["Date", "Category", "Programme", "Reference", "Value"];
  const source = s.entries.filter(
    (e) =>
      matches(e, q) &&
      (type === "Finance"
        ? !!e.paise
        : type === "Inventory"
          ? !!e.qty
          : e.kind === "Distribution"),
  );
  const fiscal = (d: string) =>
    Number(d.slice(0, 4)) - (Number(d.slice(5, 7)) < 4 ? 1 : 0);
  const result = source
    .filter(
      (e) =>
        (!year || fiscal(e.date) === Number(year)) &&
        (!category || category === e.kind),
    )
    .map((e) => ({
      id: e.id,
      row: [
        e.date,
        e.kind,
        s.projects.find((p) => p.id === e.project)?.name || "",
        e.reference || e.location,
        e.paise
          ? money(e.paise)
          : e.qty + " " + s.items.find((i) => i.id === e.item)?.unit,
      ],
    }))
    .filter((r) =>
      r.row.join(" ").toLowerCase().includes(search.toLowerCase()),
    );
  function csv() {
    const cell = (v: string) =>
      '"' + (/^[=+@-]/.test(v) ? "'" : "") + v.replaceAll('"', '""') + '"';
    const url = URL.createObjectURL(
      new Blob(
        [
          "\uFEFF" +
            [headers, ...result.map((r) => r.row)]
              .map((r) => r.map(cell).join(","))
              .join("\r\n"),
        ],
        { type: "text/csv;charset=utf-8" },
      ),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = type + "-report.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <>
      <Filters s={s} />
      <section className="panel">
        <h2>{type} report</h2>
        <div className="filters">
          <label>
            Report
            <select
              value={type}
              onChange={(e) => {
                set(e.target.value as Page);
                cat("");
              }}
            >
              {types.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            Financial year
            <select value={year} onChange={(e) => fy(e.target.value)}>
              <option value="">All years</option>
              {[...new Set(source.map((e) => fiscal(e.date)))].map((y) => (
                <option key={y} value={y}>
                  {y}–{y + 1}
                </option>
              ))}
            </select>
          </label>
          <label>
            Category
            <select value={category} onChange={(e) => cat(e.target.value)}>
              <option value="">All categories</option>
              {[...new Set(source.map((e) => e.kind))].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <label>
            Search
            <input value={search} onChange={(e) => find(e.target.value)} />
          </label>
        </div>
        <div className="screenonly">
          <Button variant="primary" onClick={csv}>
            Download CSV
          </Button>
          <Button onClick={() => window.print()}>Print report</Button>
          <Paged
            headers={[...headers, "Detail"]}
            rows={result.map((r) => [
              ...r.row,
              <Link to={"/" + slug(type) + "?record=" + r.id}>View entry</Link>,
            ])}
          />
        </div>
        <div className="printonly">
          <p>
            {q.get("from") || "Beginning"} through {q.get("until") || "latest"}{" "}
            · {year ? "FY " + year : "All years"}
          </p>
          <table>
            <thead>
              <tr>
                {headers.map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {result.map((r) => (
                <tr key={r.id}>
                  {r.row.map((c, i) => (
                    <td key={i}>{c}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
