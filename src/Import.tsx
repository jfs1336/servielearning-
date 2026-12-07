import { useState } from "react";
import type { Store, Role } from "./domain";
import { useSave } from "./service";
import { Button, Table } from "./ui";
const sample =
  "Donor name,City\nMarigold Circle,Pune\n,Delhi\nAster Community Trust,Kochi\nMarigold Circle,Pune";
function parse(csv: string) {
  const rows: string[][] = [];
  let row: string[] = [],
    value = "",
    quoted = false;
  for (let i = 0; i < csv.length; i++) {
    const c = csv[i];
    if (c === '"') {
      if (quoted && csv[i + 1] === '"') {
        value += '"';
        i++;
      } else quoted = !quoted;
    } else if (c === "," && !quoted) {
      row.push(value);
      value = "";
    } else if (c === "\n" && !quoted) {
      rows.push([...row, value.trim()]);
      row = [];
      value = "";
    } else value += c;
  }
  if (quoted) throw Error("Unclosed quoted CSV field.");
  if (value || row.length) rows.push([...row, value.trim()]);
  return rows;
}
export default function Import({ s, role }: { s: Store; role: Role }) {
  const [data, set] = useState<string[][]>([]),
    [file, name] = useState(""),
    [col, map] = useState(0),
    [preview, show] = useState(false),
    [msg, tell] = useState(""),
    save = useSave(role);
  function load(text: string, filename: string) {
    const rows = parse(text);
    if (rows.length < 2)
      throw Error("Include a header and at least one donor row.");
    set(rows);
    name(filename);
    map(0);
    show(false);
    tell("");
  }
  const seen = new Set(s.donors.map((d) => d.name.toLowerCase()));
  const checked = data.slice(1).map((r) => {
    const n = (r[col] || "").trim(),
      key = n.toLowerCase(),
      status = !n
        ? "Invalid · missing name"
        : seen.has(key)
          ? "Duplicate"
          : "Valid";
    seen.add(key);
    return { n, status };
  });
  const valid = checked.filter((r) => r.status === "Valid").map((r) => r.n);
  return (
    <>
      <section className="panel">
        <h2>Import donor directory</h2>
        <p>
          Upload a CSV or try the sample with missing and duplicate names. Excel
          parsing and rollback are simulated.
        </p>
        <div className="filters">
          <label>
            CSV file
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f)
                  try {
                    load(await f.text(), f.name);
                  } catch (err) {
                    tell((err as Error).message);
                  }
              }}
            />
          </label>
          <Button onClick={() => load(sample, "sample-donors.csv")}>
            Use sample dataset
          </Button>
        </div>
        {!!data.length && (
          <>
            <label>
              Map donor name to column
              <select
                value={col}
                onChange={(e) => {
                  map(Number(e.target.value));
                  show(false);
                }}
              >
                {data[0].map((h, i) => (
                  <option key={i} value={i}>
                    {h}
                  </option>
                ))}
              </select>
            </label>
            <Button onClick={() => show(true)}>Preview rows</Button>
          </>
        )}
        {preview && (
          <>
            <Table
              headers={["Row", "Donor name", "Validation"]}
              rows={checked.map((r, i) => [i + 2, r.n || "—", r.status])}
            />
            <Button
              variant="primary"
              disabled={!valid.length || save.isPending}
              onClick={async () => {
                try {
                  await save.mutateAsync({
                    page: "Data import",
                    type: "Import donors",
                    values: { file },
                    rows: valid,
                  });
                  tell(valid.length + " donors imported.");
                  show(false);
                  set([]);
                } catch (e) {
                  tell((e as Error).message);
                }
              }}
            >
              Confirm {valid.length} valid rows
            </Button>
          </>
        )}
        <p role="status">{msg}</p>
      </section>
      <section className="panel">
        <h2>Import history</h2>
        <Table
          headers={["Date", "Source file", "Imported donors"]}
          rows={[...s.imports].reverse().map((i) => [i.date, i.file, i.count])}
        />
      </section>
    </>
  );
}
