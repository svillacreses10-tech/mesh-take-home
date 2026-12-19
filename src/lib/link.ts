import {checkout} from "./checkout.ts";
export const ethereumId="e3c7fdd8-b1fc-4e51-85ae-bb276e075611";
export function linkBody(userId:string,transactionId?:string,integrationId?:string,amount:number=checkout.priceCents/100) {
  return {
    userId,restrictMultipleAccounts:true,
    ...(integrationId?{integrationId}:{}),
    ...(transactionId?{transferOptions:{
      transactionId,transferType:"payment",isInclusiveFeeEnabled:false,
      toAddresses:[{networkId:ethereumId,symbol:checkout.asset,
        address:checkout.destination,amount}]
    }}:{})
  };
}
