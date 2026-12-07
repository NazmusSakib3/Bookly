import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import { handleInboundChannelMessage } from "@/lib/channels/inbound";
import { getWhatsAppConfig } from "@/lib/channels/whatsapp";
import { logStructured } from "@/lib/observability/metrics";
import { clientKey, rateLimit } from "@/lib/security/rate-limit";
import { isRelaxedRuntime } from "@/lib/security/env";

export const maxDuration = 60;

/**
 * WhatsApp inbound webhook.
 *
 * Supports:
 * - Twilio WhatsApp sandbox/production (form-urlencoded POST) with signature check
 * - Meta Cloud API verify challenge (GET hub.mode / hub.verify_token / hub.challenge)
 * - JSON stub for local tests only when WHATSAPP_ALLOW_JSON_STUB=true (or non-prod)
 *
 * Env:
 * - TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN / TWILIO_WHATSAPP_FROM for outbound
 * - WHATSAPP_VERIFY_TOKEN for Meta GET verification
 * - TWILIO_AUTH_TOKEN used for X-Twilio-Signature (required for Twilio POSTs)
 * - WHATSAPP_ALLOW_JSON_STUB=true to allow unauthenticated JSON POSTs (local only)
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN?.trim();

  if (mode === "subscribe" && verifyToken && token === verifyToken && challenge) {
    return new Response(challenge, { status: 200 });
  }

  return NextResponse.json({
    ok: true,
    channel: "whatsapp",
    configured: Boolean(getWhatsAppConfig()),
    hint: "POST Twilio form fields (signed). JSON stub only when WHATSAPP_ALLOW_JSON_STUB=true.",
  });
}

export async function POST(request: Request) {
  const limited = rateLimit({
    key: clientKey(request, "whatsapp"),
    limit: 60,
    windowMs: 60_000,
  });
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Too many requests" },
      {
        status: 429,
        headers: { "Retry-After": String(limited.retryAfterSec) },
      },
    );
  }

  try {
    const contentType = request.headers.get("content-type") || "";
    let from = "";
    let text = "";
    let name: string | undefined;

    if (contentType.includes("application/x-www-form-urlencoded")) {
      const form = await request.formData();
      from = String(form.get("From") || "");
      text = String(form.get("Body") || "").trim();
      name = String(form.get("ProfileName") || "") || undefined;

      const valid = validateTwilioSignature(request, form);
      if (!valid) {
        return NextResponse.json({ error: "Invalid signature" }, { status: 403 });
      }
    } else {
      const allowJsonStub =
        process.env.WHATSAPP_ALLOW_JSON_STUB === "true" || isRelaxedRuntime();
      if (!allowJsonStub) {
        return NextResponse.json(
          {
            error:
              "JSON stub disabled. Use signed Twilio form POSTs, or set WHATSAPP_ALLOW_JSON_STUB=true for local tests.",
          },
          { status: 403 },
        );
      }

      const json = (await request.json()) as {
        from?: string;
        From?: string;
        text?: string;
        Body?: string;
        name?: string;
      };
      from = String(json.from || json.From || "");
      text = String(json.text || json.Body || "").trim();
      name = json.name;
    }

    if (!from || !text) {
      return NextResponse.json(
        { error: "from/From and text/Body are required" },
        { status: 400 },
      );
    }

    const externalId = from.replace(/^whatsapp:/, "");
    const result = await handleInboundChannelMessage({
      channel: "whatsapp",
      externalId,
      text,
      customerName: name,
      customerPhone: externalId,
    });

    return NextResponse.json({
      ok: true,
      conversationId: result.conversationId,
      status: result.status,
      reply: result.reply,
    });
  } catch (error) {
    logStructured("error", {
      event: "whatsapp_webhook_error",
      detail: error instanceof Error ? error.message : "unknown",
    });
    return NextResponse.json(
      { error: "Webhook handler failed" },
      { status: 500 },
    );
  }
}

function validateTwilioSignature(
  request: Request,
  form: FormData,
): boolean {
  const token = process.env.TWILIO_AUTH_TOKEN?.trim();
  const signature = request.headers.get("x-twilio-signature");
  if (!token || !signature) return false;

  const url = request.url;
  const params: string[] = [];
  for (const [key, value] of form.entries()) {
    params.push(key + String(value));
  }
  params.sort();
  const data = url + params.join("");
  const expected = createHmac("sha1", token).update(data, "utf8").digest("base64");

  try {
    return timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}
