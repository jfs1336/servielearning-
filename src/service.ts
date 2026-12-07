import axios from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  apply,
  seed,
  type Action,
  type Store,
  type Role,
  type Page,
} from "./domain";
const key = "ngo360.workspace.v1";
function read(): Store {
  const raw = localStorage.getItem(key);
  if (raw) return JSON.parse(raw);
  const data = seed();
  localStorage.setItem(key, JSON.stringify(data));
  return data;
}
interface Service {
  load: (page: Page) => Promise<Store>;
  save: (a: Action, role: Role) => Promise<void>;
}
const mock: Service = {
  async load() {
    return read();
  },
  async save(a, role) {
    await navigator.locks.request(key, () => {
      const data = read();
      apply(data, a, role);
      localStorage.setItem(key, JSON.stringify(data));
    });
  },
};
const http = axios.create({ baseURL: "/api/v1" });
const remote: Service = {
  async load(page) {
    return (await http.get<Store>("/workspace", { params: { page } })).data;
  },
  async save(action) {
    await http.post("/commands", action);
  },
};
const service = import.meta.env.VITE_DATA_SOURCE === "api" ? remote : mock;
export const useWorkspace = (page: Page) =>
  useQuery({
    queryKey: ["workspace", page],
    queryFn: () => service.load(page),
  });
export function useSave(role: Role) {
  const q = useQueryClient();
  return useMutation({
    mutationFn: (a: Action) => service.save(a, role),
    onSuccess: () => q.invalidateQueries({ queryKey: ["workspace"] }),
  });
}
export async function reset() {
  await navigator.locks.request(key, () => localStorage.removeItem(key));
  location.assign("/");
}
