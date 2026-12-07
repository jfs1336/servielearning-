export const roles = [
  "Administrator",
  "Director",
  "Finance Manager",
  "Inventory Manager",
  "Project Coordinator",
  "Volunteer",
] as const;
export type Role = (typeof roles)[number];
export const pages = [
  "Overview",
  "Donors",
  "Donations",
  "Finance",
  "Inventory",
  "Distributions",
  "Beneficiaries",
  "Projects",
  "Reports",
  "Data import",
  "Users",
  "Audit",
] as const;
export type Page = (typeof pages)[number];
const grants: Record<Role, readonly Page[]> = {
  Administrator: pages,
  Director: [
    "Overview",
    "Donors",
    "Donations",
    "Finance",
    "Inventory",
    "Beneficiaries",
    "Projects",
    "Reports",
  ],
  "Finance Manager": [
    "Overview",
    "Donors",
    "Donations",
    "Finance",
    "Projects",
    "Reports",
  ],
  "Inventory Manager": [
    "Overview",
    "Inventory",
    "Distributions",
    "Projects",
    "Reports",
  ],
  "Project Coordinator": [
    "Overview",
    "Projects",
    "Beneficiaries",
    "Distributions",
    "Reports",
  ],
  Volunteer: ["Projects"],
};
export const canRead = (role: Role, p: Page) => grants[role].includes(p);
export const canWrite = (role: Role, p: Page) =>
  role === "Administrator" ||
  (role === "Finance Manager" &&
    ["Finance", "Donations", "Donors"].includes(p)) ||
  (role === "Inventory Manager" &&
    ["Inventory", "Distributions"].includes(p)) ||
  (role === "Project Coordinator" && ["Projects", "Beneficiaries"].includes(p));
export const day = new Date().toLocaleDateString("en-CA");
export const money = (paise: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: paise % 100 ? 2 : 0,
  }).format(paise / 100);
export type EntryKind =
  | "Donation"
  | "Goods"
  | "Receipt"
  | "Distribution"
  | "Expense"
  | "Transfer"
  | "Opening"
  | "Reversal";
export type Entry = {
  id: string;
  date: string;
  project: string;
  kind: EntryKind;
  paise: number;
  qty: number;
  item: string;
  donor: string;
  account: string;
  to: string;
  reference: string;
  method: string;
  verified: boolean;
  person: string;
  location: string;
  staff: string;
  original?: string;
};
export type Store = {
  projects: {
    id: string;
    name: string;
    coordinator: string;
    budget: number;
    status: "Active" | "Completed";
  }[];
  donors: { id: string; name: string }[];
  items: {
    id: string;
    name: string;
    unit: string;
    min: number;
    expiry: string;
  }[];
  people: {
    id: string;
    name: string;
    project: string;
    date: string;
    status: "Enrolled" | "Completed";
  }[];
  entries: Entry[];
  users: { id: string; name: string; role: Role; active: boolean }[];
  audit: { id: string; date: string; action: string }[];
  imports: { id: string; date: string; file: string; count: number }[];
};
export type Values = Record<string, string>;
export type Action = {
  page: Page;
  type: string;
  values: Values;
  rows?: string[];
};
export const id = () => crypto.randomUUID();
export function entry(values: Partial<Entry> & Pick<Entry, "kind">): Entry {
  return {
    id: id(),
    date: day,
    project: "p1",
    paise: 0,
    qty: 0,
    item: "",
    donor: "",
    account: "Bank",
    to: "",
    reference: "",
    method: "",
    verified: false,
    person: "",
    location: "",
    staff: "Demo staff",
    ...values,
  };
}
export function seed(): Store {
  const projects: Store["projects"] = [
    {
      id: "p1",
      name: "Community kitchens",
      coordinator: "Meera Rao",
      budget: 24000000,
      status: "Active",
    },
    {
      id: "p2",
      name: "Learning circles",
      coordinator: "Arun Dev",
      budget: 18000000,
      status: "Active",
    },
    {
      id: "p3",
      name: "Neighbourhood outreach",
      coordinator: "Tara Sen",
      budget: 12000000,
      status: "Active",
    },
  ];
  const donors = [
    { id: "d1", name: "Aster Community Trust" },
    { id: "d2", name: "Juniper Foundation" },
    { id: "d3", name: "Riverbend Collective" },
  ];
  const entries: Entry[] = [];
  for (let i = 0; i < 6; i++) {
    const d = new Date();
    d.setDate(d.getDate() - 7 * (5 - i));
    const date = d.toLocaleDateString("en-CA");
    entries.push(
      entry({
        kind: "Donation",
        date,
        donor: donors[i % 3].id,
        project: projects[i % 3].id,
        paise: [1800000, 2400000, 2000000, 3200000, 2700000, 3600000][i],
        method: "Bank transfer",
        verified: true,
        reference: "BNK-" + (408 + i),
      }),
      entry({
        kind: "Expense",
        date,
        project: projects[i % 3].id,
        paise: -[850000, 900000, 1200000, 1500000, 1250000, 1700000][i],
        reference: "Programme supplies",
      }),
    );
  }
  entries.push(
    entry({
      kind: "Receipt",
      item: "rice",
      qty: 80,
      location: "Central store",
    }),
    entry({
      kind: "Distribution",
      item: "rice",
      qty: -5,
      person: "b1",
      location: "North centre",
    }),
  );
  return {
    projects,
    donors,
    entries,
    items: [
      { id: "rice", name: "Rice", unit: "kg", min: 20, expiry: "" },
      { id: "kits", name: "Learning kits", unit: "kits", min: 10, expiry: "" },
    ],
    people: [
      {
        id: "b1",
        name: "Household 014",
        project: "p1",
        date: day,
        status: "Enrolled",
      },
    ],
    users: roles.map((role, i) => ({
      id: "u" + i,
      name: [
        "Meera Rao",
        "Dev Shah",
        "Tara Sen",
        "Ira Das",
        "Arun Dev",
        "Kiran Roy",
      ][i],
      role,
      active: true,
    })),
    audit: [
      { id: id(), date: day, action: "Created fictional demo workspace" },
    ],
    imports: [],
  };
}
export const stock = (s: Store, item: string) =>
  s.entries.filter((e) => e.item === item).reduce((a, e) => a + e.qty, 0);
