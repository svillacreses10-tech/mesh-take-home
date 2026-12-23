import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { checkout } from "../lib/checkout.ts";
import { ethereumId } from "../lib/link.ts";
import { meshOrigin } from "./sandbox.ts";
import type { Env } from "./mesh.ts";

const history = z.object({
  status: z.literal("ok"),
  content: z.object({items: z.array(z.object({
    id: z.string().min(1),
    clientTransactionId: z.string(),
    userId: z.string(),
    transferType: z.literal("payment"),
    from: z.object({type: z.enum(["coinbase", "sandboxCoinbase"])}),
    networkId: z.literal(ethereumId),
    symbol: z.literal(checkout.asset),
    destinationAddress: z.string().refine(address =>
      address.toLowerCase() === checkout.destination.toLowerCase()),
    destinationAmount: z.number().nullish(),
    status: z.enum(["pending", "failed", "succeeded"]),
  })).max(1)}),
});

export async function verifySettlement(db: DatabaseSync, id: string, user: string,
  env: Env, send: typeof fetch = fetch) {
  const order = db.prepare("SELECT * FROM attempts WHERE id=? AND shopper=?").get(id, user);
  if (!order || order.state === "Blocked") return null;
  if (order.state === "Succeeded") return "confirmed";
  if (order.state === "Failed" && order.verification === "webhook") return "failed";
  const client = env.MESH_CLIENT_ID?.trim(), key = env.MESH_SANDBOX_API_KEY?.trim();
  if (!client || !key) throw new Error("credentials_missing");
  const url = new URL("/api/v1/transfers/managed/mesh", meshOrigin);
  url.searchParams.set("ClientTransactionId", id);
  const response = await send(url, {
    headers: {"X-Client-Id":client, "X-Client-Secret":key},
    cache:"no-store", redirect:"error", signal:AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("history_unavailable");
  const parsed = history.safeParse(await response.json());
  if (!parsed.success) return "unverified";
  const [transfer] = parsed.data.content.items;
  if (!transfer) return "pending";
  if (transfer.clientTransactionId !== id || transfer.userId !== user ||
      (transfer.status === "succeeded" && transfer.destinationAmount !== Number(order.expected_cents)/100))
    return "unverified";

  const state = {pending:"Pending", succeeded:"Succeeded", failed:"Failed"}[transfer.status];
  // Bind a transfer once. Concurrent lookups cannot downgrade a terminal result.
  db.prepare(`UPDATE OR IGNORE attempts SET transfer=?, state=?, verification='history'
    WHERE id=? AND shopper=? AND (transfer IS NULL OR transfer=?)
    AND (state IN ('Created','Pending') OR (state='Failed' AND ?='Succeeded'))`)
    .run(transfer.id, state, id, user, transfer.id, state);
  const saved = db.prepare("SELECT state FROM attempts WHERE id=? AND transfer=?").get(id, transfer.id);
  if (!saved) return "unverified";
  return saved.state === "Succeeded" ? "confirmed" : saved.state === "Failed" ? "failed" : "pending";
}
