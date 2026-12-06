import type { ChannelKind, MessageChannel } from "@/lib/channels/types";
import { webChatChannel } from "@/lib/channels/webchat";
import { getWhatsAppChannel } from "@/lib/channels/whatsapp";

export function getMessageChannel(kind: ChannelKind): MessageChannel {
  switch (kind) {
    case "webchat":
      return webChatChannel;
    case "whatsapp":
      return getWhatsAppChannel();
    default: {
      const _exhaustive: never = kind;
      throw new Error(`Unknown channel: ${String(_exhaustive)}`);
    }
  }
}

export * from "@/lib/channels/types";
export { webChatChannel } from "@/lib/channels/webchat";
export {
  getWhatsAppChannel,
  getWhatsAppConfig,
  whatsAppChannelStub,
  createWhatsAppChannel,
} from "@/lib/channels/whatsapp";
