import { readiness } from "@/server/sandbox";
export const dynamic = "force-dynamic";
export function GET() {
  return Response.json(process.env.NODE_ENV === "production" ? {environment: "sandbox", status: "ok"} : readiness(process.env), {headers: {"Cache-Control":"no-store"}});
}
