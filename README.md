# mesh-take-home
Mesh Solutions Architect take-home assessment

# STRIDE
Mesh sandbox interview preview. Node 24 and pnpm 11.25.0.

## Run
From this folder, run `pnpm install --frozen-lockfile` on a fresh checkout and `pnpm dev`.
Open http://127.0.0.1:3000. Stop with Ctrl+C.

- / displays the $50 Aero Runner concept.
- /merchant reserves the order activity view.
- /developer shows the planned payment route. Credential checks appear only in local development.
- /api/health reports app health in production. It does not verify Mesh connectivity.

## Verify
Run `pnpm test`, `pnpm typecheck`, `pnpm build`, then `pnpm smoke`.
The smoke test starts a temporary loopback server and checks the four routes.

## Deploy to Vercel

1. Import the GitHub repository into Vercel and select the main branch.
2. Keep the root directory at the repository root and the framework set to Next.js.
3. Leave install, build and output settings at their defaults. The repository supplies the commands in vercel.json and selects Node 24 in package.json.
4. Deploy without environment variables. The current preview does not use Mesh credentials, a database or webhooks.
5. Open /, /merchant and /developer. Verify that /api/health returns HTTP 200 with `{"environment":"sandbox","status":"ok"}`.

The preview requests no search indexing. Anyone with access to the URL can still view it unless you enable deployment protection in Vercel.
Keep real customer data out of the demo. Checkout and Coinbase connection are still pending.

## Configuration
Copy .env.example to .env.local when sandbox access is available. Use only sandbox values.
Never commit tokens, secrets, or raw connection payloads. No credentials are required for the preview.
The readiness check tests presence only. It makes no requests to Mesh.

## Next milestone
Wire up server-side Link token creation, Coinbase connection and portfolio retrieval.
Add persistent orders and payment attempts before enabling checkout.
Only verified server-side transfer status should release an order for fulfillment.
