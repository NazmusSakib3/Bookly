import { ChannelType, ConversationStatus, MessageRole } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getDemoBusiness } from "@/lib/business";
import { runBookingAgent } from "@/lib/agent/run-agent";
import { getMessageChannel } from "@/lib/channels";
import type { InboundMessage } from "@/lib/channels/types";
import { findBookingCard } from "@/lib/booking/confirmation";

function toPrismaChannel(channel: InboundMessage["channel"]): ChannelType {
  switch (channel) {
    case "webchat":
      return ChannelType.WEBCHAT;
    case "whatsapp":
      return ChannelType.WHATSAPP;
    default: {
      const _exhaustive: never = channel;
      throw new Error(`Unsupported channel ${String(_exhaustive)}`);
    }
  }
}

/**
 * Shared inbound path for webchat/WhatsApp so the agent stays channel-agnostic.
 */
export async function handleInboundChannelMessage(message: InboundMessage) {
  const business = await getDemoBusiness();
  const channel = toPrismaChannel(message.channel);

  const conversation = await prisma.conversation.upsert({
    where: {
      businessId_channel_externalId: {
        businessId: business.id,
        channel,
        externalId: message.externalId,
      },
    },
    create: {
      businessId: business.id,
      channel,
      externalId: message.externalId,
      customerName: message.customerName,
      customerPhone: message.customerPhone ?? message.externalId,
      status: ConversationStatus.BOT,
    },
    update: {
      ...(message.customerName ? { customerName: message.customerName } : {}),
      ...(message.customerPhone
        ? { customerPhone: message.customerPhone }
        : {}),
    },
  });

  const userMessage = await prisma.message.create({
    data: {
      conversationId: conversation.id,
      role: MessageRole.USER,
      content: message.text,
    },
  });

  let reply: string;
  if (conversation.status === ConversationStatus.HUMAN) {
    reply =
      "Thanks — a team member has this chat. They'll reply here from the staff inbox.";
  } else if (conversation.status === ConversationStatus.CLOSED) {
    reply = "This conversation is closed. Send hello to start a new chat.";
  } else {
    const result = await runBookingAgent({
      businessId: business.id,
      conversationId: conversation.id,
      userText: message.text,
    });
    reply = result.text;
  }

  await prisma.message.create({
    data: {
      conversationId: conversation.id,
      role: MessageRole.ASSISTANT,
      content: reply,
    },
  });

  const booking = await findBookingCard({
    conversationId: conversation.id,
    after: userMessage.createdAt,
    reply,
  });

  if (message.channel !== "webchat") {
    await getMessageChannel(message.channel).send({
      channel: message.channel,
      externalId: message.externalId,
      text: reply,
    });
  }

  const refreshed = await prisma.conversation.findUniqueOrThrow({
    where: { id: conversation.id },
  });

  return {
    conversationId: refreshed.id,
    status: refreshed.status,
    reply,
    booking,
  };
}
