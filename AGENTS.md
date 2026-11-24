<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Traceability rules (status order, immutability, audit hash chain) are enforced by Postgres triggers, not the client — the database is the source of truth and RLS + triggers cannot be bypassed from the UI.
- Multi-table writes that must be atomic (coleta + pesagem) go through a security-invoker SQL function (`registrar_coleta`) so RLS still applies.
- List/detail reads use PostgREST embedded selects (`COLETA_SELECT` in `src/lib/queries.ts`) and dashboard aggregates use `metricas_painel()` — never per-row follow-up queries (no N+1).
- Data is read from the browser Supabase client under RLS; access is granted by rows in `user_roles` (`is_servidor`), never by profile fields.
- Uploaded photos/receipts live in the private `registros` bucket; store the object path in the row and resolve with batched signed URLs.
- Mobile action buttons go in `ThumbBar` (fixed above the bottom nav) so every primary action is in the thumb zone.
- Incentive rates live in `incentivos_material` and change only via `atualizar_incentivos()`; a trigger writes the immutable `incentivos_historico` row and seals it in the audit chain, so rate history cannot be skipped by the client.
- Spreadsheet imports are parsed in the browser (SheetJS loaded with dynamic import; CSV via our own parser to keep pt-BR numbers intact) and validated by pure functions in `src/lib/importar-incentivos.ts`; saving still goes through `atualizar_incentivos()` so history and audit rules apply.
- AI review of incentive imports runs in an admin-checked `createServerFn` (`analise-incentivos.functions.ts`): numbers come from the deterministic stats in `estatisticas-incentivos.ts`, the AI Gateway model only classifies/explains them via strict structured output, and AI failure never blocks saving.
- Official-source reference catalogs live in `referencias-slu.ts`; they do not overwrite audited destination records, and reimbursement calculations are separate from editable material rates to avoid mixing sales estimates with contractual payments.
