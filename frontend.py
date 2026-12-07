"""Desktop frontend for the local service-learning workspace."""
from datetime import date
from pathlib import Path
import tkinter as tk
from tkinter import messagebox, ttk

from backend import SCHEMA
from workspace_api import local_api


class Workspace:
    def __init__(self, root, service):
        self.root = root
        self.service = service
        self.token = None
        root.title("Service Learning")
        root.geometry("1020x650")
        root.minsize(680, 520)
        style = ttk.Style()
        style.theme_use("clam")
        style.configure("Title.TLabel", font=("Segoe UI", 22, "bold"), foreground="#194c42")
        style.configure("TButton", padding=(12, 7))
        style.configure("Treeview", rowheight=31)
        self.login_screen()

    def clear(self):
        for widget in self.root.winfo_children():
            widget.destroy()

    def login_screen(self):
        self.clear()
        if self.token:
            try:
                self.service.request("DELETE", "session", self.token)
            except ValueError:
                pass
            self.token = None
        setup = self.service.request("GET", "workspace")
        box = ttk.Frame(self.root, padding=30)
        box.place(relx=.5, rely=.5, anchor="center")
        ttk.Label(box, text="Service Learning", style="Title.TLabel").pack(anchor="w")
        ttk.Label(box, text="Create your administrator account" if setup else "Sign in to your workspace").pack(anchor="w", pady=(0, 18))
        fields = []
        for label in ("Username", "Password"):
            ttk.Label(box, text=label).pack(anchor="w")
            entry = ttk.Entry(box, width=38, show="*" if label == "Password" else "")
            entry.pack(pady=(2, 10), ipady=5)
            fields.append(entry)
        sample = tk.BooleanVar()
        if setup:
            ttk.Checkbutton(box, text="Include sample records", variable=sample).pack(anchor="w")

        def submit(event=None):
            name, pw = (field.get() for field in fields)
            try:
                if setup:
                    self.service.request("POST", "workspace", body=dict(name=name.strip(), pw=pw.strip(), sample=sample.get()))
                    pw = pw.strip()
                self.token = self.service.request("POST", "session", body=dict(name=name, pw=pw))
                self.dashboard()
            except (ValueError, OSError) as error:
                messagebox.showerror("Account", str(error))
        fields[0].focus_set()
        fields[1].bind("<Return>", submit)
        ttk.Button(box, text="Create workspace" if setup else "Sign in", command=submit).pack(fill="x", pady=12)

    def dashboard(self):
        self.clear()
        bar = ttk.Frame(self.root, padding=16)
        bar.pack(fill="x")
        ttk.Label(bar, text="Service Learning", style="Title.TLabel").pack(side="left")
        ttk.Button(bar, text="Sign out", command=self.login_screen).pack(side="right")
        actor, self.modules = self.service.request("GET", "session", self.token)
        ttk.Label(bar, text=f"{actor['Name']}  ·  {actor['Role']}").pack(side="right", padx=15)
        self.body = ttk.Frame(self.root, padding=18)
        self.body.pack(side="right", expand=True, fill="both")
        nav = ttk.Frame(self.root, padding=8)
        nav.pack(side="left", fill="y")
        modules = self.modules
        for key in modules:
            ttk.Button(nav, text=key, command=lambda k=key: self.open_module(k)).pack(fill="x", pady=1)
        if modules:
            self.open_module(next(iter(modules)))
        else:
            ttk.Label(self.body, text="Your role has no assigned modules.").pack()

    def references(self, kind):
        if isinstance(kind, str) and kind.startswith(("@", "?")) and kind[1:] in self.modules:
            return {r["id"]: r["Name"] for r in self.service.request("GET", "records/" + kind[1:], self.token)}
        return {}

    def open_module(self, key):
        try:
            rows = self.service.request("GET", "records/" + key, self.token)
        except ValueError:
            self.login_screen()
            return
        for widget in self.body.winfo_children():
            widget.destroy()
        header = ttk.Frame(self.body)
        header.pack(fill="x", pady=(0, 16))
        ttk.Label(header, text=key, style="Title.TLabel").pack(side="left")
        schema = SCHEMA.get(key, {})
        columns = [c for c in schema if c != "Password"]
        if key == "Inventory":
            columns.append("Available")
        columns = columns or (["Time", "Staff", "Action"] if key == "Audit" else ["File", "Module", "Rows"])
        frame = ttk.Frame(self.body)
        frame.pack(fill="both", expand=True)
        table = ttk.Treeview(frame, columns=columns, show="headings", selectmode="browse")
        frame.columnconfigure(0, weight=1)
        frame.rowconfigure(0, weight=1)
        table.grid(row=0, column=0, sticky="nsew")
        for orient, axis, pos, sticky in [("horizontal", "x", (1, 0), "ew"), ("vertical", "y", (0, 1), "ns")]:
            scroll = ttk.Scrollbar(frame, orient=orient, command=getattr(table, axis+"view"))
            scroll.grid(row=pos[0], column=pos[1], sticky=sticky)
            table.configure(**{axis+"scrollcommand": scroll.set})
        for c in columns:
            table.heading(c, text=c)
            table.column(c, width=140, minwidth=105)
        refs = {c: self.references(schema.get(c)) for c in columns}
        for row in rows:
            table.insert("", "end", iid=row["id"], values=[refs[c].get(row.get(c), row.get(c, "")) for c in columns])
        ttk.Label(self.body, text=f"{len(rows)} records").pack(anchor="w", pady=8)
        if schema and self.modules.get(key):
            ttk.Button(header, text="Add record", command=lambda: self.form(key)).pack(side="right")
            if key in ("Projects", "Donors", "Inventory", "Beneficiaries", "Users"):
                def edit():
                    selected = table.selection()
                    if selected:
                        self.form(key, next(r for r in rows if r["id"] == selected[0]))
                    else:
                        messagebox.showinfo("Edit record", "Select a record first.")
                ttk.Button(header, text="Edit selected", command=edit).pack(side="right", padx=6)

    def form(self, key, record=None):
        win = tk.Toplevel(self.root)
        win.title(("Edit" if record else "Add") + " record · " + key)
        win.transient(self.root)
        win.grab_set()
        panel = ttk.Frame(win, padding=20)
        panel.pack(fill="both", expand=True)
        values = {}
        maps = {}
        for i, (field, kind) in enumerate(SCHEMA[key].items()):
            ttk.Label(panel, text=field).grid(row=i, column=0, sticky="w", padx=(0, 18))
            initial = (record or {}).get(field, date.today().isoformat() if kind == "date" else "")
            choices = None
            if isinstance(kind, list):
                choices = kind
                initial = initial or choices[0]
            elif kind.startswith(("@", "?")):
                refs = self.references(kind)
                if refs or kind[1:] in self.modules:
                    maps[field] = {v: k for k, v in refs.items()}
                    choices = ([""] if kind.startswith("?") else []) + list(maps[field])
                    initial = refs.get(initial, "")
                else:
                    ttk.Label(panel, text="Enter record ID").grid(row=i, column=2)
            var = tk.StringVar(value=initial)
            values[field] = var
            if choices is None:
                widget = ttk.Entry(panel, textvariable=var, show="*" if kind == "password" else "")
            else:
                widget = ttk.Combobox(panel, values=choices, textvariable=var, state="readonly")
            widget.grid(row=i, column=1, sticky="ew", pady=4)

        def save():
            data = {f: maps.get(f, {}).get(v.get(), v.get()) for f, v in values.items()}
            try:
                path = "records/" + key
                if record:
                    path += "/" + record["id"]
                self.service.request("PUT" if record else "POST", path, self.token, data)
            except (ValueError, OSError) as error:
                messagebox.showerror("Save record", str(error), parent=win)
                return
            win.destroy()
            self.open_module(key)
        ttk.Button(panel, text="Save record", command=save).grid(row=len(values), column=1, sticky="e", pady=(12, 0))


if __name__ == "__main__":
    root = tk.Tk()
    with local_api(Path(__file__).with_name("workspace.json")) as client:
        Workspace(root, client)
        root.mainloop()

