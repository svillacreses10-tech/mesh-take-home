# Mesh sandbox walkthrough

[Overview](../README.md) · [Architecture](architecture.md) · [Testing](testing.md)

## Run the sandbox

Allow about five minutes once you have a Mesh dashboard account with sandbox access. The [public preview](https://mesh-take-home.vercel.app/) runs Mock Demo only. You can review the code and try the public flow without an account.

1. Follow [Run locally](../README.md#run-locally) to install dependencies. If the dev server is running, stop it with Ctrl+C.
2. In the Mesh dashboard, open **Account → API keys**. Under **Allowed Link URLs**, save `http://127.0.0.1:3000`. Use this exact origin in your browser. Allow time for the change to propagate.
3. Copy [`.env.example`](../.env.example) to `.env.local` at the repository root if you do not already have one. Fill in `MESH_CLIENT_ID` and `MESH_SANDBOX_API_KEY` using your own client ID and sandbox API key. Leave the other defaults in place.
4. Run `pnpm dev` and open [The Hopper](http://127.0.0.1:3000/#hopper). Confirm **Mesh sandbox** in the header before checkout. The selector appears when both credentials are present and remembers your choice in this tab.
5. Choose one pair for **$50**. Select **Add to bag → Continue to checkout → Connect with Mesh**. Choose Coinbase, allow the sandbox pop-up and use a test account from the table below.
6. Inspect **Crypto portfolio** and the available USDC. Select **Review 50 USDC in Mesh**. The payment session preselects sandbox Coinbase. Review the amount and any fee shown by Link before approving the test transfer.
7. Wait for confirmation, then open [Merchant](http://127.0.0.1:3000/merchant). Find the order by reference and check its amount and settlement source. Choose **Inspect in Developer console** to follow the recorded events.

### Coinbase test accounts

| Username | What to demonstrate |
| --- | --- |
| `MeshUSDC` | A USDC-only portfolio for the $50 walkthrough. Check available USDC before submitting. |
| `Mesh2` | Empty portfolio. The backend blocks checkout before a transfer is submitted. |
| `Mesh` | A portfolio with several assets. Only USDC counts toward the purchase. |

Use the shared **test** password `Pass123` and code `123456` when prompted for MFA. These are [Mesh’s published sandbox credentials](https://docs.meshconnect.com/resources/sandbox-testnets). Keep personal logins, API keys and webhook secrets out of the sign-in form.

### Configuration and troubleshooting

| Setting or symptom | What to do |
| --- | --- |
| Only Mock Demo appears | Use the local development server, check the two required variables and restart. The production build intentionally disables sandbox routes. |
| Link does not open | Check the allowed origin including port, sandbox key and pop-up settings. The selector checks credential presence only. |
| `MESH_MODE` | Keep the default `mock`. The local sandbox UI explicitly selects sandbox requests for connection, holdings and payment. |
| `MESH_COINBASE_INTEGRATION_ID` | Optional provider override. Leave blank for the built-in sandbox Coinbase payment selection. |
| `MESH_WEBHOOK_SECRET` | Optional for checkout. Required only to verify signed deliveries. |
| Payment status remains unresolved | Use **Check payment status** or **Merchant → Refresh payment status** before attempting another payment. A missing result does not establish failure. |

Keep the development server on loopback. Sandbox dashboards share the local SQLite ledger and have no merchant login. Keep `.env.local`, account tokens and raw payloads out of Git, screenshots and logs.

## Integration map

| Action | Application code | Mesh interaction |
| --- | --- | --- |
| Start a connection | [SandboxConnect](../src/app/SandboxConnect.tsx) and [server client](../src/server/mesh.ts) | [Create Link token](https://docs.meshconnect.com/build/fetch-link-token) using `POST /api/v1/linktoken`, then launch the Web SDK |
| Read Coinbase holdings | [Cart validation](../src/server/cart.ts) | Send the connected account token and provider type to [`POST /api/v1/holdings/get`](https://docs.meshconnect.com/api-reference/portfolio/get-holdings) |
| Prepare payment | [Link options](../src/lib/link.ts) and [checkout settings](../src/lib/checkout.ts) | Recheck holdings, create a second Link token with the order ID and amount, then show the quote |
| Submit | [SandboxPayment](../src/app/SandboxPayment.tsx) | Observe the SDK callback and begin server verification |
| Verify | [Transfer lookup](../src/server/settlement.ts) and [ledger](../src/server/ledger.ts) | Query [Mesh transfer history](https://docs.meshconnect.com/api-reference/managed-transfers/get-transfers-initiated-by-mesh) or process a signed notification |

The required destination is `0x0Ff0000f0A0f0000F0F000000000ffFf00f0F0f0` on Ethereum. One Hopper sends **50 USDC** to the test wallet. A fee in Link can change the shopper’s total. The mock quote assumes zero fees.

## Verification record

- **Sandbox checkout** — Connected Coinbase through Mesh Link, retrieved the portfolio, submitted one Hopper for 50 USDC and confirmed the destination amount through transfer history. An empty test account also produced a blocked checkout.
- **Signed webhooks** — Separate $100 sandbox orders received pending and successful updates through a temporary HTTPS tunnel. The local ledger matched the notifications to their orders. The public Vercel site has no sandbox receiver.
- **Simulated decline** — Mock Demo reproduces a withdrawal limit after approval. The limit is an example chosen by the app. No deliberate Coinbase sandbox decline has been verified.
- **Automated tests** — [Webhook tests](../tests/webhook.test.mjs) exercise modified messages, duplicate delivery and failed transfers. They use local fixtures and require no Mesh account.

## Local webhook setup

Skip this section for the standard walkthrough. The checkout can verify settlement by polling. To demonstrate a new signed notification, use a separate [receiver](../scripts/webhook.mjs) alongside the local app.

1. Run `pnpm dev` and `pnpm webhook` in separate terminals from the same repository root. The receiver listens on `127.0.0.1:3101`.
2. Forward a public HTTPS tunnel only to port 3101. Preserve the raw request body and signature header. Keep port 3000 private.
3. In Mesh, register the tunnel origin followed by `/api/mesh/webhook` under **Sandbox Transfer Webhook Callback URI**. Update the registration if the public address changes.
4. Save the matching secret as `MESH_WEBHOOK_SECRET` in `.env.local`. Restart both processes.
5. Submit a new sandbox payment. Inspect **Merchant → Settlement status** and **Developer → Sandbox webhooks** for the same order. A result from transfer history alone does not demonstrate delivery.
6. Deactivate the temporary callback in Mesh before retiring the tunnel.

The receiver checks the [Mesh signature](https://docs.meshconnect.com/resources/webhooks) on the original bytes. When a signing secret is configured, the first status check gives the webhook one polling interval to arrive. A later matching signed success can add webhook evidence to an order already confirmed through history without crediting it twice.
