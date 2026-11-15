import type { MessageChannel, OutboundMessage } from "@/lib/channels/types";

/**
 * Stub for a future Meta WhatsApp Cloud API / Twilio adapter.
 * Wire webhook verification + sendMessage here without changing the agent.
 */
export const whatsAppChannelStub: MessageChannel = {
  kind: "whatsapp",
  async send(_message: OutboundMessage) {
    throw new Error(
      "WhatsApp channel is not configured yet. Use the web chat adapter for MVP.",
    );
  },
};
