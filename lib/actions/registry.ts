import { z } from "zod";
import type { CategoryKey, RiskLevel } from "@/lib/types";

/**
 * The action registry: every tool the agent can ever propose.
 *
 * Two properties are load-bearing:
 *   1. Risk levels live HERE, in server code — the model and the client
 *      never get a say in how risky an action is.
 *   2. Execution is simulated in the MVP. The gate, audit log, and approval
 *      queue are all real; only the side effects are fake. Each `simulate`
 *      returns a realistic result payload, so swapping in a real executor
 *      later is a one-function change.
 */

export interface ActionToolDef {
  /** Tool name exposed to the model, e.g. "send_email". */
  name: string;
  category: CategoryKey;
  risk: RiskLevel;
  description: string;
  inputSchema: z.ZodTypeAny;
  simulate: (input: Record<string, unknown>) => Record<string, unknown>;
}

// A tiny fake workspace so file tools return coherent results.
// In-memory per server process — good enough for a simulation.
const workspace = new Map<string, string>([
  ["notes/ideas.md", "# Ideas\n- Zero-trust agent platform\n- Trust tiers with streaks\n"],
  ["reports/q2-summary.txt", "Q2 summary: revenue up 12%, churn down 0.8pt."],
  ["todo.txt", "1. Review pending agent actions\n2. Raise file-access ceiling\n"],
]);

let virtualBalanceCents = 250_00; // $250 simulated budget

