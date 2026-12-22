import test from "node:test";
import assert from "node:assert/strict";
import {paymentCallbacks} from "../src/lib/submission.ts";
import {checkout} from "../src/lib/checkout.ts";
import {ethereumId} from "../src/lib/link.ts";

const receipt = {status:"success", amount:100, symbol:"USDC", networkId:ethereumId,
  toAddress:checkout.destination, clientTransactionId:"order"};

test("a matching two-pair submission only reports once and never confirms", () => {
  const results = [];
  const {options} = paymentCallbacks("order",100,value=>results.push(value));
  options.onTransferFinished(receipt);
  options.onExit();
  options.onTransferFinished(receipt);
  assert.deepEqual(results,["submitted"]);
});
test("inconsistent transfers have unknown status", () => {
  for (const patch of [{amount:50},{status:"failure"},{clientTransactionId:"other"},
    {symbol:"ETH"},{networkId:"other"},{toAddress:"other"}]) {
    const results = [];
    const {options} = paymentCallbacks("order",100,value=>results.push(value));
    options.onTransferFinished({...receipt,...patch});
    assert.deepEqual(results,["unknown"]);
  }
});
test("closing, errors and unmount never report success", () => {
  const results = [];
  for(const action of ["close","error","dispose"]) {
    const {options,dispose} = paymentCallbacks("order",100,value=>results.push(value));
    if(action==="dispose") dispose();
    else options.onExit(action==="error"?"private details":undefined);
    options.onTransferFinished(receipt);
  }
  assert.deepEqual(results,["closed","unknown"]);
});
