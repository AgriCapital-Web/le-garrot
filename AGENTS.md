# AGENTS.md
- Business rules (fees, 0% loan schedule) live in src/lib/mutuelle.ts with tests beside it — single source of truth.
- Data lives in Lovable Cloud tables; src/lib/store.ts maps rows and exposes async mutations + one TanStack Query key ["mutuelle"].
- Payments are recorded only by the kkiapay-verify edge function after verifying the transaction; clients never insert paiements.
- Death-claim outcome is computed from data at display time (issueDossier), never stored from client input.
- Roles live in user_roles (admin, bureau, adherent); the first account becomes admin via trigger.
