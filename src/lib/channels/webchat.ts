import type { MessageChannel, OutboundMessage } from "@/lib/channels/types";

/**
 * Web chat delivers replies over the HTTP response of the chat API.
 * This channel exists so the agent never depends on a transport.
 */
export const webChatChannel: MessageChannel = {
  kind: "webchat",
  async send(_message: OutboundMessage) {
    // No-op: caller persists + returns the assistant text in the API response.
  },
};
