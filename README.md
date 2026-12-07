# NGO360 staff workspace

A responsive frontend preview for one fictional NGO. The desktop Python app remains a separate entry point. The web app stores its own fictional records in this browser under `ngo360.workspace.v1`. It starts in the Administrator overview. Use **Switch preview role** to enter through the demo sign-in screen.

## Run locally

Use Node.js 24 and npm. From the project folder:

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

Open the local URL printed by Vite. Use `npm test` for posting and permission checks, `npm run build` for TypeScript and the production bundle, and `npm run preview` to serve that build. Use localhost or HTTPS for browser storage locking. Run the original desktop app separately with `python frontend.py`.

## Try the workflows

- **Donations:** choose **Record monetary donation**, select a donor and programme, enter ₹1,000 and a reference. Open the donor's name in Donors to see their history. Search Finance for the reference and compare available cash on Overview.
- **Finance:** record an expense, then reverse the posted entry. The compensating entry keeps the original in the ledger. A transfer changes the two account balances and contributes zero to income, expenses and combined cash.
- **Inventory:** receive 10 kg of rice through Inventory, or choose **Receive in-kind donation** to attribute the receipt to a donor. Distribute 5 kg to a programme or its enrolled recipient. Try a quantity greater than available stock to see the validation error.
- **Overview:** select a programme and date range, then open a metric. Income and expenses reflect the period. Available cash and stock are closing balances through the end date, including earlier postings. Active projects show current status. Reached counts distinct recipient references on distributions.
- **Directory:** Projects links to programme activity. Beneficiaries links sample references to their assistance history. Director sees programme-level beneficiary summaries.
- **Reports:** select financial, stock or distribution records, filter by programme, dates, financial year, category and search. CSV and print include every matching row across all pages. The browser print dialog can save to PDF.
- **Data import:** choose the bundled sample or upload a donor CSV. Map its name column, preview results and confirm valid rows. Duplicates and missing names are excluded. Inspect import history and the donor directory.
- **Administration:** create a sample user, change their role or active status, then open Audit. Staff administration is separate from the six fixed role previews. Reload to check persistence. **Reset demo data** asks for confirmation and restores the initial fictional dataset.

## Role previews

| Role                | Available workflows                                                |
| ------------------- | ------------------------------------------------------------------ |
| Administrator       | All modules and actions                                            |
| Director            | Read-only programme, donor, financial, stock and summary reporting |
| Finance Manager     | Maintain donors, post donations, expenses, transfers and reversals |
| Inventory Manager   | Receive stock, confirm distributions and view inventory reports    |
| Project Coordinator | Maintain programmes and enrolments, inspect assistance records     |
| Volunteer           | Read-only project directory                                        |

The role map is in `src/domain.ts`. These are demonstration permissions. The browser holds the full fictional dataset. A production backend must authenticate staff, enforce row and field visibility, and restrict beneficiary identifiers independently.

## Data and proposed API

`src/domain.ts` defines Store, Entry, Action and Role. Monetary values are signed integer paise. Stock changes are signed quantities linked to a unit-bearing item. Each donation or distribution is one journal entry used by all views. Browser writes run under a Web Lock, read the latest snapshot and replace one storage key after validation. Reports and import load on demand.

`src/service.ts` supplies typed mock and Axios adapters. Each module queries the workspace with its feature key. A successful command invalidates all workspace views because one posting may affect several modules.

| Proposed endpoint                                                  | Contract                                                                                                                                                                    |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET /api/v1/workspace?page=Finance                                 | Return a role-filtered Store projection. Arrays the role cannot access must be empty or contain explicitly permitted summaries.                                             |
| POST /api/v1/commands                                              | Accept Action with page, type, values and optional import rows. Return 204 on commit. Money form inputs are rupee strings validated and converted to paise at the boundary. |
| GET /api/v1/entries?project=&from=&until=&category=&cursor=&limit= | Future server-side pagination. Return entries, total and nextCursor. The preview paginates locally.                                                                         |
| POST /api/v1/imports/preview                                       | Future typed row validation. Return row number, mapped values, validation status and preview token.                                                                         |
| GET /api/v1/reports/export                                         | Future native Excel and PDF responses using the same report filters and permissions.                                                                                        |

A live API should return 401 for expired authentication, 403 for denied actions, 409 for duplicate submissions or conflicting stock updates, and 422 with `{message, fields: Record<string,string>}` for validation errors. Enforce role checks before loading any private records. Validate record references, ledger rules and quantities on the server. Add idempotency keys for retried financial postings, reversals, distributions and imports.

Distribution confirmation must lock stock, check the available quantity and recipient, save the issue and audit it in one database transaction. Import confirmation must revalidate the preview against current records and commit accepted rows, history and audit together. Donation posting and financial reversal also need transactional consistency.

To integrate a backend, implement the workspace and command contracts behind `/api/v1`, configure authenticated requests and error mapping in the Axios adapter, then set `VITE_DATA_SOURCE=api` before starting or building Vite. The existing desktop API has a different contract. Its workspace and session endpoints cannot be used directly for this web preview.
