import { readiness } from "@/server/sandbox";
export const dynamic = "force-dynamic";
export function GET() {
  return Response.json(readiness(process.env), {headers: {"Cache-Control":"no-store"}});
}
