# Mesh integration status

[Overview](../README.md) · [Architecture](architecture.md) · [Testing](testing.md)

## Target purchase

One Aero Runner 01 costs **$50**. The target is a Coinbase payment in USDC over Ethereum to the following test wallet through Mesh Link.

```text
0x0Ff0000f0A0f0000F0F000000000ffFf00f0F0f0
```

The [checkout configuration](../src/lib/checkout.ts) supplies the destination. The [Link request builder](../src/lib/link.ts) supplies the network ID and transfer options. The demo assumes 1 USDC per dollar and zero fees. Validate fees and the received amount in the sandbox.

## Integration map

| Step | STRIDE V0.9 | Sandbox work remaining |
| --- | --- | --- |
| Connect | Local sandbox opens the Web SDK with a server-issued Link token | Verify any optional provider preselection |
| Authorize | The sandbox validates Coinbase and token presence on connection | Reconnect for a fresh check |
| Read portfolio | `POST /api/mesh/holdings` retrieves sandbox positions from `POST /api/v1/holdings/get` | Check the final quote in Mesh |
| Check balance | STRIDE prices the full bag and checks USDC only, treating missing USDC as zero | Mesh quotes fees separately |
| Prepare payment | A second Link request in payment mode carries the total and transaction ID | Review the quoted fees before authorizing in Link |
| Submit | The sandbox uses a second Link session, then checks the SDK callback against the order | Keep fulfillment disabled for test orders |
| Resolve | Local sandbox checkout checks transfer history via the backend. The mock console models a webhook | Register a reachable webhook, verify signatures and match the transfer to the order before updating the merchant view |

In local development, allow the storefront origin in Mesh, set the client ID and sandbox key in `.env.local`, and restart the server. Add a pair, continue to checkout, select **Mesh sandbox**, then **Connect with Mesh** and Coinbase. Allow the sandbox popup. Use only Mesh test accounts. The [connection component](../src/app/SandboxConnect.tsx) requests a connection with `mode: "sandbox"` and no demo header. The browser sends the account token and bag to the local holdings route with `X-Stride-Sandbox: 1`. The backend returns filtered positions and the balance decision. STRIDE does not persist the account token. Merchant reads sandbox orders from local SQLite. Developer still shows mock activity. The local dashboard has no merchant authentication and must remain on loopback.

## Which mode is active?

- **Hosted site and local Mock demo** — The [browser client](../src/lib/demo.ts) sends `X-Stride-Demo: 1` on Link and holdings calls. This selects mock responses even when backend credentials are present. The client submits the bag and a demo account identifier for balance checks and payment preparation.
- **Local development only** — The [server routes](../src/app/api/mesh/%5Boperation%5D/route.ts) also support separate requests without the demo header. Connection requests take `purpose: "connect"`. Holdings and payment preparation require an account access token and bag items (size, color index and quantity). The sandbox branch accepts `coinbase` (default) or `sandboxCoinbase` as the account type. Payment preparation also requires `purpose: "payment"`. The server recalculates the amount, checks holdings again and records the expected cents per transaction. The local checkout requests a sandbox payment session using the same sandbox header as holdings. It keeps the Coinbase connection in memory for that checkout only. After submission, the browser requests status for the current shopper and order. The server queries [Mesh transfer history](https://docs.meshconnect.com/api-reference/managed-transfers/get-transfers-initiated-by-mesh) by client transaction ID. A successful match requires the correct user, Coinbase source, Ethereum network, USDC, destination wallet and exact amount received. The local ledger stores the result. Pending checks stop after ten attempts and can be resumed manually. No webhook configuration is needed for this path.
- **Production build** — Integration POST requests without the demo header, the rehearsal and webhook receiver are disabled. The hosted preview cannot receive sandbox callbacks. The health endpoint’s sandbox label identifies the target environment. It does not prove authentication.

## Local configuration once access is available

Copy [the example environment file](../.env.example) to `.env.local` in the repository root. Keep the development server private. Restart after changing configuration.

| Variable | Purpose |
| --- | --- |
| `MESH_MODE` | Defaults to `mock`. Use `sandbox` only for separate local integration tests. |
| `MESH_CLIENT_ID` | Server-side client identifier |
| `MESH_SANDBOX_API_KEY` | Server-side sandbox credential |
| `MESH_WEBHOOK_SECRET` | Required for webhook verification. Optional for explicit local SDK submission without settlement. |
| `MESH_COINBASE_INTEGRATION_ID` | Optional provider ID, once verified for the sandbox |

Use sandbox values only. Keep keys, tokens and unredacted responses out of source control, screenshots and console logs. The server targets `https://sandbox-integration-api.meshconnect.com`. It has no live payment mode.

## Sandbox acceptance checklist

- [x] Authenticate a server request, obtain a Link token and launch the SDK.
- [x] Connect a sandbox Coinbase account and compare the displayed portfolio with the API response.
- [x] Confirm an empty account stops before payment. Verify the demo account picker can be removed from this path.
- [x] Submit a two-pair 100 USDC sandbox payment on Ethereum. Verify destination, fee display and SDK response.
- [ ] Verify the actual callback and signed webhook payloads. Expose only the webhook path over HTTPS for local delivery testing.
- [x] Match the transaction ID, amount, asset, provider, network and destination. Confirm repeat delivery cannot credit the sale twice.
- [x] Show verified orders in the local merchant dashboard separately from browser demos.
- [ ] Register a public HTTPS URL ending in `/api/mesh/webhook` only after configuring a dedicated callback receiver. The current deployed build disables this route.
- [ ] Show sandbox activity in Developer and distinguish measured events from simulations.

## Reference material

[Link tokens](https://docs.meshconnect.com/build/fetch-link-token) · [Web SDK](https://github.com/FrontFin/mesh-web-sdk) · [Holdings](https://docs.meshconnect.com/api-reference/portfolio/get-holdings) · [Webhooks](https://docs.meshconnect.com/resources/webhooks) · [Sandbox accounts](https://docs.meshconnect.com/resources/sandbox-testnets)

## Checkout improvements

- [ ] Investigate skipping the second Coinbase selection between portfolio review and payment. Preserve explicit payment approval and MFA.
