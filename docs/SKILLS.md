# Project skills

Installed locally through `npx skills add` for Codex; see `.agents/skills` and `skills-lock.json` for the exact tracked revision. Consult instructions before the listed work.

| Skill                         | Official source             | Use                                                     | Status                                                    |
| ----------------------------- | --------------------------- | ------------------------------------------------------- | --------------------------------------------------------- |
| `neon`                        | `neondatabase/agent-skills` | Neon platform overview before cloud design              | Installed in `.agents/skills/neon`                        |
| `neon-postgres`               | `neondatabase/agent-skills` | Connections, drivers, schema, migration, branches, cost | Installed in `.agents/skills/neon-postgres`               |
| `vercel-react-best-practices` | `vercel-labs/agent-skills`  | React/Next.js pages and data fetching                   | Installed in `.agents/skills/vercel-react-best-practices` |

The current official Neon repository lists no separate `neon-postgres-branches` identifier; branch guidance is inside `neon-postgres`. Scraping, database indexing, UI/UX Pro Max, anti-slop, and knowledge graph skills were considered but not installed: they add little to Phase 1 or need further source/security evaluation. The linked Markdown docs provide the needed persistent context. Neon's optional Codex plugin and MCP integrations are not configured; use them only when cloud management becomes necessary, after reviewing current official documentation and permissions.

Installed revisions: Neon `d3601d9e1f9398b96a1ee25047bafba5f04199eb`; Vercel `5a37a6329fbad3666c3207392a6a7c0110e92efb`. The Vercel skill metadata reports version 1.0.0. The official `miqdadbadjuber/anti-slop` repository exposes `antislop` and `antislop-ui`; these were reviewed but deferred until UI work. `nextlevelbuilder/ui-ux-pro-max-skill` exists and its instructions were reviewed, but CLI listing stalled while cloning, so its installation identifier remains unverified and it was not installed.
