/** @jsxImportSource @opentui/solid */
import { usePlugin } from "@opencode/plugin/tui";
import { createSignal, For, onMount, Show } from "solid-js";
import {
  num,
  contextUsage,
  toolActivity,
  agentName,
  elapsed,
  useNow,
  queuedPrompts,
  runningShells,
  recentTools,
} from "./data";
import { Card, Row, StateBadge } from "./ui";

export function ContextCard(props: { sessionID: string; width: number }) {
  const context = usePlugin();
  const usage = () => contextUsage(context, props.sessionID);
  const ratio = () => {
    const u = usage();
    return u?.limit ? Math.min(u.used / u.limit, 1) : 0;
  };
  const color = () => {
    const feedback = context.theme.text.feedback;
    return ratio() >= 0.85
      ? feedback.error.base
      : ratio() >= 0.6
        ? feedback.warning.base
        : feedback.success.base;
  };
  // Panel padding, card border and card padding take 8 columns
  const size = () => Math.max(10, props.width - 8);
  const filled = () => Math.round(ratio() * size());

  return (
    <Show when={usage()}>
      {(u) => (
        <Card title="Context" color={ratio() >= 0.6 ? color() : undefined}>
          <Show
            when={u().limit}
            fallback={<Row label="Used" value={num(u().used)} />}
          >
            <Row
              label={`${num(u().used)} of ${num(u().limit!)}`}
              value={`${Math.round(ratio() * 100)}%`}
              color={color()}
            />
            <box flexDirection="row">
              <text fg={color()}>{"━".repeat(filled())}</text>
              <text fg={context.theme.text.muted}>
                {"─".repeat(Math.max(0, size() - filled()))}
              </text>
            </box>
            <Row
              label="Remaining"
              value={num(Math.max(0, u().limit! - u().used))}
            />
          </Show>
          <Row
            label="Tokens in / out"
            value={`${num(context.data.session.get(props.sessionID)?.tokens.input ?? 0)} / ${num(context.data.session.get(props.sessionID)?.tokens.output ?? 0)}`}
          />
          <Show when={ratio() >= 0.85}>
            <text fg={color()} wrapMode="word">
              Almost full. Run /compact
            </text>
          </Show>
        </Card>
      )}
    </Show>
  );
}

export function AgentRow(props: { sessionID: string }) {
  const context = usePlugin();
  const [hover, setHover] = createSignal(false);
  const now = useNow();
  const session = () => context.data.session.get(props.sessionID);

  onMount(() => {
    void context.data.session.message.sync(props.sessionID);
    void context.data.session.permission.sync(props.sessionID);
  });

  return (
    <box
      flexDirection="column"
      flexShrink={0}
      paddingLeft={1}
      paddingRight={1}
      backgroundColor={
        hover()
          ? context.theme.background.raised.max
          : context.theme.background.raised.high
      }
      onMouseOver={() => setHover(true)}
      onMouseOut={() => setHover(false)}
      onMouseUp={() =>
        context.ui.router.navigate({
          type: "session",
          sessionID: props.sessionID,
        })
      }
    >
      <box flexDirection="row" justifyContent="space-between" gap={1}>
        <box flexDirection="row" gap={1}>
          <StateBadge sessionID={props.sessionID} iconOnly />
          <text fg={context.theme.text.base}>
            <b>{agentName(context, props.sessionID)}</b>
          </text>
        </box>
        <text fg={context.theme.text.muted}>
          {hover()
            ? "open ›"
            : (elapsed(context, props.sessionID, now()) ?? "")}
        </text>
      </box>
      <box flexDirection="column" paddingLeft={2}>
        <text fg={context.theme.text.muted} wrapMode="word">
          {session()?.title ?? "Untitled"}
        </text>
        <text fg={context.theme.text.muted}>
          In {num(session()?.tokens.input ?? 0)} · Out{" "}
          {num(session()?.tokens.output ?? 0)}
        </text>
        <Show when={toolActivity(context, props.sessionID, now())}>
          {(tool) => (
            <text fg={context.theme.text.feedback.info.base}>
              ↳ using {tool()}
            </text>
          )}
        </Show>
      </box>
    </box>
  );
}

export function ActivityView(props: { sessionID: string; width: number }) {
  const context = usePlugin();
  const now = useNow();
  const fit = (text: string) => {
    const max = Math.max(10, props.width - 10);
    return text.length > max ? `${text.slice(0, max - 1)}…` : text;
  };
  const queue = () => queuedPrompts(context, props.sessionID);
  const shells = () => runningShells(context, props.sessionID);
  const tools = () => recentTools(context, props.sessionID);

  return (
    <box flexDirection="column" gap={1}>
      <Show when={queue().length}>
        <Card title={`Prompt queue (${queue().length})`}>
          <For each={queue()}>
            {(item, index) => (
              <text fg={context.theme.text.base}>
                {index() + 1}. {fit(item.text.replace(/\s+/g, " "))}
                {item.delivery === "steer" ? " (steer)" : ""}
              </text>
            )}
          </For>
        </Card>
      </Show>
      <Show when={shells().length}>
        <Card title={`Running shells (${shells().length})`}>
          <For each={shells()}>
            {(shell) => (
              <box flexDirection="column">
                <text fg={context.theme.text.base}>{fit(shell.command)}</text>
                <text fg={context.theme.text.muted}>
                  {Math.max(
                    0,
                    Math.floor((now() - shell.time.started) / 60000),
                  )}{" "}
                  min
                </text>
              </box>
            )}
          </For>
        </Card>
      </Show>
      <Card title="Tool history">
        <For
          each={tools()}
          fallback={
            <text fg={context.theme.text.muted}>No tools used yet</text>
          }
        >
          {(tool) => (
            <box flexDirection="row" gap={1}>
              <text
                fg={
                  tool.status === "error"
                    ? context.theme.text.feedback.error.base
                    : tool.status === "completed"
                      ? context.theme.text.feedback.success.base
                      : context.theme.text.feedback.warning.base
                }
              >
                {tool.status === "error"
                  ? "✕"
                  : tool.status === "completed"
                    ? "✓"
                    : "●"}
              </text>
              <text fg={context.theme.text.base}>{tool.name}</text>
              <text fg={context.theme.text.muted}>
                {fit(tool.target).slice(
                  0,
                  Math.max(0, props.width - 12 - tool.name.length),
                )}
              </text>
            </box>
          )}
        </For>
      </Card>
    </box>
  );
}
