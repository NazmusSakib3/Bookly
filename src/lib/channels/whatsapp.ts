import type { MessageChannel, OutboundMessage } from "@/lib/channels/types";
import { recordMetric } from "@/lib/observability/metrics";

export type WhatsAppConfig = {
  accountSid: string;
  authToken: string;
  fromNumber: string; // e.g. whatsapp:+14155238886
};

export function getWhatsAppConfig(): WhatsAppConfig | null {
  const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const authToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const fromNumber =
    process.env.TWILIO_WHATSAPP_FROM?.trim() ||
    process.env.WHATSAPP_FROM?.trim();

  if (!accountSid || !authToken || !fromNumber) {
    return null;
  }

  return {
    accountSid,
    authToken,
    fromNumber: fromNumber.startsWith("whatsapp:")
      ? fromNumber
      : `whatsapp:${fromNumber}`,
  };
}

function toWhatsAppAddress(externalId: string): string {
  if (externalId.startsWith("whatsapp:")) return externalId;
  if (externalId.startsWith("+")) return `whatsapp:${externalId}`;
  return `whatsapp:+${externalId.replace(/\D/g, "")}`;
}

/**
 * Real Twilio WhatsApp send path.
 * Works with Twilio Sandbox or a production WhatsApp sender.
 */
export function createWhatsAppChannel(
  config: WhatsAppConfig = getWhatsAppConfig()!,
): MessageChannel {
  if (!config) {
    throw new Error("WhatsApp/Twilio is not configured");
  }

  return {
    kind: "whatsapp",
    async send(message: OutboundMessage) {
      const to = toWhatsAppAddress(message.externalId);
      const body = new URLSearchParams({
        To: to,
        From: config.fromNumber,
        Body: message.text,
      });

      const auth = Buffer.from(
        `${config.accountSid}:${config.authToken}`,
      ).toString("base64");

      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${config.accountSid}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${auth}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body,
        },
      );

      if (!res.ok) {
        const detail = await res.text();
        recordMetric({
          type: "channel_send",
          channel: "whatsapp",
          ok: false,
          detail: `${res.status}`,
        });
        throw new Error(`Twilio WhatsApp send failed: ${res.status} ${detail}`);
      }

      recordMetric({
        type: "channel_send",
        channel: "whatsapp",
        ok: true,
      });
    },
  };
}

/**
 * Documented stub with a real send() signature.
 * When Twilio env is missing, logs a dry-run instead of throwing mid-agent.
 */
export const whatsAppChannelStub: MessageChannel = {
  kind: "whatsapp",
  async send(message: OutboundMessage) {
    const configured = getWhatsAppConfig();
    if (configured) {
      await createWhatsAppChannel(configured).send(message);
      return;
    }

    recordMetric({
      type: "channel_send",
      channel: "whatsapp",
      ok: true,
      detail: "dry_run",
    });
    console.log(
      JSON.stringify({
        level: "info",
        service: "bookly",
        event: "whatsapp_dry_run",
        to: message.externalId,
        text: message.text.slice(0, 200),
        hint: "Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_WHATSAPP_FROM to send for real",
      }),
    );
  },
};

export function getWhatsAppChannel(): MessageChannel {
  const config = getWhatsAppConfig();
  return config ? createWhatsAppChannel(config) : whatsAppChannelStub;
}
