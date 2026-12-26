# Share a heavy job slot

Two coding sessions can coordinate builds with Node.js 18+ and a shared private local directory. No background service is needed. Pick a dedicated slot path outside the repositories. Every participating agent must use the same path.

Check CPU load, memory pressure, free disk, existing evidence and the user's limits first. If the host is busy, work serially. Under pressure defer optional builds and extra agents. Leave mandatory checks pending and say what can resume them. A free slot says nothing about unregistered jobs.

```sh
node capacity.mjs status /path/to/private/heavy
node capacity.mjs claim /path/to/private/heavy 900
node capacity.mjs release /path/to/private/heavy OWNER_ID
```

Only start the job on `claimed`. Keep the returned owner ID private and release it on completion, error or interruption. Check the expiry (Unix milliseconds) and bound the job to finish before it. Claims last at most four hours. Expiry permits recovery after a crash. It cannot stop an overrun. If a slot is malformed or stuck, confirm ownership and activity before manual recovery. Never delete another agent's claim.

Use a trusted local filesystem with atomic directory rename. Treat network shares and Windows/WSL crossings as advisory until tested on both hosts. Avoid per-repository slots for machine-wide limits.

## Daily and weekly limits

Run `node capacity.mjs budget demo personal /path/to/private/usage.json`. Keep a single current report per provider, account alias and window. Here is a synthetic example. Use consistent units for the remaining amount and reserve.

```json
[
  { "provider": "demo", "account": "personal", "window": "weekly", "source": "manual", "observed": "2026-05-04T09:55:00.000Z", "reset": "2026-05-05T10:00:00.000Z", "remaining": 12, "reserve": 10 }
]
```

Reports older than an hour, conflicting reports, expired windows and missing readings return `unknown`. Never infer quota from local token counts, cost estimates or elapsed time. Stop at an exhausted limit. If either window is near reserve, defer optional runs. Do not switch accounts or providers to continue. Keep account identifiers, limits and raw reports out of shared evidence.
