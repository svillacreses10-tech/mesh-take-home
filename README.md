# That’s All Kicks! · Crypto checkout with Mesh

[Try the storefront](https://mesh-take-home.vercel.app/) · [Merchant dashboard](https://mesh-take-home.vercel.app/merchant) · [Developer console](https://mesh-take-home.vercel.app/developer) · [Run Mesh Sandbox locally](docs/integration.md#run-the-sandbox)

**When can a merchant count a sale?** Follow a $50 sneaker purchase from a Coinbase portfolio check to a verified USDC payment on Ethereum. The merchant sees the order and amount. A developer can open the same reference to see where the payment succeeded or stopped.

| Choose a walkthrough | What runs | What you need |
| --- | --- | --- |
| **[Public demo](https://mesh-take-home.vercel.app/)** | The backend prices your bag. Coinbase, Mesh responses, approvals and transfer outcomes are simulated. | A browser |
| **[Local sandbox](docs/integration.md#run-the-sandbox)** | Mesh Link, Coinbase test accounts, sandbox holdings and transfer verification | Node.js 24, pnpm 11.25.0 and your own Mesh sandbox credentials |

Neither mode moves real funds. The public deployment keeps sandbox API access and local order history private.

![The storefront features The Hopper for $50, Wile E. for $75 and The Devil for $100](docs/screenshots/store.png)

## Try the public demo in two minutes

1. **Store** — Choose [The Hopper](https://mesh-take-home.vercel.app/#hopper), select a size and add one pair. Continue to checkout, choose **Connect with Mesh** and select **Funded**. Expand **View portfolio** and confirm the 50 USDC demo payment.
2. **Merchant** — Open [Payment activity](https://mesh-take-home.vercel.app/merchant) in the same browser. After ten seconds the order shows **Confirmed** and confirmed volume increases by $50. Open the order to inspect its items.
3. **Developer** — Select **Inspect in Developer console**. Open **Balance check** to see the server’s decision, then **Architecture** to trace the same step across systems.

To reproduce a decline, repeat the funded checkout and select **Simulate a failed transfer** before approving. The simulated webhook receives HTTP 200 because the store acknowledged the notification. The transfer failed, so the order adds $0 to confirmed volume.

| [Merchant](docs/screenshots/merchant.png) | [Developer](docs/screenshots/developer.png) |
| --- | --- |
| ![Merchant view of a confirmed $225 mixed order](docs/screenshots/merchant.png) | ![Developer timeline for the same 225 USDC demo payment](docs/screenshots/developer.png) |

The screenshots show one of each model. A fresh browser starts with an empty demo history.

## Case study requirements

| Requirement | Implementation | Evidence |
| --- | --- | --- |
| Launch Mesh Link and connect Coinbase | [Connection flow](src/app/SandboxConnect.tsx) · [Server client](src/server/mesh.ts) | Sandbox verified |
| Read and display the Coinbase portfolio using the access token | [Holdings request](src/server/mesh.ts) · [Portfolio display](src/app/SandboxConnect.tsx) | Sandbox verified |
| Pay for a $50 pair of shoes in USDC through Link | [The Hopper and bag pricing](src/lib/bag.ts) · [Payment UI](src/app/SandboxPayment.tsx) | Sandbox verified for one pair |
| Send to the supplied test wallet on Ethereum | [Destination](src/lib/checkout.ts) · [Transfer options](src/lib/link.ts) | Sandbox verified for 50 USDC |
| Verify the outcome end to end | [Transfer history](src/server/settlement.ts) · [Signed notifications](src/server/ledger.ts) | $50 confirmed by polling and separate $100 orders confirmed by webhook |
| Explore additional use cases | [Merchant](src/app/merchant/page.tsx) · [Developer](src/app/developer/Console.tsx) | Sandbox order inspection, mixed-price mock checkout and simulated decline |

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

V0.12.1 updates the documentation for the V0.12 application.
