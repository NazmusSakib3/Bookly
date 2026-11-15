export type ChannelKind = "webchat" | "whatsapp";

export type InboundMessage = {
  channel: ChannelKind;
  externalId: string;
  text: string;
  customerName?: string;
  customerPhone?: string;
};

export type OutboundMessage = {
  channel: ChannelKind;
  externalId: string;
  text: string;
};

export interface MessageChannel {
  kind: ChannelKind;
  send(message: OutboundMessage): Promise<void>;
}
