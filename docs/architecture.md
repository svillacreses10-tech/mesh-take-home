# How That’s All Kicks! tracks a payment

[Overview](../README.md) · [Sandbox setup](integration.md) · [Testing](testing.md)

The shopper sees a bag, the merchant sees one order and the developer sees the events for that order. One Hopper ($50), one Wile E. ($75) and one Devil ($100) produce a single **225 USDC** payment. Only a confirmed order contributes to merchant volume.

## Local sandbox

```mermaid
sequenceDiagram
    actor Shopper
    participant UI as Storefront
    participant API as Store backend
    participant Mesh as Mesh API and Link
    participant DB as Local SQLite
    Shopper->>UI: Choose Coinbase checkout
    UI->>API: Request connection session
    API->>Mesh: Create Link token
    Mesh-->>API: Connection token
    API-->>UI: Open Link with token
    Shopper->>Mesh: Authorize Coinbase access
    Mesh-->>UI: Account connected
    UI->>API: Send account token and bag
    API->>Mesh: Retrieve holdings
    Mesh-->>API: Coinbase positions
    API->>API: Price bag and compare USDC
    alt Insufficient funds
        API->>DB: Record blocked attempt
        API-->>UI: Return shortfall
    else Eligible
        API-->>UI: Show portfolio and total
        Shopper->>UI: Review payment
        UI->>API: Request payment session
        API->>Mesh: Recheck holdings and request payment token
        API->>DB: Save order and expected amount
        API-->>UI: Payment token and reference
        Shopper->>Mesh: Review and approve in Link
        Mesh-->>UI: Submission callback
        opt Signed notification arrives
            Mesh->>API: Transfer status via webhook receiver
            API->>DB: Check signature and match order
            API-->>Mesh: Acknowledge delivery
        end
        UI->>API: Check settlement
        API->>DB: Read order state
        opt Still unresolved
            API->>Mesh: Query transfer history by transaction ID
            Mesh-->>API: Transfer result
            API->>DB: Save verified result
        end
        API-->>UI: Return order status
    end
```

The diagram shows one possible sequence. Notifications can arrive before or after a status check. The webhook receiver and checkout API run as separate local processes and share the same ledger. The developer console shows only the events available for that order.

## Three decisions

1. **Can the customer pay?** The [server](../src/server/cart.ts) validates product, size, color and quantity. It uses [catalog prices](../src/lib/bag.ts) and checks available USDC again before payment. Other assets appear in the portfolio and are excluded from the balance decision. There is no conversion or split funding.
2. **Was the payment submitted?** The [connection flow](../src/app/SandboxConnect.tsx) holds the account token in memory. A separate [payment session](../src/app/SandboxPayment.tsx) includes the amount, destination and transaction ID. Submission starts verification. It cannot confirm the order on its own.
3. **Can the merchant count the sale?** The [ledger](../src/server/ledger.ts) checks signed updates against the stored order and ignores duplicate event IDs. [Transfer history](../src/server/settlement.ts) provides an independent verification path. A successful match must have the correct amount, destination, network, asset and account context. HTTP 200 acknowledges a notification even when the transfer failed.

## How to read the dashboards

| Question | Mesh Sandbox on localhost | Mock Demo on localhost or Vercel |
| --- | --- | --- |
| Where are orders stored? | [SQLite ledger](../src/server/ledger.ts) on the machine running the app | [Browser activity](../src/lib/activity.ts) for the current site |
| What drives status? | Signed notifications or transfer history | After approval, the selected simulated outcome appears after ten seconds |
| What does Merchant show? | [Server records](../src/server/merchant.ts), order lines and verification source | Simulated orders in the same browser and origin |
| What does Developer show? | [Recorded observations](../src/server/observations.ts), redacted [event summaries](../src/lib/sandboxTrace.ts) and signed updates matched to the selected order | Browser request timings and reconstructed Mesh responses, callbacks and webhooks |
| What if the balance is low? | A blocked checkout before submission | Choose Low balance to reproduce the same decision |

The [checkout status view](../src/app/Settlement.tsx) makes up to ten checks while a payment remains pending, with three seconds between checks. **Refresh payment status** in Merchant asks the backend to recheck up to twelve recent pending or open sessions. The regular dashboard refresh reads saved records.

The [production route handler](../src/app/api/mesh/%5Boperation%5D/route.ts) restricts hosted checkout to explicit mock requests. Sandbox access, local diagnostics and webhook processing are disabled there. This project does not ship goods or use live funds.
