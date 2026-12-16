import { createHmac, timingSafeEqual } from "node:crypto";

const SECRET_HEADER = "x-agent-webhook-secret";
const SIGNATURE_HEADER = "x-agent-webhook-signature";
const TIMESTAMP_HEADER = "x-agent-webhook-timestamp";

export function callbackSecret(): string {
  return process.env.N8N_CALLBACK_SECRET?.trim() ?? "";
}

export function webhookSecret(): string {
  return process.env.N8N_WEBHOOK_SECRET?.trim() ?? "";
}

export function signOutboundBody(body: string, timestamp: string): string {
  const secret = webhookSecret();
  if (!secret) return "";
  return createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
}

export function outboundAuthHeaders(body: string): Record<string, string> {
  const secret = webhookSecret();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (!secret) return headers;
  const timestamp = String(Math.floor(Date.now() / 1000));
  headers[SECRET_HEADER] = secret;
  headers[TIMESTAMP_HEADER] = timestamp;
  headers[SIGNATURE_HEADER] = signOutboundBody(body, timestamp);
  return headers;
}

function safeEqualHex(a: string, b: string): boolean {
  try {
    const left = Buffer.from(a, "utf8");
    const right = Buffer.from(b, "utf8");
    if (left.length !== right.length) return false;
    return timingSafeEqual(left, right);
  } catch {
    return false;
  }
}

/** Validates inbound n8n → app callbacks. Requires N8N_CALLBACK_SECRET. */
export async function verifyInboundCallback(request: Request): Promise<{ ok: true } | { ok: false; error: string }> {
  const expected = callbackSecret();
  if (!expected) {
    return { ok: false, error: "N8N_CALLBACK_SECRET is not configured." };
  }

  const providedSecret = request.headers.get(SECRET_HEADER)?.trim() ?? "";
  const signature = request.headers.get(SIGNATURE_HEADER)?.trim() ?? "";
  const timestamp = request.headers.get(TIMESTAMP_HEADER)?.trim() ?? "";
  const rawBody = await request.clone().text();

  if (providedSecret && safeEqualHex(providedSecret, expected)) {
    return { ok: true };
  }

  if (signature && timestamp) {
    const ageSeconds = Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp));
    if (!Number.isFinite(ageSeconds) || ageSeconds > 5 * 60) {
      return { ok: false, error: "Callback timestamp is invalid or expired." };
    }
    const expectedSignature = createHmac("sha256", expected).update(`${timestamp}.${rawBody}`).digest("hex");
    if (safeEqualHex(signature, expectedSignature)) {
      return { ok: true };
    }
  }

  return { ok: false, error: "Invalid webhook authentication." };
}

export { SECRET_HEADER, SIGNATURE_HEADER, TIMESTAMP_HEADER };
