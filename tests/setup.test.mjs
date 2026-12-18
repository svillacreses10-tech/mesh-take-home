import test from "node:test";
import assert from "node:assert/strict";
import { checkout } from "../src/lib/checkout.ts";
import { readiness, meshOrigin } from "../src/server/sandbox.ts";

test("sandbox checkout matches interview brief", () => {
  assert.equal(meshOrigin,"https://sandbox-integration-api.meshconnect.com");
  assert.deepEqual([checkout.priceCents,checkout.currency,checkout.asset,checkout.network,checkout.source],
    [5000,"USD","USDC","Ethereum","Coinbase"]);
  assert.match(checkout.destination,/^0x[0-9a-fA-F]{40}$/);
});
test("readiness requires both credentials and never returns secrets", () => {
  assert.equal(readiness({MESH_CLIENT_ID:"demo",MESH_SANDBOX_API_KEY:" "}).credentialsPresent,false);
  assert.deepEqual(readiness({MESH_CLIENT_ID:"demo",MESH_SANDBOX_API_KEY:"private",MESH_WEBHOOK_SECRET:"key"}),
    {environment:"sandbox",credentialsPresent:true,webhookSecretPresent:true});
});
