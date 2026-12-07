# AGENTS.md
- Business rules (fees, 0% loan schedule) live in src/lib/mutuelle.ts with tests beside it — single source of truth.
- Data currently lives in src/lib/store.ts (browser storage) as a temporary layer; replace with Lovable Cloud tables + auth next.
