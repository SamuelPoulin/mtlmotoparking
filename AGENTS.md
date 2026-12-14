# AGENTS

- Create migrations with `bun x drizzle-kit generate`. Production applies them on startup (`railpack.json` runs `bun run db:migrate`), so don't run `migrate`, `push` or `db:migrate` unless asked: `.env` points at the production database.
- If `main` gets a new migration before your branch merges, delete yours, rebase and regenerate it. Drizzle skips migrations older than the last one applied, so hand-merging the journal can drop yours.
- Ship drops and renames in a later PR, once no deployed code uses the column.
