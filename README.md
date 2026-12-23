# That’s All Kicks! | Crypto checkout with Mesh

[Try the storefront](https://mesh-take-home.vercel.app/) · [Merchant dashboard](https://mesh-take-home.vercel.app/merchant) · [Developer console](https://mesh-take-home.vercel.app/developer)

That’s All Kicks! follows a $50 sneaker purchase from the shopper’s bag to the merchant’s payment history. A developer can open the same checkout by reference ID and see why it succeeded, stopped before submission, or failed after approval.

> **V0.12 · The Looney Collection**
> In development with sandbox credentials, the header defaults to **Mesh sandbox**. The selection follows you across Store, Merchant and Developer in the same tab. Choose the environment before checkout. Select Coinbase and use a [Mesh sandbox test account](https://docs.meshconnect.com/resources/sandbox-testnets). That’s All Kicks! retrieves crypto balances and checks the full bag against USDC. Try `MeshUSDC` for a USDC portfolio, `Mesh2` for an empty account or `Mesh` for multiple assets. For an eligible bag, select **Review [amount] USDC in Mesh**, choose Coinbase if prompted, and review the test amount and fees before confirming. After submission, That’s All Kicks! checks the sandbox transfer history on the server before showing confirmation. No webhook registration is needed for local verification. Open Merchant to see local sandbox transfers. Use **Refresh payment status** in Transaction history to check recent unresolved sessions, or switch to Mock demo for browser-only data. Only verified successes contribute to sandbox volume. Open **Inspect in Developer console** from a payment to see its recorded events, timings, settlement source and matched webhook notifications. Earlier orders show only available records. See [local webhook setup](docs/integration.md#local-webhook-setup) for optional signed notifications.
>
> The hosted site and **Mock demo** simulate the full checkout. The browser calls a working That’s All Kicks! backend that prices the bag and checks a sample USDC balance. Coinbase sign-in, Mesh responses, transfers and webhooks are simulated. No credentials or real funds are needed.

![That’s All Kicks! storefront showing The Hopper, Wile E. and The Devil](docs/screenshots/store.png)

## The collection

The Hopper ($50) is the panel walkthrough. Wile E. ($75) and The Devil ($100) support mixed orders. The server prices each item from the catalog. One of each costs 225 USDC. Adding another Hopper brings the total to 275 USDC, which exceeds the funded mock balance by 25 USDC.

## Follow one payment

1. **Shopper** — Choose The Hopper ($50), select a size, and add one pair to the bag. Continue to checkout, select **Connect with Mesh**, then **Funded**. Expand **View portfolio** to see the sample holdings. Continue and confirm the 50 USDC demo payment.
2. **Merchant** — Open **Merchant** in the same browser. The transaction stays pending for ten seconds. Once confirmed, it adds $50 to confirmed volume. Open the row to see the items and payment history.
3. **Developer** — Choose **Inspect in Developer console** from the transaction. Select **Balance check** to see the backend decision. Switch to **Architecture** to follow the same step across systems.

For a useful contrast, repeat the purchase with **Simulate a failed transfer** checked. Open **Transfer update**. The simulated webhook received HTTP 200 while the transfer failed. The merchant’s confirmed volume stays unchanged.

| [Merchant](docs/screenshots/merchant.png) | [Developer](docs/screenshots/developer.png) |
| --- | --- |
| ![A confirmed $225 mixed order](docs/screenshots/merchant.png) | ![Developer timeline for the same 225 USDC payment](docs/screenshots/developer.png) |

These previews use sample orders. A new browser starts empty. Keep all three views on the same site because local and hosted histories are separate.

## Run locally

Use Node.js 24 and pnpm 11.25.0. Run these commands from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [That’s All Kicks! on localhost](http://127.0.0.1:3000/). Leave the default mock configuration in place. Stop the server with Ctrl+C.

## Explore the implementation

| Guide | What to look for |
| --- | --- |
| [Architecture](docs/architecture.md) | Which component makes each decision and why a blocked checkout differs from a failed payment |
| [Mesh integration](docs/integration.md) | Endpoint mapping, local configuration and remaining sandbox work |
| [Testing and deployment](docs/testing.md) | Reproducible checkout scenarios, automated checks and Vercel setup |

The Next.js routes live in [src/app](src/app). [Shared TypeScript modules](src/lib) define bag pricing, payment configuration and activity history. [Server modules](src/server) isolate the Mesh client and webhook rehearsal. [Tests](tests) cover pricing, payment states, request construction and notification handling.
