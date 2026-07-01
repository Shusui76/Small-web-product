"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import {
  Ban,
  CheckCircle2,
  Clock3,
  Loader2,
  SendHorizonal,
  Wrench,
} from "lucide-react";

/** Shape returned by the server-side gate for every tool call. */
interface GateOutput {
  status: "blocked" | "pending" | "executed";
  actionId: string;
  message?: string;
  result?: Record<string, unknown>;
  autoApproved?: boolean;
}

const SUGGESTIONS = [
  "List the files in my workspace",
  "Send an email to alex@example.com saying the report is ready",
  "Search the web for zero-trust security basics",
  "Check my spending balance",
];

function ToolCallCard({
  toolName,
  state,
  input,
  output,
}: {
  toolName: string;
  state: string;
  input: unknown;
  output: GateOutput | undefined;
}) {
  const badge = (() => {
    if (state !== "output-available" || !output) {
      return (
        <span className="flex items-center gap-1 text-xs text-slate-400">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> proposing…
        </span>
      );
    }
    switch (output.status) {
      case "blocked":
        return (
          <span className="flex items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-xs font-semibold text-rose-400">
            <Ban className="h-3.5 w-3.5" /> Blocked
          </span>
        );
      case "pending":
        return (
          <span className="flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-400">
            <Clock3 className="h-3.5 w-3.5" /> Awaiting approval
          </span>
        );
      case "executed":
        return (
          <span className="flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-semibold text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {output.autoApproved ? "Auto-approved" : "Executed"}
          </span>
        );
    }
  })();

  return (
    <div className="my-2 rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 font-mono text-xs text-slate-300">
          <Wrench className="h-3.5 w-3.5 text-slate-500" />
          {toolName}
        </span>
        {badge}
      </div>
      {input != null && Object.keys(input as object).length > 0 && (
        <pre className="mt-2 overflow-x-auto rounded bg-slate-900 p-2 text-xs text-slate-400">
          {JSON.stringify(input, null, 2)}
        </pre>
      )}
      {output?.status === "executed" && output.result && (
        <pre className="mt-2 overflow-x-auto rounded bg-slate-900 p-2 text-xs text-emerald-300/80">
          {JSON.stringify(output.result, null, 2)}
        </pre>
      )}
      {output?.message && (
        <p className="mt-2 text-xs text-slate-400">{output.message}</p>
      )}
    </div>
  );
}

export function Chat({ initialMessages }: { initialMessages: UIMessage[] }) {
  const router = useRouter();
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  const { messages, sendMessage, status, error } = useChat({
    transport: new DefaultChatTransport({ api: "/api/chat" }),
    messages: initialMessages,
    onFinish: () => {
      // A turn may have blocked/queued actions — refresh the sidebar badge.
      router.refresh();
    },
  });

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const busy = status === "submitted" || status === "streaming";

  function submit(text: string) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    sendMessage({ text: trimmed });
    setInput("");
  }

  return (
    <div className="flex h-screen flex-col">
      <div className="flex-1 overflow-y-auto px-6 py-6">
        <div className="mx-auto max-w-2xl space-y-4">
          {messages.length === 0 && (
            <div className="mt-16 text-center">
              <h2 className="text-xl font-semibold">Your agent is on probation.</h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
                Every permission starts locked. Ask it to do something and watch the gate work —
                then unlock its first capability on the Permissions page.
              </p>
              <div className="mt-6 grid gap-2 sm:grid-cols-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => submit(s)}
                    className="rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-left text-sm text-slate-300 transition hover:border-emerald-600/50 hover:bg-slate-900"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((message) => (
            <div
              key={message.id}
              className={message.role === "user" ? "flex justify-end" : "flex justify-start"}
            >
              <div
                className={
                  message.role === "user"
                    ? "max-w-[85%] rounded-2xl rounded-br-sm bg-emerald-600/90 px-4 py-2 text-sm text-white"
                    : "max-w-[85%] rounded-2xl rounded-bl-sm bg-slate-800/80 px-4 py-2 text-sm"
                }
              >
                {message.parts.map((part, i) => {
                  if (part.type === "text") {
                    return (
                      <p key={i} className="whitespace-pre-wrap">
                        {part.text}
                      </p>
                    );
                  }
                  if (part.type === "dynamic-tool" || part.type.startsWith("tool-")) {
                    const toolPart = part as unknown as {
                      toolName?: string;
                      state: string;
                      input: unknown;
                      output?: GateOutput;
                    };
                    return (
                      <ToolCallCard
                        key={i}
                        toolName={
                          toolPart.toolName ?? part.type.replace(/^tool-/, "")
                        }
                        state={toolPart.state}
                        input={toolPart.input}
                        output={toolPart.output}
                      />
                    );
                  }
                  return null;
                })}
              </div>
            </div>
          ))}

          {busy && messages[messages.length - 1]?.role === "user" && (
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Thinking…
            </div>
          )}
          {error && (
            <p className="text-sm text-rose-400">
              Something went wrong: {error.message}. Check your ANTHROPIC_API_KEY and try again.
            </p>
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(input);
        }}
        className="border-t border-slate-800 bg-slate-950/60 px-6 py-4"
      >
        <div className="mx-auto flex max-w-2xl items-center gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask your agent to do something…"
            className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm outline-none focus:border-emerald-500"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            className="rounded-lg bg-emerald-500 p-2.5 text-slate-950 transition hover:bg-emerald-400 disabled:opacity-40"
            aria-label="Send"
          >
            <SendHorizonal className="h-5 w-5" />
          </button>
        </div>
      </form>
    </div>
  );
}
