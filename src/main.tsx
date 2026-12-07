import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  NavLink,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { canRead, pages, roles, type Page, type Role } from "./domain";
import { slug } from "./filters";
import { useWorkspace, reset } from "./service";
const Overview = lazy(() => import("./Overview"));
import Records from "./Records";
import { Button } from "./ui";
import "./style.css";
const Reports = lazy(() => import("./Reports")),
  Import = lazy(() => import("./Import"));
const groups = [
  ["Workspace", ["Overview", "Projects", "Beneficiaries"]],
  [
    "Operations",
    ["Donors", "Donations", "Finance", "Inventory", "Distributions"],
  ],
  ["Management", ["Reports", "Data import", "Users", "Audit"]],
] as const;
const paths = [
  "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  "M4 20v-3a5 5 0 0 1 10 0v3 M9 4a3 3 0 1 0 .1 0 M16 6a3 3 0 0 1 0 6 M17 14q4 0 4 6",
  "M3 10h18v4H3z M5 14v7h14v-7 M12 10v11 M12 10Q1 7 7 4q3-1 5 6q4-9 7-5q2 4-7 5",
  "M3 8l9-5 9 5z M5 11v7m5-7v7m5-7v7m4-7v7 M3 21h18",
  "M3 7l9-4 9 4v11l-9 4-9-4z M3 7l9 4 9-4 M12 11v11",
  "M2 6h12v12H2z M14 10h4l4 4v4h-8 M6 20a2 2 0 1 0 0-4a2 2 0 1 0 0 4 M18 20a2 2 0 1 0 0-4a2 2 0 1 0 0 4",
  "M12 20S1 14 3 8q2-7 9-1q7-6 9 1q2 6-9 12",
  "M3 6h7l2 3h9v11H3z",
  "M4 20h17 M7 16v-4 M12 16V6 M17 16V9",
  "M4 15v6h16v-6 M12 16V3m-5 5l5-5 5 5",
  "M3 20q0-8 7-8t7 8 M10 4a4 4 0 1 0 .1 0 M18 8h5m-2.5-2.5v5",
  "M5 3h14v18H5z M8 8h8 M8 12h8 M8 16h5",
];
function Icon({ page }: { page: Page }) {
  return (
    <svg
      aria-hidden="true"
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d={paths[pages.indexOf(page)]} />
    </svg>
  );
}
function Brand() {
  return (
    <strong className="brand">
      <svg aria-hidden="true" viewBox="0 0 32 32" width="34" height="34">
        <rect width="32" height="32" rx="8" fill="#fff" />
        <path d="M6 18Q17 20 18 7Q7 7 6 18Z" fill="#335691" />
        <path d="M12 25Q24 25 26 13Q13 13 12 25Z" fill="#ba743d" />
      </svg>
      NGO<span>360</span>
    </strong>
  );
}
const descriptions: Record<Page, string> = {
  Overview: "Track funding, programme delivery and community reach.",
  Donors: "Explore donor relationships and contribution history.",
  Donations: "Trace monetary gifts and in-kind contributions.",
  Finance: "Reconcile programme funds and posted transactions.",
  Projects: "Review programme budgets, coordinators and delivery.",
  Inventory: "Monitor quantities, thresholds and stock movements.",
  Distributions: "Trace supplies from inventory to their recipients.",
  Beneficiaries: "Review enrolment and programme assistance.",
  Reports: "Filter, inspect and export operational records.",
  "Data import": "Map and validate donor records before importing.",
  Users: "Manage demo staff accounts and preview roles.",
  Audit: "Review recorded changes to the demo workspace.",
};
function App() {
  const [role, setRole] = useState<Role>(() => {
    const r = sessionStorage.getItem("ngo-role");
    return roles.includes(r as Role) ? (r as Role) : "Administrator";
  });
  const [menu, toggle] = useState(false),
    loc = useLocation(),
    nav = useNavigate(),
    heading = useRef<HTMLHeadingElement>(null);
  const page = pages.find((p) => "/" + slug(p) === loc.pathname) || "Overview",
    signin = loc.pathname === "/sign-in",
    query = useWorkspace(page);
  useEffect(() => {
    toggle(false);
    heading.current?.focus();
    document.title = (signin ? "Role preview" : page) + " · NGO360";
  }, [loc.pathname, signin, page]);
  if (signin)
    return (
      <main className="signin">
        <div>
          <Brand />
          <h1>Staff sign-in</h1>
          <p>Choose a demo role to explore the fictional workspace.</p>
          <label>
            Frontend preview role
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
            >
              {roles.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
          <Button
            variant="primary"
            onClick={() => {
              sessionStorage.setItem("ngo-role", role);
              nav(role === "Volunteer" ? "/projects" : "/overview");
            }}
          >
            Enter workspace →
          </Button>
        </div>
      </main>
    );
  if (!canRead(role, page))
    return (
      <Navigate replace to={role === "Volunteer" ? "/projects" : "/overview"} />
    );
  return (
    <div className="app">
      <a className="skip" href="#content">
        Skip to content
      </a>
      <aside className={menu ? "open" : ""}>
        <Brand />
        <nav aria-label="Staff navigation">
          {groups.map(
            ([title, items]) =>
              items.some((p) => canRead(role, p)) && (
                <section key={title}>
                  <h2>{title}</h2>
                  {items
                    .filter((p) => canRead(role, p))
                    .map((p) => (
                      <NavLink
                        className={page === p ? "selected" : ""}
                        key={p}
                        to={"/" + slug(p)}
                        onClick={() => toggle(false)}
                      >
                        <Icon page={p} />
                        {p}
                      </NavLink>
                    ))}
                </section>
              ),
          )}
        </nav>
        <button
          className="reset"
          onClick={() => {
            if (
              confirm(
                "Reset all fictional records to the original sample dataset?",
              )
            )
              void reset();
          }}
        >
          Reset demo data
        </button>
      </aside>
      <div className="workspace">
        <header>
          <button
            className="hamburger"
            aria-expanded={menu}
            onClick={() => toggle(!menu)}
          >
            ☰ Menu
          </button>
          <span className="crumb">
            Workspace　/　<b>{page}</b>
          </span>
          <NavLink to="/sign-in" className="profile">
            <span className="avatar">
              {role
                .split(" ")
                .map((x) => x[0])
                .join("")}
            </span>
            <div>
              <b>{role}</b>
              <small>Switch preview role</small>
            </div>
            ⌄
          </NavLink>
        </header>
        <main id="content" tabIndex={-1}>
          <div className="heading">
            <div>
              <h1 ref={heading} tabIndex={-1}>
                {page === "Overview" ? "Executive overview" : page}
              </h1>
              <p>{descriptions[page]}</p>
            </div>
            <span className="preview">Frontend preview</span>
          </div>
          {query.isPending ? (
            <p role="status">Loading workspace…</p>
          ) : query.isError ? (
            <p role="alert">
              Could not load the workspace.{" "}
              <Button onClick={() => query.refetch()}>Retry</Button>
            </p>
          ) : (
            <Suspense fallback={<p role="status">Loading module…</p>}>
              {page === "Overview" ? (
                <Overview s={query.data} role={role} />
              ) : page === "Reports" ? (
                <Reports s={query.data} role={role} />
              ) : page === "Data import" ? (
                <Import s={query.data} role={role} />
              ) : (
                <Records
                  key={loc.pathname}
                  s={query.data}
                  role={role}
                  page={page}
                />
              )}
            </Suspense>
          )}
        </main>
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={new QueryClient()}>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </QueryClientProvider>,
);
