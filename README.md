# That’s All Kicks! · Crypto checkout with Mesh

[Mesh Sandbox setup](docs/integration.md#run-the-sandbox) · [Mock Demo storefront](https://mesh-take-home.vercel.app/) · [Merchant dashboard](https://mesh-take-home.vercel.app/merchant) · [Developer console](https://mesh-take-home.vercel.app/developer)

That’s All Kicks! is a fictional sneaker store built to show how a merchant can accept cryptocurrency payments using Mesh’s APIs, Web SDK and webhooks.

Follow a $50 purchase from Coinbase account connection through payment verification from three perspectives.

- **Storefront** - Connect Coinbase, review your portfolio and pay for sneakers with USDC on Ethereum.
- **Merchant dashboard** - Track payment activity, see how much has been confirmed and inspect individual orders.
- **Developer console** - Trace API requests, SDK events and webhook notifications to find out why a payment succeeded or stopped.

## Environments

While waiting for Mesh Sandbox access, the checkout experience was built with mock accounts to test pricing, balance checks and payment outcomes. Once access was granted, the same storefront was connected to Mesh Link and the sandbox APIs. Mock Demo lets reviewers explore the checkout without credentials and reproduce a declined transfer on demand.

| Environment | What you can try | What you need |
| --- | --- | --- |
| [Mesh Sandbox](docs/integration.md#run-the-sandbox) | Connect a Coinbase test account, retrieve holdings, authorize a transfer and verify settlement with Mesh. | A local installation and your own Mesh sandbox credentials |
| [Mock Demo](https://mesh-take-home.vercel.app/) | Use the store’s backend with simulated accounts, Mesh responses and transfer outcomes. | A browser on Vercel, or a local installation |

Neither environment moves real funds. The public deployment runs only Mock Demo to keep sandbox API access and transaction records local.

![That’s All Kicks! storefront showing The Hopper, Wile E. and The Devil](docs/screenshots/store.png)

## Exploring Mesh Sandbox

[Set up Mesh Sandbox locally](docs/integration.md#run-the-sandbox) before starting. The following three [Mesh test profiles](https://docs.meshconnect.com/resources/sandbox-testnets) demonstrate different checkout scenarios.

| Username | Portfolio | Scenario |
| --- | --- | --- |
| `MeshUSDC` | USDC only | Complete the $50 purchase with sufficient USDC. |
| `Mesh2` | Empty | See checkout stop before submission because the account has insufficient funds. |
| `Mesh` | Multiple assets | Inspect the portfolio and see which balance the store uses for a USDC purchase. |

### Complete a sandbox payment

1. Choose **Mesh Sandbox** in the header. Select one pair of **The Hopper ($50)** and continue to checkout.
2. Select **Connect with Mesh**, choose Coinbase and sign in with the `MeshUSDC` test profile.
3. Expand **Crypto portfolio** and review the available USDC and the store’s balance check.
4. Select **Review 50 USDC in Mesh**. Check the Ethereum destination and any quoted fee before approving in Link.
5. In **Merchant**, open the order to see its settlement status and verification source.
6. Select **Inspect in Developer console** to review the event timeline and architecture diagram.

The store verifies the transfer before counting the sale. It can receive signed webhooks or query Mesh’s transfer history when a notification hasn’t arrived. The standard walkthrough works without a tunnel. See [optional webhook setup](docs/integration.md#local-webhook-setup) to test new notifications.

## Exploring Mock Demo

[Launch Mock Demo](https://mesh-take-home.vercel.app/) and add a pair to your bag. Choose **Connect with Mesh** and select a sample account. The backend calculates the total and checks the sample USDC balance.

| Scenario | How to reproduce | Result |
| --- | --- | --- |
| Successful payment | Choose **Funded** and confirm one Hopper. | Confirmed after ten seconds |
| Insufficient funds | Choose **Low balance** for the same pair. | Blocked before submission |
| Declined transfer | Choose **Funded** and select **Simulate a failed transfer** before approving. | Failed after ten seconds |

[Mesh documents a failed transfer status](https://docs.meshconnect.com/resources/webhooks). The documented sandbox profiles do not specify a way to reliably trigger a withdrawal-limit decline. Mock Demo simulates this scenario so reviewers can trace a failed payment after a successful balance check.

Open the failed order in **Merchant** and select **Inspect in Developer console**. In **Transfer update**, HTTP 200 means the store acknowledged the simulated notification. The transfer itself failed, so the order stays unfulfilled and adds $0 to confirmed volume.

| [Merchant](docs/screenshots/merchant.png) | [Developer](docs/screenshots/developer.png) |
| --- | --- |
| ![Merchant view of a confirmed $225 mixed order](docs/screenshots/merchant.png) | ![Developer timeline for the same 225 USDC demo payment](docs/screenshots/developer.png) |

The screenshots show one of each model. A fresh browser starts with an empty demo history.

## Case study requirements

The table maps the requirements from the Mesh take-home brief to the code and verification results. The final two rows cover additional work on settlement and troubleshooting.

| Requirement | Implementation | Evidence |
| --- | --- | --- |
| Launch Mesh Link and connect Coinbase | [Connection flow](src/app/SandboxConnect.tsx) · [Server client](src/server/mesh.ts) | Sandbox verified |
| Read and display the Coinbase portfolio using the access token | [Holdings request](src/server/mesh.ts) · [Portfolio display](src/app/SandboxConnect.tsx) | Sandbox verified |
| Pay for a $50 pair of shoes in USDC through Link | [The Hopper and bag pricing](src/lib/bag.ts) · [Payment UI](src/app/SandboxPayment.tsx) | Sandbox verified for one pair |
| Send to the supplied test wallet on Ethereum | [Destination](src/lib/checkout.ts) · [Transfer options](src/lib/link.ts) | Sandbox verified for 50 USDC |
| Additional settlement verification | [Transfer history](src/server/settlement.ts) · [Signed notifications](src/server/ledger.ts) | $50 confirmed by polling and separate $100 orders confirmed by webhook |
| Additional use cases and creativity | [Merchant](src/app/merchant/page.tsx) · [Developer](src/app/developer/Console.tsx) | Sandbox order inspection, mixed-price mock checkout and simulated decline |

See the [verification notes](docs/integration.md#verification-record) for the distinction between a blocked checkout and a failed transfer.

## Run locally

From a terminal with Node.js 24 and pnpm 11.25.0 installed, run the following commands.

```sh
git clone https://github.com/svillacreses10-tech/mesh-take-home.git
cd mesh-take-home
pnpm install --frozen-lockfile
pnpm dev
```

Open [the local storefront](http://127.0.0.1:3000/). With no credentials the app runs in Mock Demo. For the actual Mesh integration, follow the [sandbox setup](docs/integration.md#run-the-sandbox). The standard sandbox walkthrough works without a tunnel.

## Technical guides

- [Architecture](docs/architecture.md) follows one payment from the shopper to the merchant ledger.
- [Mesh integration](docs/integration.md) covers sandbox accounts, API calls and optional webhooks.
- [Testing and deployment](docs/testing.md) covers reproducible scenarios, automated checks and Vercel.