export function totals(entries: Entry[]) {
  const sum = (kind: EntryKind) =>
    entries.filter((e) => e.kind === kind).reduce((a, e) => a + e.paise, 0);
  const reversed = (kind: EntryKind) =>
    entries
      .filter((e) => e.kind === "Reversal" && e.reference === kind)
      .reduce((a, e) => a + e.paise, 0);
  return {
    income: sum("Donation") + reversed("Donation"),
    expense: -(sum("Expense") + reversed("Expense")),
    cash: entries.reduce(
      (a, e) => a + (e.kind === "Transfer" ? 0 : e.paise),
      0,
    ),
  };
}
export function apply(s: Store, action: Action, role: Role) {
  const { page, type, values: v } = action;
  if (!canWrite(role, page))
    throw Error("Your preview role cannot make this change.");
  const ref = () => {
    if (!v.name?.trim()) throw Error("Enter a name.");
    return { id: id(), name: v.name.trim() };
  };
  if (page === "Donors") s.donors.push(ref());
  else if (page === "Projects")
    s.projects.push({
      ...ref(),
      coordinator: v.coordinator,
      budget: amount(v.budget),
      status: "Active",
    });
  else if (page === "Beneficiaries")
    s.people.push({
      ...ref(),
      project: v.project,
      date: v.date,
      status: "Enrolled",
    });
  else if (page === "Users") {
    if (!roles.includes(v.role as Role)) throw Error("Choose a valid role.");
    const user = s.users.find((u) => u.id === v.user);
    if (user)
      Object.assign(user, { role: v.role, active: v.active === "Active" });
    else s.users.push({ ...ref(), role: v.role as Role, active: true });
  } else if (page === "Data import") {
    const names = action.rows || [];
    if (
      !names.length ||
      names.some(
        (n) =>
          !n.trim() ||
          s.donors.some((d) => d.name.toLowerCase() === n.toLowerCase()),
      ) ||
      new Set(names.map((n) => n.toLowerCase())).size !== names.length
    )
      throw Error("Review the import preview again.");
    s.donors.push(...names.map((name) => ({ id: id(), name })));
    s.imports.push({ id: id(), date: day, file: v.file, count: names.length });
  } else if (type === "Reversal") {
    const old = s.entries.find((e) => e.id === v.original);
    if (
      !old ||
      !["Expense", "Donation"].includes(old.kind) ||
      s.entries.some((e) => e.original === old.id)
    )
      throw Error("Choose an unreversed posted entry.");
    s.entries.push(
      entry({
        ...old,
        id: id(),
        date: day,
        original: old.id,
        kind: "Reversal",
        paise: -old.paise,
        reference: old.kind,
      }),
    );
  } else {
    const e = entry({
      kind: type as EntryKind,
      date: v.date,
      project: v.project,
      donor: v.donor || "",
      item: v.item || "",
      person: v.person || "",
      staff: v.staff || role,
      location: v.location || "",
      reference: v.reference || "",
      method: v.method || "",
      account: v.account || "Bank",
      to: v.to || "",
      verified: v.verified === "Verified",
    });
    if (!s.projects.some((p) => p.id === e.project))
      throw Error("Choose a programme.");
    if (
      ["Donation", "Goods"].includes(type) &&
      !s.donors.some((d) => d.id === e.donor)
    )
      throw Error("Choose a donor.");
    if (["Donation", "Expense", "Transfer"].includes(type))
      e.paise = amount(v.amount) * (type === "Expense" ? -1 : 1);
    if (type === "Transfer" && e.to === e.account)
      throw Error("Choose two different accounts.");
    if (["Goods", "Receipt", "Distribution"].includes(type)) {
      const item = s.items.find((i) => i.id === e.item);
      if (!item) throw Error("Select a stock item.");
      const qty = Number(v.quantity);
      if (!Number.isFinite(qty) || qty <= 0)
        throw Error("Enter a positive quantity.");
      if (type === "Distribution" && qty > stock(s, item.id))
        throw Error(
          "Only " +
            stock(s, item.id) +
            " " +
            item.unit +
            " available. Reduce the quantity.",
        );
      if (
        e.person &&
        !s.people.some((p) => p.id === e.person && p.project === e.project)
      )
        throw Error("Recipient belongs to a different programme.");
      e.qty = type === "Distribution" ? -qty : qty;
    }
    s.entries.push(e);
  }
  s.audit.push({ id: id(), date: day, action: role + " · " + type });
}
function amount(value: string) {
  if (
    !/^\d+(\.\d{1,2})?$/.test(value) ||
    !(Number(value) > 0) ||
    !Number.isSafeInteger(Math.round(Number(value) * 100))
  )
    throw Error("Enter a positive rupee amount with up to two decimal places.");
  return Math.round(Number(value) * 100);
}
