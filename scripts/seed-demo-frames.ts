import { config } from "dotenv";
import { ChannelType, ConversationStatus, MessageRole } from "@prisma/client";
import { prisma } from "../src/lib/db/prisma";
import { getDemoBusiness } from "../src/lib/business";
import { runDemoAgent } from "../src/lib/agent/demo-fallback";

config();
delete process.env.OPENROUTER_API_KEY;
delete process.env.OPENAI_API_KEY;

async function main() {
  const salon = await getDemoBusiness("northshore-cuts");
  const externalId = `demo_frame_salon_${Date.now()}`;
  const conv = await prisma.conversation.create({
    data: {
      businessId: salon.id,
      channel: ChannelType.WEBCHAT,
      externalId,
      customerName: "Alex Demo",
      customerPhone: "+15551234567",
      status: ConversationStatus.BOT,
    },
  });

  for (const msg of [
    "What services do you offer?",
    "slots for haircut tomorrow",
    "book it",
    "Can I talk to a person?",
  ]) {
    await prisma.message.create({
      data: {
        conversationId: conv.id,
        role: MessageRole.USER,
        content: msg,
      },
    });
    const reply = await runDemoAgent({
      businessId: salon.id,
      businessName: salon.name,
      conversationId: conv.id,
      userText: msg,
    });
    await prisma.message.create({
      data: {
        conversationId: conv.id,
        role: MessageRole.ASSISTANT,
        content: reply,
      },
    });
  }

  const booking = await prisma.booking.findFirst({
    where: { conversationId: conv.id },
    orderBy: { createdAt: "desc" },
  });
  const handoff = await prisma.handoff.findFirst({
    where: { conversationId: conv.id },
  });

  console.log(
    JSON.stringify({
      externalId,
      conversationId: conv.id,
      bookingId: booking?.id ?? null,
      handoffId: handoff?.id ?? null,
    }),
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
