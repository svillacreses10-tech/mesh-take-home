import test from "node:test";
import assert from "node:assert/strict";
import { connectionCallbacks } from "../src/lib/coinbase.ts";

const account = (brokerType, accessToken = "fixture") => ({
  accessToken: { brokerType, accountTokens: [{ accessToken }] },
});

for (const [name, payload, status] of [
  ["Coinbase", account("coinbase"), "connected"],
  ["sandbox Coinbase", account("sandboxCoinbase"), "connected"],
  ["wrong exchange", account("kraken"), "wrong-provider"],
  ["missing token", account("coinbase", ""), "error"],
  ["missing connection", {}, "error"],
]) {
  test(name + " resolves once and ignores subsequent exits", () => {
    const results = [];
    const { options } = connectionCallbacks(value => results.push(value));
    options.onIntegrationConnected(payload);
    options.onExit();
    assert.deepEqual(results, [status]);
  });
}
test("cancellation, errors and abandoned sessions ignore late callbacks", () => {
  const results = [];
  for (const action of ["cancel", "error", "dispose"]) {
    const { options, dispose } = connectionCallbacks(value => results.push(value));
    if (action === "dispose") dispose();
    else options.onExit(action === "error" ? "private details" : undefined);
    options.onIntegrationConnected(account("coinbase"));
  }
  assert.deepEqual(results, ["cancelled", "error"]);
});
test("only the selected Coinbase token and provider reach the balance request once", () => {
  const calls = [];
  const {options} = connectionCallbacks((result, auth) => calls.push([result,auth]));
  options.onIntegrationConnected(account("sandboxCoinbase"));
  options.onIntegrationConnected(account("coinbase"));
  options.onExit();
  assert.deepEqual(calls, [["connected", {type:"sandboxCoinbase",accessToken:"fixture"}]]);
});
