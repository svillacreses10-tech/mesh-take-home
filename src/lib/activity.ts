export const key = "stride.demo.activity.v3";
export const delay = 5000;
export type Result = "Confirmed" | "Blocked" | "Failed";
export type Entry = {
  id: string;
  created: number;
  result: Result;
  size: number;
  color: number;
  variant: string;
  cents: number;
};
export function statusOf(entry: Entry, now: number) {
  return entry.result !== "Blocked" && now < entry.created + delay ? "Pending" : entry.result;
}
export function totals(entries: Entry[], now: number) {
  const stats = {Confirmed:0, Pending:0, Failed:0, Blocked:0, cents:0};
  for (const entry of entries) {
    const state = statusOf(entry, now);
    stats[state]++;
    if (state === "Confirmed") stats.cents += entry.cents;
  }
  return stats;
}
export function historyRows(): Entry[] {
  const json = localStorage.getItem(key);
  return json ? JSON.parse(json) : [];
}
export function logAttempt(pair:{size:number;color:number},variant:string,cents:number,result:Result) {
  const entry:Entry = {
    ...pair, variant, cents, result, created:Date.now(),
    id:(result==="Blocked"?"CHK-":"STR-")+crypto.randomUUID().slice(0,8).toUpperCase()
  };
  localStorage.setItem(key, JSON.stringify([entry,...historyRows()]));
  return entry;
}
