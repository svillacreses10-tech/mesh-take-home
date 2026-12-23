# How That’s All Kicks! tracks a payment

[Overview](../README.md) · [Integration](integration.md) · [Testing](testing.md)

A shopper can buy several sizes and colors in one order. That’s All Kicks! assigns the checkout one reference and counts the total once, after confirmation. For example, one Cobalt pair and two Coral pairs create one payment for 150 USDC.

## What runs today

```mermaid
sequenceDiagram
    actor Shopper
    participant UI as That’s All Kicks! storefront
    participant API as That’s All Kicks! backend
    participant Mock as Mock Mesh client
    participant History as Browser history store
    Shopper->>UI: Connect with Mesh
    UI->>API: POST /api/mesh/link (connect)
    API->>Mock: Create mock connection token
    Mock-->>API: Token
    API-->>UI: Mock session
    Shopper->>UI: Choose sample account
    UI->>API: POST /api/mesh/holdings (account and bag)
    API->>Mock: Get sample positions
    Mock-->>API: Asset balances
    API->>API: Price bag and compare available USDC
    API-->>UI: Positions and eligibility
    alt Insufficient USDC
        UI->>History: Record blocked checkout
    else Sufficient USDC
        UI->>API: POST /api/mesh/link (payment and bag)
        API->>API: Recheck amount and eligibility
        API-->>UI: Mock payment token and transaction ID
        Shopper->>UI: Approve demo transfer
        UI->>History: Save attempt and simulated outcome
        Note over UI,History: Show Pending for 10 seconds, then Confirmed or Failed
    end
```

The in-app **Architecture** view also depicts the planned Mesh and Coinbase interactions. The diagram above limits itself to the running demo. The mock client runs inside the That’s All Kicks! server process.

## Three decisions that matter

- **Can this account pay?** The [route handler](../src/app/api/mesh/%5Boperation%5D/route.ts) accepts sizes, colors and quantities. It calculates the total from the [catalog price](../src/lib/checkout.ts) and compares it with USDC holdings. Other assets are displayed for context. No conversion or split funding occurs.
- **Has the shopper authorized a transfer?** A connection token starts the account flow. A separate payment session includes an amount, destination and transaction ID. The demo records a submitted payment only after approval. A low balance stops the flow at step four.
- **Can the merchant count the sale?** Only confirmed attempts contribute to volume. A valid notification may describe a failed payment. HTTP 200 acknowledges delivery, while the transfer outcome determines the order state.

## Where the evidence comes from

| Surface | Data source | Limitation |
| --- | --- | --- |
| [Storefront](../src/app/page.tsx) | Bag in session storage and server responses | Demo approval selects a simulated outcome |
| [Merchant](../src/app/merchant/page.tsx) | [Activity records](../src/lib/activity.ts) in local storage | Browser-specific history, with status derived from elapsed time |
| [Developer](../src/app/developer/Console.tsx) | The same reference and recorded request measurements | Mesh payloads and SDK events are reconstructed examples |
| [Webhook rehearsal](../src/server/rehearse.ts) | Isolated in-memory SQLite database | Independent of the storefront and merchant totals |

The browser measures HTTP status and elapsed time for That’s All Kicks! calls. It cannot measure Mesh latency in mock mode. Older records without timings remain viewable. The merchant reference identifies a checkout in the browser. A separate transaction ID links a prepared payment to its example transfer event.

## Before real fulfillment

Replace the browser-derived outcome with a durable server-side order record. Verify the notification signature and payment details, handle repeated deliveries once, and reconcile missed updates. The local [ledger](../src/server/ledger.ts) exercises parts of this design. It does not update the storefront or authorize shipping.
