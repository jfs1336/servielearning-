import { Link, useSearchParams } from "react-router-dom";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  totals,
  money,
  canRead,
  type Store,
  type Role,
  type Page,
} from "./domain";
import { matches, slug, periodStock } from "./filters";
import { Table } from "./ui";
import { Filters } from "./FilterBar";
export default function Overview({ s, role }: { s: Store; role: Role }) {
  const [q] = useSearchParams(),
    rows = s.entries.filter((e) => matches(e, q)),
    t = totals(rows);
  function link(page: Page, extra: Record<string, string> = {}) {
    const p = new URLSearchParams(q);
    Object.entries(extra).forEach(([k, v]) => p.set(k, v));
    return "/" + slug(page) + "?" + p;
  }
  const finance = canRead(role, "Finance"),
    inventory = canRead(role, "Inventory");
  const projects = s.projects.filter(
    (p) => !q.get("project") || p.id === q.get("project"),
  );
  const closing = totals(
    s.entries.filter(
      (e) =>
        (!q.get("project") || q.get("project") === e.project) &&
        (!q.get("until") || e.date <= q.get("until")!),
    ),
  ).cash;
  const cards: [string, string, string, string][] = [];
  if (finance)
    cards.push(
      ["Funds received", money(t.income), "Finance", "income"],
      ["Programme expenses", money(t.expense), "Finance", "expense"],
      ["Available cash", money(closing), "Finance", "balance"],
    );
  cards.push([
    "Active projects",
    String(projects.filter((p) => p.status === "Active").length),
    "Projects",
    "active",
  ]);
  if (canRead(role, "Beneficiaries"))
    cards.push([
      "Beneficiaries reached",
      String(
        new Set(
          rows
            .filter((e) => e.kind === "Distribution" && e.person)
            .map((e) => e.person),
        ).size,
      ),
      "Beneficiaries",
      "reached",
    ]);
  if (inventory)
    cards.push([
      "Low-stock items",
      String(s.items.filter((i) => periodStock(s, i.id, q) <= i.min).length),
      "Inventory",
      "low",
    ]);
  const series = [...new Set(rows.filter((e) => e.paise).map((e) => e.date))]
    .sort()
    .map((date) => {
      const t = totals(rows.filter((e) => e.date === date));
      return { date, Income: t.income / 100, Expenses: t.expense / 100 };
    });
  return (
    <>
      <Filters s={s} />
      <section className="metrics">
        {cards.map(([label, value, page, metric]) => (
          <Link
            className="metric"
            key={label}
            to={link(page as Page, { metric })}
          >
            <span>
              {label} <b aria-hidden="true">↗</b>
            </span>
            <strong>{value}</strong>
          </Link>
        ))}
      </section>
      <div className="overviewgrid">
        {finance && (
          <section className="panel">
            <div className="row">
              <div>
                <h2>Financial activity</h2>
                <p>Income and expenses · Indian rupees</p>
              </div>
            </div>
            <div className="legend">
              ● Income　<span>● Expenses</span>
            </div>
            {series.length ? (
              <ResponsiveContainer width="100%" height={210}>
                <AreaChart
                  data={series}
                  margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                >
                  <CartesianGrid vertical={false} stroke="#e3e6eb" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(d) => d.slice(5)}
                    fontSize={12}
                  />
                  <YAxis
                    width={45}
                    tickFormatter={(n) => n / 1000 + "k"}
                    fontSize={12}
                  />
                  <Tooltip />
                  <Area
                    dataKey="Income"
                    stroke="#294b91"
                    fill="#dae4f7"
                    strokeWidth={3}
                    isAnimationActive={false}
                  />
                  <Area
                    dataKey="Expenses"
                    stroke="#a35330"
                    fill="#f0dacc"
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <p>No transactions in this period.</p>
            )}
            <details>
              <summary>View chart data</summary>
              <Table
                headers={["Date", "Income", "Expenses"]}
                rows={series.map((r) => [
                  r.date,
                  money(r.Income * 100),
                  money(r.Expenses * 100),
                ])}
              />
            </details>
          </section>
        )}
        <section className="panel programmes">
          <h2>Programme portfolio</h2>
          {projects.map((p, i) => (
            <Link key={p.id} to={link("Projects", { project: p.id })}>
              <i>{["◒", "▥", "◇"][i % 3]}</i>
              <div>
                <strong>{p.name}</strong>
                <small>{p.coordinator}</small>
              </div>
              <b>›</b>
            </Link>
          ))}
        </section>
      </div>
      <section className="panel">
        <h2>Recent activity</h2>
        <Table
          headers={["Date", "Activity", "Programme", "Value"]}
          rows={[...rows]
            .reverse()
            .filter((e) =>
              e.paise ? finance : inventory || canRead(role, "Distributions"),
            )
            .slice(0, 5)
            .map((e) => [
              e.date,
              <Link
                to={link(
                  e.paise
                    ? "Finance"
                    : inventory
                      ? "Inventory"
                      : "Distributions",
                  { record: e.id },
                )}
              >
                {e.kind}
              </Link>,
              s.projects.find((p) => p.id === e.project)?.name,
              e.paise
                ? money(e.paise)
                : e.qty + " " + s.items.find((i) => i.id === e.item)?.unit,
            ])}
        />
      </section>
    </>
  );
}
