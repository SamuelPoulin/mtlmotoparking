# AGENTS

- Create migrations with `bun x drizzle-kit generate`. Production applies them on deploy, so don't apply them (`migrate`/`push`/`db:migrate`) unless asked.
- If `main` gets a new migration first, regenerate yours instead of merging the journal.
- In a new worktree, set up env from `.env.template` as the README describes instead of copying env files from another checkout.
