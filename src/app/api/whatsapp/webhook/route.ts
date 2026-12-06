import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import { handleInboundChannelMessage } from "@/lib/channels/inbound";
import { getWhatsAppConfig } from "@/lib/channels/whatsapp";
import { logStructured } from "@/lib/observability/metrics";

export const maxDuration = 60;

/**
 * WhatsApp inbound webhook.
 *
 * Supports:
 * - Twilio WhatsApp sandbox/production (form-urlencoded POST)
 * - Meta Cloud API verify challenge (GET hub.mode / hub.verify_token / hub.challenge)
 * - JSON stub for local tests: { from, text, name? }
 *
 * Env:
 * - TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN / TWILIO_WHATSAPP_FROM for outbound
 * - WHATSAPP_VERIFY_TOKEN for Meta GET verification
 * - TWILIO_AUTH_TOKEN also used optionally for X-Twilio-Signature checks when
 *   TWILIO_VALIDATE_SIGNATURE=true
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
    hint: "POST Twilio form fields or JSON { from, text }",
  });
}

export async function POST(request: Request) {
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

      if (process.env.TWILIO_VALIDATE_SIGNATURE === "true") {
        const valid = validateTwilioSignature(request, form);
        if (!valid) {
          return NextResponse.json({ error: "Invalid signature" }, { status: 403 });
        }
      }
    } else {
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

    // Twilio expects 200 quickly; reply is sent via channel.send.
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
      {
        error:
          error instanceof Error ? error.message : "Webhook handler failed",
      },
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
    return timingSafeEqual(
      Buffer.from(expected),
      Buffer.from(signature),
    );
  } catch {
    return false;
  }
}
