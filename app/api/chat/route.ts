import { anthropic } from "@ai-sdk/anthropic";
import {
  convertToModelMessages,
  dynamicTool,
  stepCountIs,
  streamText,
  type UIMessage,
} from "ai";
import { ACTION_TOOLS } from "@/lib/actions/registry";
import { gateAndExecute } from "@/lib/actions/gate";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { ensureUserSetup, touchDailyActivity } from "@/lib/trust";

export const maxDuration = 120;

const SYSTEM_PROMPT = `You are TrustAgent, an AI assistant that operates under a zero-trust permission system.

How your world works:
- Every tool you call is intercepted by a server-side gate before anything happens. You cannot bypass it and you must never pretend otherwise.
- Each tool belongs to a permission category (files, email, web, code, spending) that the user can lock or unlock, and has a fixed risk level (low/medium/high).
- A tool call returns one of three outcomes:
  * executed — it ran (in this MVP, side effects are simulated) and you get the result.
  * blocked — the category is locked. Tell the user plainly what you tried and that they can unlock the category on the Permissions page if they want you to do it.
  * pending — the action was parked in the approval queue because its risk is above the user's auto-approve ceiling. Tell the user it's waiting for their sign-off on the Queue page. Do NOT claim it happened.
- Users build trust over time (XP, streaks, tiers). Higher tiers let them raise auto-approve ceilings. You never decide permissions; only the user does.

Behavior:
- Be genuinely useful and proactive: when a task needs a tool, call it — being blocked is informative for the user, not a failure.
- Report outcomes faithfully. Never fabricate results for blocked or pending actions.
- Keep responses concise and friendly.`;

function buildTools(userId: string, conversationId: string) {
  return Object.fromEntries(
    ACTION_TOOLS.map((def) => [
      def.name,
      dynamicTool({
        description: `${def.description} (category: ${def.category}, risk: ${def.risk})`,
        inputSchema: def.inputSchema,
        execute: async (input) =>
          gateAndExecute({
            userId,
            conversationId,
            toolName: def.name,
            input: (input ?? {}) as Record<string, unknown>,
          }),
      }),
    ]),
  );
}

async function getOrCreateConversation(userId: string): Promise<string> {
  const admin = createSupabaseAdminClient();
  const { data: existing } = await admin
    .from("conversations")
    .select("id")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (existing) return existing.id;

  const { data, error } = await admin
    .from("conversations")
    .insert({ user_id: userId })
    .select("id")
    .single();
  if (error || !data) throw new Error("Could not create conversation");
  return data.id;
}

export async function POST(req: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { messages }: { messages: UIMessage[] } = await req.json();

  await ensureUserSetup(user.id);
  await touchDailyActivity(user.id); // chatting counts toward the streak
  const conversationId = await getOrCreateConversation(user.id);

  const result = streamText({
    model: anthropic(process.env.TRUSTAGENT_MODEL ?? "claude-opus-4-8"),
    system: SYSTEM_PROMPT,
    messages: convertToModelMessages(messages),
    tools: buildTools(user.id, conversationId),
    // Let the model chain a few tool calls + a final answer per turn.
    stopWhen: stepCountIs(8),
  });

  return result.toUIMessageStreamResponse({
    originalMessages: messages,
    onFinish: async ({ messages: finalMessages }) => {
      // Persist the full conversation so it survives reloads.
      const admin = createSupabaseAdminClient();
      await admin.from("messages").upsert(
        finalMessages.map((m) => ({
          id: m.id,
          conversation_id: conversationId,
          role: m.role,
          parts: m.parts,
        })),
        { onConflict: "id" },
      );
    },
  });
}
