# mesh-take-home
Mesh Solutions Architect take-home assessment

# STRIDE
Mesh sandbox interview preview. Node 24 and pnpm 11.25.0.

## Run
From this folder, run `pnpm install --frozen-lockfile` on a fresh checkout and `pnpm dev`.
Open http://127.0.0.1:3000. Stop with Ctrl+C.

- / displays the $50 Aero Runner concept.
- /merchant shows the simulated payments and blocked checkouts recorded in this browser.
- /developer reconstructs example events from those browser records. Credential checks appear only in local development.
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
Keep real customer data out of the demo. The storefront simulates both checkout and the Coinbase connection.

## Configuration
Copy .env.example to .env.local when sandbox access is available. Use only sandbox values.
Never commit tokens, secrets, or raw connection payloads. No credentials are required for the preview.
The readiness check tests presence only. It makes no requests to Mesh.

## V0.5.2 local integration preparation

In Developer, expand **Backend validation · Local mock** and select **Run mock backend check**. This rehearsal uses generated test credentials and an in-memory database. It cannot call Mesh or change storefront data. With the local dev server running on port 3000 in mock mode, run `node scripts/mock-api.mjs` for HTTP checks.

The storefront and console remain simulations even if the backend mode changes. Each $50 pair is grouped by size and color. The mock server prices the bag, checks USDC while retrieving holdings, and checks again when preparing a payment. The low account holds only 20 USDC. One order creates one payment with a ten-second pending period. Only confirmed payments add to volume. Search Developer by any part of a reference. The separate local sandbox preparation and rehearsal still use the fixed one-pair test case.

Browser requests with X-Stride-Demo set to 1 use stateless mock link and holdings routes in development and production. The console measures these browser round trips and models the corresponding Mesh payloads. A funded purchase starts a connection session and a separate payment session. Older records have no measurements. All other integration POST requests return 404 in production builds. Use the same local origin and JSON requests from the browser for the first three routes.

| Route | Purpose |
| --- | --- |
| /api/mesh/check | Rehearse mock responses, an altered webhook, a valid one and a duplicate. |
| /api/mesh/link | Send only a purpose of connect or payment. The server supplies the anonymous shopper ID, creates a payment reference and fixes the 50 USDC Ethereum destination for payments. A Link token alone does not move funds. |
| /api/mesh/holdings | Supply accessToken from the connected account. In mock mode use demo-funded or demo-low. Returns filtered positions. Holdings alone do not guarantee withdrawal eligibility. |
| /api/mesh/webhook | Accept a signed transfer notification in sandbox mode. Match the shopper, payment reference, provider, asset, network and destination. Check the delivered amount on success. |

The default backend mode is mock. In local sandbox mode, set MESH_MODE=sandbox with a client ID and sandbox key in .env.local. Use the optional Coinbase integration ID only after verifying it in the sandbox. Payment sessions also require the webhook secret. Keep the dev server private. To test delivery, forward only the webhook path through an HTTPS endpoint.

The local SQLite ledger under data/ stores payment references, states and delivery IDs. It is separate from browser demo history. The hosted integration needs shared durable storage, authenticated sessions, order-level retry protection and a status lookup for missed webhooks before enabling these routes. No automatic fulfillment is enabled.

## Next milestone

Connect the Web SDK, validate the Coinbase provider and account fields, confirm sandbox fees, then verify a complete purchase with real sandbox callbacks. Inspect actual pending and failed payloads before relaxing any field requirements. Replace the simulated activity with redacted server events.

See [Link tokens](https://docs.meshconnect.com/build/fetch-link-token), [holdings](https://docs.meshconnect.com/api-reference/portfolio/get-holdings) and [webhooks](https://docs.meshconnect.com/resources/webhooks).
