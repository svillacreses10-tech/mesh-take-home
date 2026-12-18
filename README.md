# mesh-take-home
Mesh Solutions Architect take-home assessment

# STRIDE
Local Mesh sandbox interview project. Node 24 and pnpm 11.25.0.

## Run
From this folder, run `pnpm install --frozen-lockfile` on a fresh checkout and `pnpm dev`.
Open http://127.0.0.1:3000. Stop with Ctrl+C.

- / displays the $50 Aero Runner concept.
- /merchant reserves the order activity view.
- /developer reports local configuration presence.
- /api/health returns only sandbox readiness flags.

## Verify
Run `pnpm test`, `pnpm typecheck`, `pnpm build`, then `node scripts/smoke.mjs`.
The smoke test starts a temporary loopback server and checks the four routes.

## Configuration
Copy .env.example to .env.local when sandbox access is available. Use only sandbox values.
Never commit tokens, secrets, or raw connection payloads. No credentials are required for the preview.
The readiness check tests presence only. It makes no requests to Mesh.

## Next milestone
Wire up server-side Link token creation, Coinbase connection and portfolio retrieval.
Add persistent orders and payment attempts before enabling checkout.
Only verified server-side transfer status should release an order for fulfillment.
