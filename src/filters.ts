import { type Entry, type Store } from "./domain";
export const slug = (s: string) => s.toLowerCase().replaceAll(" ", "-");
export function matches(e: Entry, q: URLSearchParams) {
  return (
    (!q.get("project") || e.project === q.get("project")) &&
    (!q.get("from") || e.date >= q.get("from")!) &&
    (!q.get("until") || e.date <= q.get("until")!) &&
    (!q.get("donor") || e.donor === q.get("donor")) &&
    (!q.get("item") || e.item === q.get("item")) &&
    (!q.get("person") || e.person === q.get("person"))
  );
}
export function periodStock(s: Store, item: string, q: URLSearchParams) {
  return s.entries
    .filter(
      (e) =>
        e.item === item &&
        (!q.get("project") || e.project === q.get("project")) &&
        (!q.get("until") || e.date <= q.get("until")!),
    )
    .reduce((a, e) => a + e.qty, 0);
}