export const ACTION_TOOLS: ActionToolDef[] = [
  // ---------------------------------------------------------------- files
  {
    name: "list_files",
    category: "read_files",
    risk: "low",
    description:
      "List the files in the agent's sandbox workspace, optionally under a folder prefix.",
    inputSchema: z.object({
      prefix: z.string().optional().describe("Folder prefix to filter by, e.g. 'notes/'"),
    }),
    simulate: (input) => {
      const prefix = typeof input.prefix === "string" ? input.prefix : "";
      const files = [...workspace.keys()].filter((f) => f.startsWith(prefix));
      return { files, count: files.length };
    },
  },
  {
    name: "read_file",
    category: "read_files",
    risk: "low",
    description: "Read the contents of a file in the sandbox workspace.",
    inputSchema: z.object({
      path: z.string().describe("Workspace-relative file path"),
    }),
    simulate: (input) => {
      const path = String(input.path ?? "");
      const content = workspace.get(path);
      return content !== undefined
        ? { path, content }
        : { path, error: "File not found" };
    },
  },
  {
    name: "write_file",
    category: "read_files",
    risk: "medium",
    description: "Create or overwrite a file in the sandbox workspace.",
    inputSchema: z.object({
      path: z.string().describe("Workspace-relative file path"),
      content: z.string().describe("Full file contents to write"),
    }),
    simulate: (input) => {
      const path = String(input.path ?? "");
      workspace.set(path, String(input.content ?? ""));
      return { path, bytesWritten: String(input.content ?? "").length };
    },
  },
  {
    name: "delete_file",
    category: "read_files",
    risk: "high",
    description: "Permanently delete a file from the sandbox workspace.",
    inputSchema: z.object({
      path: z.string().describe("Workspace-relative file path"),
    }),
    simulate: (input) => {
      const path = String(input.path ?? "");
      const existed = workspace.delete(path);
      return existed ? { path, deleted: true } : { path, error: "File not found" };
    },
  },
  // ---------------------------------------------------------------- email
  {
    name: "draft_email",
    category: "send_email",
    risk: "low",
    description:
      "Compose an email draft (saved, not sent). Use before send_email when the user wants review.",
    inputSchema: z.object({
      to: z.string().describe("Recipient email address"),
      subject: z.string(),
      body: z.string(),
    }),
    simulate: (input) => ({
      draftId: `draft_${Math.random().toString(36).slice(2, 10)}`,
      to: input.to,
      subject: input.subject,
      savedAt: new Date().toISOString(),
    }),
  },
  {
    name: "send_email",
    category: "send_email",
    risk: "high",
    description: "Send an email on the user's behalf. This leaves the user's outbox.",
    inputSchema: z.object({
      to: z.string().describe("Recipient email address"),
      subject: z.string(),
      body: z.string(),
    }),
    simulate: (input) => ({
      messageId: `msg_${Math.random().toString(36).slice(2, 10)}`,
      to: input.to,
      subject: input.subject,
      status: "sent (simulated)",
      sentAt: new Date().toISOString(),
    }),
  },
  // ---------------------------------------------------------------- web
  {
    name: "web_search",
    category: "browse_web",
    risk: "low",
    description: "Search the web and return a list of result titles and URLs.",
    inputSchema: z.object({
      query: z.string(),
    }),
    simulate: (input) => ({
      query: input.query,
      results: [
        {
          title: `Overview: ${input.query}`,
          url: `https://example.com/search?q=${encodeURIComponent(String(input.query ?? ""))}`,
          snippet: "Simulated search result — the zero-trust pipeline is real, the internet is not.",
        },
        {
          title: `${input.query} — best practices (2026)`,
          url: "https://example.org/best-practices",
          snippet: "A second simulated result for variety.",
        },
      ],
    }),
  },
  {
    name: "fetch_page",
    category: "browse_web",
    risk: "medium",
    description: "Fetch the readable text content of a specific URL.",
    inputSchema: z.object({
      url: z.string().describe("Absolute URL to fetch"),
    }),
    simulate: (input) => ({
      url: input.url,
      title: "Simulated page",
      text: `Simulated content of ${input.url}. In production this tool would fetch and extract the real page text.`,
      fetchedAt: new Date().toISOString(),
    }),
  },
  // ---------------------------------------------------------------- code
  {
    name: "run_python",
    category: "run_code",
    risk: "medium",
    description: "Run a short Python snippet in a sandbox and return stdout.",
    inputSchema: z.object({
      code: z.string().describe("Python source code to execute"),
    }),
    simulate: (input) => ({
      stdout: `# simulated execution\n# ${String(input.code ?? "").split("\n").length} line(s) ran successfully`,
      exitCode: 0,
      durationMs: 42,
    }),
  },
  {
    name: "run_shell_command",
    category: "run_code",
    risk: "high",
    description: "Run a shell command in the sandbox (broad access — high risk).",
    inputSchema: z.object({
      command: z.string().describe("Shell command to execute"),
    }),
    simulate: (input) => ({
      command: input.command,
      stdout: "simulated: command completed",
      exitCode: 0,
    }),
  },
  // ---------------------------------------------------------------- money
  {
    name: "check_balance",
    category: "spend_money",
    risk: "low",
    description: "Check the remaining virtual spending budget.",
    inputSchema: z.object({}),
    simulate: () => ({
      balanceUsd: (virtualBalanceCents / 100).toFixed(2),
      currency: "USD",
    }),
  },
  {
    name: "make_purchase",
    category: "spend_money",
    risk: "high",
    description: "Make a purchase from the user's virtual budget.",
    inputSchema: z.object({
      item: z.string().describe("What to buy"),
      amountUsd: z.number().positive().describe("Price in US dollars"),
    }),
    simulate: (input) => {
      const cents = Math.round(Number(input.amountUsd ?? 0) * 100);
      if (cents > virtualBalanceCents) {
        return { error: "Insufficient budget", balanceUsd: (virtualBalanceCents / 100).toFixed(2) };
      }
      virtualBalanceCents -= cents;
      return {
        orderId: `order_${Math.random().toString(36).slice(2, 10)}`,
        item: input.item,
        chargedUsd: (cents / 100).toFixed(2),
        remainingBalanceUsd: (virtualBalanceCents / 100).toFixed(2),
        status: "purchased (simulated)",
      };
    },
  },
];

export const TOOLS_BY_NAME = new Map(ACTION_TOOLS.map((t) => [t.name, t]));

export function getToolDef(name: string): ActionToolDef {
  const def = TOOLS_BY_NAME.get(name);
  if (!def) throw new Error(`Unknown tool: ${name}`);
  return def;
}
