import test from "node:test";
import assert from "node:assert/strict";
import {
  seed,
  stock,
  totals,
  apply,
  day,
  canRead,
  canWrite,
} from "../src/domain.ts";
test("cash and stock reconcile through posting and reversal", () => {
  const s = seed(),
    opening = totals(s.entries).cash,
    initial = stock(s, "rice");
  const post = (page, type, values) =>
    apply(
      s,
      { page, type, values: { date: day, project: "p1", ...values } },
      "Administrator",
    );
  post("Donations", "Donation", { amount: "1000", donor: "d1" });
  assert.equal(totals(s.entries).cash, opening + 100000);
  post("Finance", "Expense", { amount: "100" });
  assert.equal(totals(s.entries).cash, opening + 90000);
  post("Finance", "Reversal", { original: s.entries.at(-1).id });
  post("Finance", "Transfer", { amount: "75", account: "Bank", to: "Cash" });
  post("Donations", "Goods", { item: "rice", quantity: "10", donor: "d1" });
  assert.equal(stock(s, "rice"), initial + 10);
  post("Distributions", "Distribution", {
    item: "rice",
    quantity: "5",
    person: "b1",
  });
  assert.equal(stock(s, "rice"), initial + 5);
  const count = s.entries.length;
  assert.throws(
    () =>
      post("Distributions", "Distribution", {
        item: "rice",
        quantity: "1000000",
      }),
    /available/,
  );
  assert.equal(s.entries.length, count);
  assert.equal(totals(s.entries).cash, opening + 100000);
});
test("preview roles restrict operations", () => {
  assert.equal(canRead("Volunteer", "Finance"), false);
  assert.equal(canWrite("Director", "Finance"), false);
  assert.equal(canWrite("Inventory Manager", "Distributions"), true);
});
