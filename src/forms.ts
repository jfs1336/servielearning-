import { day, roles, type Store } from "./domain";
import type { Field } from "./ui";
export function fieldsFor(type: string, s: Store): Field[] {
  const select = (
    key: string,
    label: string,
    opts: { id: string; name: string }[],
  ): Field => ({ key, label, options: opts.map((x) => [x.id, x.name]) });
  const choices = (
    key: string,
    label: string,
    opts: readonly string[],
  ): Field => ({ key, label, options: opts.map((x) => [x, x]) });
  const project = select("project", "Programme", s.projects),
    date = { key: "date", label: "Date", type: "date", value: day },
    name = { key: "name", label: "Name" },
    donor = select("donor", "Donor", s.donors),
    item = select(
      "item",
      "Item and unit",
      s.items.map((i) => ({ ...i, name: i.name + " (" + i.unit + ")" })),
    ),
    qty = { key: "quantity", label: "Quantity", type: "number" },
    amount = { key: "amount", label: "Amount (₹)", type: "number" },
    account = choices("account", "Account", ["Bank", "Cash"]),
    location = {
      key: "location",
      label: "Stock location",
      value: "Central store",
    },
    reference = { key: "reference", label: "Reference" },
    staff = { key: "staff", label: "Responsible staff" };
  switch (type) {
    case "Donation":
      return [
        donor,
        project,
        date,
        amount,
        account,
        choices("method", "Payment method", [
          "Bank transfer",
          "UPI",
          "Cash",
          "Cheque",
        ]),
        reference,
        choices("verified", "Verification", ["Pending", "Verified"]),
      ];
    case "Goods":
      return [donor, project, date, item, qty, location];
    case "Expense":
      return [project, date, amount, account, reference];
    case "Transfer":
      return [
        project,
        date,
        amount,
        account,
        choices("to", "Destination account", ["Cash", "Bank"]),
        reference,
      ];
    case "Reversal":
      return [
        select(
          "original",
          "Posted entry",
          s.entries
            .filter(
              (e) =>
                ["Expense", "Donation"].includes(e.kind) &&
                !s.entries.some((r) => r.original === e.id),
            )
            .map((e) => ({
              id: e.id,
              name:
                e.date +
                " · " +
                e.kind +
                " · ₹" +
                Math.abs(e.paise / 100) +
                " · " +
                e.reference,
            })),
        ),
      ];
    case "Receipt":
      return [project, date, item, qty, location, staff];
    case "Distribution":
      return [
        project,
        date,
        item,
        qty,
        {
          ...select("person", "Recipient", [
            { id: "", name: "Programme allocation" },
            ...s.people,
          ]),
          optional: true,
        },
        location,
        staff,
      ];
    case "Create project":
      return [
        name,
        { key: "coordinator", label: "Coordinator" },
        { key: "budget", label: "Budget (₹)", type: "number" },
      ];
    case "Enrol beneficiary":
      return [name, project, date];
    case "Create user":
      return [name, choices("role", "Role", roles)];
    case "Update user":
      return [
        select("user", "User", s.users),
        choices("role", "Role", roles),
        choices("active", "Account status", ["Active", "Inactive"]),
      ];
    default:
      return [name];
  }
}
