# Mesh integration status

[Overview](../README.md) · [Architecture](architecture.md) · [Testing](testing.md)

## Target purchase

One Aero Runner 01 costs **$50**. The target is a Coinbase payment in USDC over Ethereum to the following test wallet through Mesh Link.

```text
0x0Ff0000f0A0f0000F0F000000000ffFf00f0F0f0
```

The [checkout configuration](../src/lib/checkout.ts) supplies the destination. The [Link request builder](../src/lib/link.ts) supplies the network ID and transfer options. The demo assumes 1 USDC per dollar and zero fees. Validate fees and the received amount in the sandbox.

## Integration map

| Step | STRIDE V0.5.3 | Sandbox work remaining |
| --- | --- | --- |
| Connect | `POST /api/mesh/link` with purpose `connect` returns a mock token | Request `POST /api/v1/linktoken` and open the Web SDK with the returned token |
| Authorize | The shopper selects a sample account | Connect Coinbase in Link and verify the actual `onIntegrationConnected` payload |
| Read portfolio | `POST /api/mesh/holdings` returns sample positions | Use the connected account token with `POST /api/v1/holdings/get` and validate the returned positions |
| Check balance | STRIDE prices the bag and returns eligibility with the mock holdings | Apply the same decision to sandbox holdings and handle missing USDC |
| Prepare payment | A second Link request in payment mode carries the total and transaction ID | Start the payment session in Link and confirm the account, network, amount and destination |
| Submit | A demo approval starts the pending period | Inspect `onTransferFinished` and verify the status semantics before relying on it |
| Resolve | The console models a webhook and the browser derives the outcome after ten seconds | Register a reachable webhook, verify signatures and match the transfer to the order before updating the merchant view |

The [Mesh client](../src/server/mesh.ts) contains an unverified sandbox transport. The Web SDK is installed. The storefront does not launch it yet.

## Which mode is active?

- **Hosted and local storefront** — The [browser client](../src/lib/demo.ts) sends `X-Stride-Demo: 1` on Link and holdings calls. This selects mock responses even when backend credentials are present. The client submits the bag and a demo account identifier for balance checks and payment preparation.
- **Local development only** — The [server routes](../src/app/api/mesh/%5Boperation%5D/route.ts) also support separate requests without the demo header. Connection requests take `purpose: "connect"`. Holdings and payment preparation require an account access token and bag items (size, color index and quantity). The sandbox branch accepts `coinbase` (default) or `sandboxCoinbase` as the account type. Payment preparation also requires `purpose: "payment"`. The server recalculates the amount, checks holdings again and records the expected cents per transaction. These paths have been tested with a fake transport. Sandbox settlement remains unverified.
- **Production build** — Integration POST requests without the demo header, the rehearsal and webhook receiver are disabled. The hosted preview cannot receive sandbox callbacks. The health endpoint’s sandbox label identifies the target environment. It does not prove authentication.

## Local configuration once access is available

Copy [the example environment file](../.env.example) to `.env.local` in the repository root. Keep the development server private. Restart after changing configuration.

| Variable | Purpose |
| --- | --- |
| `MESH_MODE` | Defaults to `mock`. Use `sandbox` only for separate local integration tests. |
| `MESH_CLIENT_ID` | Server-side client identifier |
| `MESH_SANDBOX_API_KEY` | Server-side sandbox credential |
| `MESH_WEBHOOK_SECRET` | Required for local sandbox payment preparation and signature verification |
| `MESH_COINBASE_INTEGRATION_ID` | Optional provider ID, once verified for the sandbox |

Use sandbox values only. Keep keys, tokens and unredacted responses out of source control, screenshots and console logs. The server targets `https://sandbox-integration-api.meshconnect.com`. It has no live payment mode.

## Sandbox acceptance checklist

- [ ] Authenticate a server request, obtain a Link token and launch the SDK.
- [ ] Connect a sandbox Coinbase account and compare the displayed portfolio with the API response.
- [ ] Confirm an empty account stops before payment. Verify the demo account picker can be removed from this path.
- [ ] Submit one $50 shoe purchase in Link using USDC on Ethereum. Check the test address and any fees.
- [ ] Verify the actual callback and signed webhook payloads. Expose only the webhook path over HTTPS for local delivery testing.
- [ ] Match the transaction ID, amount, asset, provider, network and destination. Confirm repeat delivery cannot credit the sale twice.
- [ ] Show the verified result in Merchant and Developer. Distinguish measured events from any remaining simulations.

## Reference material

[Link tokens](https://docs.meshconnect.com/build/fetch-link-token) · [Web SDK](https://github.com/FrontFin/mesh-web-sdk) · [Holdings](https://docs.meshconnect.com/api-reference/portfolio/get-holdings) · [Webhooks](https://docs.meshconnect.com/resources/webhooks) · [Sandbox accounts](https://docs.meshconnect.com/resources/sandbox-testnets)
