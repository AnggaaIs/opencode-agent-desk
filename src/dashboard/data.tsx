import type { Context } from "@opencode/plugin/tui/context";
import { createSignal, onCleanup } from "solid-js";

export const PANEL_ID = "opencode.agent-desk.sessions";

export type Prefs = { autoOpen: boolean; notify: boolean };

export const num = (value: number) =>
  value >= 1_000_000
    ? `${(value / 1_000_000).toFixed(1)}M`
    : value >= 1_000
      ? `${(value / 1_000).toFixed(1)}k`
      : String(value);

export function stateFor(context: Context, sessionID: string) {
  const feedback = context.theme.text.feedback;
  if (context.data.session.permission.list(sessionID)?.length)
    return { label: "▲ NEEDS APPROVAL", color: feedback.warning.base };
  if (context.data.session.status(sessionID) === "running")
    return { label: "● RUNNING", color: feedback.warning.base };
  const outcome = context.data.session.get(sessionID)?.outcome;
  if (outcome === "failed")
    return { label: "✕ FAILED", color: feedback.error.base };
  if (outcome === "succeeded")
    return { label: "✓ DONE", color: feedback.success.base };
  if (outcome === "interrupted")
    return { label: "■ STOPPED", color: feedback.info.base };
  return { label: "○ IDLE", color: context.theme.text.muted };
}

/** Tokens in the model context, taken from the latest reply. */
export function contextUsage(context: Context, sessionID: string) {
  const last = context.data.session.message
    .list(sessionID)
    .findLast((m) => m.type === "assistant" && m.tokens);
  if (last?.type !== "assistant" || !last.tokens) return undefined;
  const t = last.tokens;
  const used = t.input + t.output + t.reasoning + t.cache.read + t.cache.write;
  const location = context.data.session.get(sessionID)?.location;
  const limit = context.data.location.model
    .list(location)
    ?.find(
      (m) => m.id === last.model.id && m.providerID === last.model.providerID,
    )?.limit.context;
  return { used, limit };
}

export function agentName(context: Context, sessionID: string) {
  const info = context.data.session.get(sessionID);
  if (!info?.agent) return "Agent";
  return (
    context.data.location.agent
      .list(info.location)
      ?.find((a) => a.id === info.agent)?.name ?? info.agent
  );
}

/** Time since the latest prompt, only while the session is running. */
export function elapsed(context: Context, sessionID: string, now: number) {
  if (context.data.session.status(sessionID) !== "running") return undefined;
  const prompt = context.data.session.message
    .list(sessionID)
    .findLast((m) => m.type === "user");
  if (!prompt) return undefined;
  const total = Math.max(0, Math.floor((now - prompt.time.created) / 1000));
  const minutes = Math.floor(total / 60);
  if (minutes >= 60) return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  return minutes ? `${minutes}m ${total % 60}s` : `${total}s`;
}

/** "Done in 3m 20s, 2 sub-agents" for the latest finished prompt. */
export function lastRun(context: Context, sessionID: string) {
  if (context.data.session.status(sessionID) === "running") return undefined;
  if (context.data.session.get(sessionID)?.outcome !== "succeeded")
    return undefined;
  const messages = context.data.session.message.list(sessionID);
  const start = messages.findLast((m) => m.type === "user")?.time.created;
  const reply = messages.findLast((m) => m.type === "assistant");
  const end = reply?.type === "assistant" ? reply.time.completed : undefined;
  if (!start || !end || end < start) return undefined;
  const total = Math.floor((end - start) / 1000);
  const time =
    total >= 60 ? `${Math.floor(total / 60)}m ${total % 60}s` : `${total}s`;
  const agents = context.data.session
    .family(sessionID)
    .filter(
      (s) =>
        s !== sessionID &&
        (context.data.session.get(s)?.time.created ?? 0) >= start,
    ).length;
  return agents ? `${time}, ${agents} sub-agent${agents > 1 ? "s" : ""}` : time;
}

export function useNow() {
  const [now, setNow] = createSignal(Date.now());
  const timer = setInterval(() => setNow(Date.now()), 1000);
  onCleanup(() => clearInterval(timer));
  return now;
}

export function queuedPrompts(context: Context, sessionID: string) {
  return context.data.session.pending
    .list(sessionID)
    .flatMap((item) =>
      item.type === "user"
        ? [{ text: item.payload.text, delivery: item.delivery }]
        : [],
    );
}

export function runningShells(context: Context, sessionID: string) {
  const location = context.data.session.get(sessionID)?.location;
  return context.data.shell
    .list(location)
    .filter((shell) => shell.status === "running");
}

export function recentTools(context: Context, sessionID: string) {
  return context.data.session.message
    .list(sessionID)
    .flatMap((message) => (message.type === "assistant" ? message.content : []))
    .flatMap((part) => {
      if (part.type !== "tool") return [];
      const input =
        typeof part.state.input === "string" ? {} : part.state.input;
      const target =
        input.command ??
        input.filePath ??
        input.path ??
        input.pattern ??
        input.description ??
        "";
      return [
        {
          name: part.name,
          status: part.state.status,
          target: String(target).replace(/\s+/g, " "),
        },
      ];
    })
    .slice(-10)
    .reverse();
}

/** Signs that a running agent is stuck or repeating itself. */
export function stuckWarning(context: Context, sessionID: string, now: number) {
  if (context.data.session.status(sessionID) !== "running") return undefined;
  const tools = context.data.session.message
    .list(sessionID)
    .flatMap((m) => (m.type === "assistant" ? m.content : []))
    .flatMap((p) => (p.type === "tool" ? [p] : []));
  const slow = tools.findLast((t) => t.state.status === "running");
  const minutes = slow
    ? Math.floor((now - (slow.time.ran ?? slow.time.created)) / 60000)
    : 0;
  if (slow && minutes >= 5) return `${slow.name} running for ${minutes} min`;
  const last = tools
    .filter((t) => t.state.status === "completed" || t.state.status === "error")
    .slice(-3);
  if (
    last.length === 3 &&
    last.every((t) => t.state.status === "error" && t.name === last[0]!.name)
  )
    return `${last[0]!.name} failed 3 times in a row`;
  return undefined;
}

/** The running tool and how long it has been running, e.g. "patch · 12s". */
export function toolActivity(context: Context, sessionID: string, now: number) {
  if (context.data.session.status(sessionID) !== "running") return undefined;
  const last = context.data.session.message
    .list(sessionID)
    .findLast((m) => m.type === "assistant");
  if (last?.type !== "assistant") return undefined;
  for (const part of [...last.content].reverse()) {
    if (part.type !== "tool" || part.time.completed) continue;
    const input =
      typeof part.state.input === "string" ? {} : part.state.input;
    const target =
      input.command ??
      input.filePath ??
      input.path ??
      input.pattern ??
      input.description;
    const normalized = target ? String(target).replace(/\s+/g, " ") : "";
    const detail = normalized
      ? ` ${normalized.length > 20 ? `${normalized.slice(0, 19)}…` : normalized}`
      : "";
    const total = Math.max(
      0,
      Math.floor((now - (part.time.ran ?? part.time.created)) / 1000),
    );
    const time =
      total >= 60 ? `${Math.floor(total / 60)}m ${total % 60}s` : `${total}s`;
    return `${part.name}${detail} · ${time}`;
  }
  return undefined;
}
