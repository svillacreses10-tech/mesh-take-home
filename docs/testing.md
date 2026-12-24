# Testing and deployment

[Overview](../README.md) · [Architecture](architecture.md) · [Integration](integration.md)

## Quick demo checks

Run the [storefront](https://mesh-take-home.vercel.app/) or use the [local setup](../README.md#run-locally). Select **Mock Demo** before adding items if the local sandbox is available. Check the current confirmed volume before testing. The amounts below are changes to that total.

| Scenario | Action | Expected result | Volume added |
| --- | --- | --- | --- |
| The Hopper | Choose Funded, then confirm | Pending for ten seconds, then Confirmed | $50 |
| Low balance | Choose Low balance with The Hopper | Only 20 USDC in the portfolio. Shortfall of 30 USDC. Blocked before submission. | $0 |
| Declined withdrawal | Choose Funded and select Simulate a failed transfer before confirming | Pending, then Failed. Transfer update shows an acknowledged notification and a declined payment. | $0 |
| Mixed order above balance | Add two Hoppers, one Wile E. and one Devil, then choose Funded | The $275 bag exceeds 250 USDC by 25 USDC. Checkout is blocked. | $0 |
| Mixed order | Add one of each model, then pay with Funded | Merchant shows one transaction with three item lines and three pairs | $225 |
| Exact balance | Choose Funded with five pairs of The Hopper | 250 USDC covers the order with zero remaining | $250 on confirmation |
| Above balance | Choose Funded with six pairs of The Hopper | 300 USDC required. Shortfall of 50 USDC. | $0 |

**Quantity limit.** Add nine pairs of the same model and size, then add one more of the same variant. The bag should show one line with ten pairs. The plus button stops at ten and the product action changes to View bag. A different model or size has its own limit. This limit is separate from the account balance check.

**Trace a payment.** Open a Merchant row and follow its link to Developer. Compare the amount and status. Search for part of the reference, use **Next match** if several records match, then select **View latest checkout**. Select a step in the event timeline and switch to Architecture to see the same step highlighted.

**Reset deliberately.** Merchant → Reset demo data clears all demo transaction history for this site in the current browser. The bag is preserved. Use a separate browser profile for a clean demonstration without clearing existing examples.

## Automated checks

From the repository root after installing dependencies, run the following commands.

```sh
pnpm typecheck
pnpm test
pnpm build
pnpm smoke
```

| Check | Evidence |
| --- | --- |
| TypeScript | Checks application types without emitting files |
| [Node tests](../tests) | Tests checkout configuration, amount handling, state transitions, mock transport, request shapes and webhook safeguards |
| Production build | Compiles the Next.js app using webpack |
| [Smoke test](../scripts/smoke.mjs) | Starts a temporary production server on loopback. Checks the storefront, both dashboards, health, hosted mock routes and local-only route restrictions. |

For [local HTTP checks](../scripts/mock-api.mjs), run `pnpm dev` on port 3000 in default mock mode. From a second terminal run `node scripts/mock-api.mjs`. This covers invalid requests, origin checks, sample portfolios, mixed bags and the exact-balance boundary.

## What the six backend checks prove

In local development, choose **Developer → Mock Demo → Backend validation · Local mock → Run mock backend check**. The [rehearsal](../src/server/rehearse.ts) verifies separate tokens, two balances, the $50 payment configuration, rejection of a modified notification, matching a signed notification and ignoring a duplicate delivery. It uses an in-memory database and generated test credentials. It leaves merchant totals unchanged.

In **Mesh Sandbox**, select an order and expand **Sandbox webhooks** to inspect its signed updates. Older timelines may omit event numbers. Blocked checkouts stop before submission. A transfer verified by polling can have no final webhook. In Merchant, use **Refresh payment status** to recheck open sessions and verify the timestamp changes.

[Mesh sandbox testing](https://docs.meshconnect.com/resources/sandbox-testnets) allows a final status without a pending notification. The documented Coinbase accounts include an empty portfolio but no guaranteed post-submission decline. Use the mock transfer failure for a repeatable demo. Local tests cover signed failures and zero confirmed volume. A failed Coinbase sandbox transfer remains unverified. Passing mock checks does not establish connectivity. Track real sandbox evidence using the [verification record](integration.md#verification-record).

## Deploy the mock preview

1. Import the repository in Vercel with the repository root as the project root and Next.js as the framework.
2. Use Node.js 24. [vercel.json](../vercel.json) defines the install and build commands. No Mesh credentials or database are required.
3. After deployment, open Store, Merchant and Developer on the same origin. Verify one simulated checkout and inspect the matching reference.
4. Check `GET /api/health` for HTTP 200. The endpoint reports application health only.

The deployment requests no search indexing. Anyone with the URL may still have access unless deployment protection is enabled. Use synthetic data only.
