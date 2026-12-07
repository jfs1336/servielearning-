import { useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  canWrite,
  day,
  money,
  totals,
  type Page,
  type Store,
  type Role,
} from "./domain";
import { matches, periodStock } from "./filters";
import { useSave } from "./service";
import { Button, Editor, Paged } from "./ui";
import { fieldsFor } from "./forms";
import { Filters } from "./FilterBar";
const actions: Partial<Record<Page, string[]>> = {
  Donors: ["Add donor"],
  Donations: ["Donation", "Goods"],
  Finance: ["Expense", "Transfer", "Reversal"],
  Inventory: ["Receipt"],
  Distributions: ["Distribution"],
  Beneficiaries: ["Enrol beneficiary"],
  Projects: ["Create project"],
  Users: ["Create user", "Update user"],
};
const labels: Record<string, string> = {
  Donation: "Record monetary donation",
  Goods: "Receive in-kind donation",
  Expense: "Record expense",
  Receipt: "Receive stock",
  Distribution: "Distribute stock",
  Reversal: "Reverse entry",
};
export default function Records({
  s,
  page,
  role,
}: {
  s: Store;
  page: Page;
  role: Role;
}) {
  const [q] = useSearchParams(),
    [search, setSearch] = useState(""),
    [edit, setEdit] = useState(""),
    [notice, setNotice] = useState("");
  const save = useSave(role),
    metric = q.get("metric"),
    selected = q.get("project");
  const base = s.entries.filter((e) => matches(e, q)),
    record = q.get("record");
  const entries = base.filter((e) => !record || record === e.id).reverse();
  const programme = (id: string) =>
      s.projects.find((p) => p.id === id)?.name || "—",
    donor = (id: string) => s.donors.find((p) => p.id === id)?.name || "—",
    item = (id: string) => s.items.find((i) => i.id === id);
  let headers: string[] = [],
    rows: ReactNode[][] = [],
    summary: ReactNode = null;
  const activity = (path: string, key: string, id: string, label: string) => {
    const next = new URLSearchParams(q);
    next.set(key, id);
    next.delete("metric");
    return <Link to={"/" + path + "?" + next}>{label}</Link>;
  };
  const ledger = (kind: string, ref: string) =>
    !metric ||
    metric === "balance" ||
    (metric === "income" &&
      (kind === "Donation" || (kind === "Reversal" && ref === "Donation"))) ||
    (metric === "expense" &&
      (kind === "Expense" || (kind === "Reversal" && ref === "Expense")));
  if (page === "Finance") {
    const before = s.entries.filter(
      (e) =>
        (!selected || e.project === selected) &&
        q.get("from") &&
        e.date < q.get("from")!,
    );
    const opening = totals(before).cash,
      t = totals(base);
    summary = (
      <div className="summary">
        {[
          ["Opening", opening],
          ["Income", t.income],
          ["Expenses", t.expense],
          ["Closing", opening + t.cash],
          ...["Bank", "Cash"].map((a) => [
            a,
            [...before, ...base].reduce(
              (n, e) =>
                n +
                (e.account === a
                  ? e.kind === "Transfer"
                    ? -e.paise
                    : e.paise
                  : 0) +
                (e.kind === "Transfer" && e.to === a ? e.paise : 0),
              0,
            ),
          ]),
        ].map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <strong>{money(Number(v))}</strong>
          </div>
        ))}
      </div>
    );
    headers = ["Date", "Entry", "Programme", "Account", "Reference", "Amount"];
    rows = entries
      .filter((e) => e.paise && ledger(e.kind, e.reference))
      .map((e) => [
        e.date,
        e.kind,
        programme(e.project),
        e.account + (e.to ? " → " + e.to : ""),
        e.reference,
        money(e.paise),
      ]);
  } else if (page === "Donations") {
    headers = [
      "Date",
      "Donor",
      "Programme",
      "Type",
      "Amount / goods",
      "Method / destination",
      "Reference",
      "Receipt",
      "Verification",
    ];
    rows = entries
      .filter((e) => ["Donation", "Goods"].includes(e.kind))
      .map((e) => [
        e.date,
        donor(e.donor),
        programme(e.project),
        e.kind,
        e.paise
          ? money(e.paise)
          : e.qty + " " + item(e.item)?.unit + " " + item(e.item)?.name,
        e.method || e.location,
        e.reference || "—",
        "R-" + e.id.slice(0, 8),
        e.verified ? "Verified" : e.kind === "Goods" ? "Received" : "Pending",
      ]);
  } else if (page === "Donors") {
    headers = ["Donor", "Monetary donations", "In-kind deliveries"];
    rows = s.donors.map((d) => [
      activity("donations", "donor", d.id, d.name),
      money(totals(base.filter((e) => e.donor === d.id)).income),
      base.filter((e) => e.kind === "Goods" && e.donor === d.id).length,
    ]);
  } else if (page === "Inventory") {
    headers = ["Item", "Available", "Minimum", "Expiry", "Stock status"];
    rows = s.items
      .filter((i) => metric !== "low" || periodStock(s, i.id, q) <= i.min)
      .map((i) => [
        activity("inventory", "item", i.id, i.name),
        periodStock(s, i.id, q) + " " + i.unit,
        i.min + " " + i.unit,
        i.expiry || "—",
        periodStock(s, i.id, q) <= i.min ? "Low stock" : "In stock",
      ]);
    summary = (
      <>
        <h2>Stock levels</h2>
        <Paged headers={headers} rows={rows} />
        <h2>Stock movements</h2>
      </>
    );
    headers = ["Date", "Item", "Movement", "Quantity", "Location", "Staff"];
    rows = entries
      .filter((e) => e.qty)
      .map((e) => [
        e.date,
        item(e.item)?.name,
        e.kind,
        e.qty + " " + item(e.item)?.unit,
        e.location,
        e.staff,
      ]);
  } else if (page === "Distributions") {
    headers = [
      "Date",
      "Programme",
      "Recipient",
      "Item",
      "Quantity",
      "Location",
      "Staff",
    ];
    rows = entries
      .filter((e) => e.kind === "Distribution")
      .map((e) => [
        e.date,
        programme(e.project),
        s.people.find((p) => p.id === e.person)?.name || "Programme allocation",
        item(e.item)?.name,
        -e.qty + " " + item(e.item)?.unit,
        e.location,
        e.staff,
      ]);
  } else if (page === "Beneficiaries") {
    const people = s.people.filter(
      (p) =>
        (!selected || p.project === selected) &&
        (metric !== "reached" ||
          base.some((e) => e.kind === "Distribution" && e.person === p.id)),
    );
    if (role === "Director") {
      headers = ["Programme", "Enrolled", "Reached"];
      rows = s.projects
        .filter((p) => !selected || selected === p.id)
        .map((p) => [
          p.name,
          people.filter((b) => b.project === p.id).length,
          new Set(
            base
              .filter(
                (e) =>
                  e.project === p.id && e.kind === "Distribution" && e.person,
              )
              .map((e) => e.person),
          ).size,
        ]);
    } else {
      headers = [
        "Sample reference",
        "Programme",
        "Enrolled",
        "Status",
        "Assistance history",
      ];
      rows = people.map((p) => [
        p.name,
        programme(p.project),
        p.date,
        p.status,
        activity("distributions", "person", p.id, "View distributions"),
      ]);
    }
  } else if (page === "Projects") {
    headers = [
      "Programme",
      "Coordinator",
      "Status",
      "Budget",
      "Spending",
      "Activity",
    ];
    rows = s.projects
      .filter(
        (p) =>
          (!selected || selected === p.id) &&
          (metric !== "active" || p.status === "Active"),
      )
      .map((p) => [
        p.name,
        p.coordinator,
        p.status,
        money(p.budget),
        money(totals(base.filter((e) => e.project === p.id)).expense),
        role === "Volunteer"
          ? base.filter((e) => e.project === p.id).length
          : activity("reports", "project", p.id, "View report"),
      ]);
  } else if (page === "Users") {
    headers = ["Name", "Role", "Status"];
    rows = s.users.map((u) => [
      u.name,
      u.role,
      u.active ? "Active" : "Inactive",
    ]);
  } else {
    headers = ["Date", "Action"];
    rows = [...s.audit].reverse().map((a) => [a.date, a.action]);
  }
  const searchable = (c: ReactNode): string =>
    typeof c === "object" && c && "props" in c
      ? String((c.props as { children: unknown }).children)
      : String(c ?? "");
  return (
    <>
      {[
        "Finance",
        "Inventory",
        "Distributions",
        "Projects",
        "Donations",
        "Beneficiaries",
      ].includes(page) && <Filters s={s} />}
      <section className="panel">
        {q.get("donor") && <h2>{donor(q.get("donor")!)} · Donation history</h2>}
        {summary}
        <div className="row tools">
          <label>
            Search records
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={"Search " + page.toLowerCase()}
            />
          </label>
          <div>
            {canWrite(role, page) &&
              actions[page]?.map((a, i) => (
                <Button
                  key={a}
                  variant={i === 0 ? "primary" : "secondary"}
                  onClick={() => setEdit(a)}
                >
                  {labels[a] || a}
                </Button>
              ))}
          </div>
        </div>
        <Paged
          headers={headers}
          rows={rows.filter((r) =>
            r.some((c) =>
              searchable(c).toLowerCase().includes(search.toLowerCase()),
            ),
          )}
        />
        {["Users", "Audit"].includes(page) && (
          <p>
            Frontend preview. The future backend will enforce roles and retain
            durable audit records.
          </p>
        )}
      </section>
      <p role="status">{notice}</p>
      {edit && (
        <Editor
          title={labels[edit] || edit}
          fields={fieldsFor(edit, s)}
          close={() => setEdit("")}
          onSave={async (v) => {
            await save.mutateAsync({
              page,
              type: edit,
              values: { date: day, ...v },
            });
            setNotice((labels[edit] || edit) + " saved.");
          }}
        />
      )}
    </>
  );
}
