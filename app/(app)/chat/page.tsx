import type { UIMessage } from "ai";
import { Chat } from "@/components/chat";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function ChatPage() {
  // RLS-scoped client: the user can only ever read their own conversation.
  const supabase = await createSupabaseServerClient();

  const { data: conversation } = await supabase
    .from("conversations")
    .select("id")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  let initialMessages: UIMessage[] = [];
  if (conversation) {
    const { data: rows } = await supabase
      .from("messages")
      .select("id, role, parts")
      .eq("conversation_id", conversation.id)
      .order("created_at", { ascending: true });

    initialMessages = (rows ?? []).map((row) => ({
      id: row.id,
      role: row.role as UIMessage["role"],
      parts: row.parts as UIMessage["parts"],
    }));
  }

  return <Chat initialMessages={initialMessages} />;
}
