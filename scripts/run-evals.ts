/**
 * Deterministic Bookly agent evals (demo-agent path).
 * Usage: npx tsx scripts/run-evals.ts
 */
import { readFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import { config as loadEnv } from "dotenv";
import {
  ChannelType,
  ConversationStatus,
  HandoffStatus,
} from "@prisma/client";
import { prisma } from "../src/lib/db/prisma";
import { getDemoBusiness } from "../src/lib/business";
import { runDemoAgent } from "../src/lib/agent/demo-fallback";

const __dirname = dirname(fileURLToPath(import.meta.url));
loadEnv({ path: join(__dirname, "../.env") });

// Stable keyless path for CI / interview demos
delete process.env.OPENROUTER_API_KEY;
delete process.env.OPENAI_API_KEY;

type Expect = {
  replyIncludesAny?: string[];
  replyExcludesAny?: string[];
  createsBooking?: boolean;
  createsHandoff?: boolean;
  noHandoff?: boolean;
  conversationStatus?: string;
};

type Scenario = {
  id: string;
  description: string;
  customerName?: string;
  customerPhone?: string;
  messages: string[];
  expect?: Expect;
};

const scenarios = JSON.parse(
  readFileSync(join(__dirname, "evals/scenarios.json"), "utf8"),
) as Scenario[];

function includesAny(text: string, needles: string[] = []) {
  const lower = text.toLowerCase();
  return needles.some((n) => lower.includes(n.toLowerCase()));
}

function excludesAny(text: string, needles: string[] = []) {
  const lower = text.toLowerCase();
  return !needles.some((n) => lower.includes(n.toLowerCase()));
}

async function runScenario(
  business: { id: string; name: string },
  scenario: Scenario,
) {
  const externalId = `eval_${scenario.id}_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
  const conversation = await prisma.conversation.create({
    data: {
      businessId: business.id,
      channel: ChannelType.WEBCHAT,
      externalId,
      customerName: scenario.customerName ?? "Eval User",
      customerPhone: scenario.customerPhone ?? "+15550009999",
      status: ConversationStatus.BOT,
    },
  });

  const bookingsBefore = await prisma.booking.count({
    where: { conversationId: conversation.id },
  });
  const handoffsBefore = await prisma.handoff.count({
    where: { conversationId: conversation.id, status: HandoffStatus.OPEN },
  });

  let lastReply = "";
  for (const message of scenario.messages) {
    await prisma.message.create({
      data: {
        conversationId: conversation.id,
        role: "USER",
        content: message,
      },
    });

    const refreshed = await prisma.conversation.findUniqueOrThrow({
      where: { id: conversation.id },
    });

    if (refreshed.status === ConversationStatus.HUMAN) {
      lastReply =
        "Thanks — a team member has this chat. They'll reply here from the staff inbox.";
    } else if (refreshed.status === ConversationStatus.CLOSED) {
      lastReply = "This conversation is closed.";
    } else {
      lastReply = await runDemoAgent({
        businessId: business.id,
        conversationId: conversation.id,
        userText: message,
        businessName: business.name,
      });
    }

    await prisma.message.create({
      data: {
        conversationId: conversation.id,
        role: "ASSISTANT",
        content: lastReply,
      },
    });
  }

  const after = await prisma.conversation.findUniqueOrThrow({
    where: { id: conversation.id },
  });
  const bookingsAfter = await prisma.booking.count({
    where: { conversationId: conversation.id },
  });
  const handoffsAfter = await prisma.handoff.count({
    where: { conversationId: conversation.id, status: HandoffStatus.OPEN },
  });

  const expect = scenario.expect ?? {};
  const failures: string[] = [];

  if (
    expect.replyIncludesAny &&
    !includesAny(lastReply, expect.replyIncludesAny)
  ) {
    failures.push(
      `reply missing any of ${JSON.stringify(expect.replyIncludesAny)}`,
    );
  }
  if (
    expect.replyExcludesAny &&
    !excludesAny(lastReply, expect.replyExcludesAny)
  ) {
    failures.push(
      `reply unexpectedly contains ${JSON.stringify(expect.replyExcludesAny)}`,
    );
  }
  if (expect.createsBooking === true && bookingsAfter <= bookingsBefore) {
    failures.push("expected booking to be created");
  }
  if (expect.createsBooking === false && bookingsAfter > bookingsBefore) {
    failures.push("did not expect a booking");
  }
  if (expect.createsHandoff === true && handoffsAfter <= handoffsBefore) {
    failures.push("expected open handoff");
  }
  if (expect.noHandoff === true && handoffsAfter > handoffsBefore) {
    failures.push("did not expect handoff");
  }
  if (expect.conversationStatus && after.status !== expect.conversationStatus) {
    failures.push(
      `expected status ${expect.conversationStatus}, got ${after.status}`,
    );
  }

  return {
    id: scenario.id,
    description: scenario.description,
    pass: failures.length === 0,
    failures,
    replyPreview: lastReply.slice(0, 160).replace(/\s+/g, " "),
  };
}

async function main() {
  const business = await getDemoBusiness();
  const results = [];

  for (const scenario of scenarios) {
    try {
      results.push(await runScenario(business, scenario));
    } catch (error) {
      results.push({
        id: scenario.id,
        description: scenario.description,
        pass: false,
        failures: [error instanceof Error ? error.message : String(error)],
        replyPreview: "",
      });
    }
  }

  const passed = results.filter((r) => r.pass).length;
  const failed = results.length - passed;

  for (const r of results) {
    const mark = r.pass ? "PASS" : "FAIL";
    console.log(`${mark}  ${r.id} — ${r.description}`);
    if (!r.pass) {
      for (const f of r.failures) console.log(`      • ${f}`);
      if (r.replyPreview) console.log(`      reply: ${r.replyPreview}`);
    }
  }

  console.log(`\n${passed}/${results.length} passed (${failed} failed)`);
  await prisma.$disconnect();
  process.exit(failed > 0 ? 1 : 0);
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect().catch(() => undefined);
  process.exit(1);
});
