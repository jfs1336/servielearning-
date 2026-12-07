import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type ButtonHTMLAttributes,
} from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import type { Values } from "./domain";
const buttonVariants = cva("btn", {
  variants: { variant: { primary: "primary", secondary: "secondary" } },
  defaultVariants: { variant: "secondary" },
});
export function Button({
  asChild,
  variant,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  asChild?: boolean;
  variant?: "primary" | "secondary";
}) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      className={buttonVariants({ variant }) + " " + className}
      {...props}
    />
  );
}
export type Field = {
  key: string;
  label: string;
  options?: [string, string][];
  type?: string;
  value?: string;
  optional?: boolean;
};
export function Editor({
  title,
  fields,
  onSave,
  close,
}: {
  title: string;
  fields: Field[];
  onSave: (v: Values) => Promise<void>;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current!;
    const trigger = document.activeElement as HTMLElement;
    d.showModal();
    return () => {
      d.close();
      trigger?.focus();
    };
  }, []);
  const schema = z.object(
    Object.fromEntries(
      fields.map((f) => [
        f.key,
        f.optional
          ? z.string()
          : z.string().trim().min(1, "This field is required."),
      ]),
    ),
  );
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: Object.fromEntries(
      fields.map((f) => [f.key, f.value ?? f.options?.[0]?.[0] ?? ""]),
    ),
  });
  return (
    <dialog ref={dialog} onCancel={close} aria-labelledby="dialog-heading">
      <form
        noValidate
        onSubmit={handleSubmit(async (v) => {
          try {
            await onSave(v);
            close();
          } catch (e) {
            setError("root", { message: (e as Error).message });
          }
        })}
      >
        <div className="row">
          <h2 id="dialog-heading">{title}</h2>
          <button type="button" onClick={close} aria-label="Close dialog">
            ×
          </button>
        </div>
        <div className="formgrid">
          {fields.map((f) => (
            <label key={f.key}>
              {f.label}
              {f.options ? (
                <select {...register(f.key)} aria-describedby={f.key + "err"}>
                  {f.options.map(([v, n]) => (
                    <option key={v} value={v}>
                      {n}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  {...register(f.key)}
                  type={f.type || "text"}
                  step="any"
                  aria-describedby={f.key + "err"}
                />
              )}
              <small id={f.key + "err"} className="error">
                {errors[f.key]?.message as string}
              </small>
            </label>
          ))}
        </div>
        <p role="alert" className="error">
          {errors.root?.message}
        </p>
        <Button type="submit" variant="primary" disabled={isSubmitting}>
          Confirm
        </Button>
      </form>
    </dialog>
  );
}
export function Table({
  headers,
  rows,
  empty = "No matching records.",
}: {
  headers: string[];
  rows: ReactNode[][];
  empty?: string;
}) {
  return (
    <div
      className="tablebox"
      role="region"
      aria-label={headers.join(", ")}
      tabIndex={0}
    >
      <table>
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p>{empty}</p>}
    </div>
  );
}
export function Paged({
  headers,
  rows,
}: {
  headers: string[];
  rows: ReactNode[][];
}) {
  const [page, set] = useState(0);
  const max = Math.max(0, Math.ceil(rows.length / 8) - 1),
    p = Math.min(page, max);
  return (
    <>
      <Table headers={headers} rows={rows.slice(8 * p, 8 * p + 8)} />
      <footer>
        <span>
          {rows.length} records · Page {p + 1} of {max + 1}
        </span>
        <Button disabled={!p} onClick={() => set(p - 1)}>
          Previous
        </Button>
        <Button disabled={p >= max} onClick={() => set(p + 1)}>
          Next
        </Button>
      </footer>
    </>
  );
}
