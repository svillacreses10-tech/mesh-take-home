import { z } from "zod";

export const meshOrigin = "https://sandbox-integration-api.meshconnect.com";
const credential = z.string().trim().min(1);
export function readiness(env: Record<string, string | undefined>) {
  return {
    environment: "sandbox",
    credentialsPresent: credential.safeParse(env.MESH_CLIENT_ID).success &&
      credential.safeParse(env.MESH_SANDBOX_API_KEY).success,
    webhookSecretPresent: credential.safeParse(env.MESH_WEBHOOK_SECRET).success
  };
}
