/** @jsxImportSource @opentui/solid */
import { WaitingCard } from "./waiting";
import { changeTotals, ChangesCard, useChanges } from "./changes";
import { usePlugin } from "@opencode/plugin/tui";
import type { PanelInput } from "@opencode/plugin/tui/context";
import { createEffect, For, Show } from "solid-js";
import type { Prefs } from "./data";
import {
  num,
  stateFor,
  toolActivity,
  agentName,
  stuckWarning,
  elapsed,
  lastRun,
  useNow,
} from "./data";
import { Card, HoverAction, Row, StateBadge } from "./ui";
import { ContextCard, AgentRow, ActivityView } from "./views";

export type Tab = "overview" | "agents" | "activity" | "mcp";

export const TABS: Tab[] = ["overview", "agents", "activity", "mcp"];

export function Dashboard(props: {
  panel: PanelInput;
  prefs: Prefs;
  toggle: (key: keyof Prefs) => void;
}) {
  const context = usePlugin();
  const [view, setView] = context.storage.memory<{ tab: Tab }>("tab", {
    initial: { tab: "overview" },
  });
  const show = (tab: Tab) =>
    setView((draft) => {
      draft.tab = tab;
    });
  const id = () => props.panel.sessionID;
  const session = () => context.data.session.get(id());
  const location = () => session()?.location;
  const title = () => {
    const info = session();
    const name = info
      ? context.data.project.get(info.projectID)?.name
      : undefined;
    return (
      name ??
      info?.location.directory.split(/[\\/]/).filter(Boolean).pop() ??
      "Workspace"
    );
  };
  const branch = () =>
    context.data.location.vcs.info(location())?.branch.current;
  const servers = () => context.data.location.mcp.server.list(location()) ?? [];
  const broken = () =>
    servers().filter(
      (s) => s.status.status === "failed" || s.status.status === "needs_auth",
    );
  const connected = () =>
    servers().filter((s) => s.status.status === "connected");
  const others = () =>
    servers().filter((s) => !broken().includes(s) && !connected().includes(s));
  const isRunning = (s: string) => context.data.session.status(s) === "running";
  const children = () =>
    context.data.session.family(id()).filter((other) => other !== id());
  const active = () => children().filter(isRunning);
  const finished = () => children().filter((s) => !isRunning(s));
  const totalCost = () =>
    [id(), ...children()].reduce(
      (sum, s) => sum + (context.data.session.get(s)?.cost ?? 0),
      0,
    );

  const now = useNow();
  const changes = useChanges(() => location()?.directory);
  const warnings = () =>
    [id(), ...children()].flatMap((sessionID) => {
      const text = stuckWarning(context, sessionID, now());
      return text ? [{ sessionID, text }] : [];
    });

  createEffect(() => {
    void context.data.session.message.sync(id());
  });
  createEffect(() => {
    for (const child of active()) void context.data.session.message.sync(child);
  });
  createEffect(() => {
    for (const sessionID of [id(), ...children()]) {
      void context.data.session.permission.sync(sessionID);
      void context.data.session.form.sync(sessionID, location());
    }
  });
  createEffect(() => {
    void context.data.session.pending.sync(id());
  });
  createEffect(() => {
    const where = location();
    if (!where) return;
    void context.data.location.vcs.sync(where);
    void context.data.location.mcp.server.sync(where);
    void context.data.location.model.sync(where);
    void context.data.location.agent.sync(where);
    void context.data.shell.sync(where);
  });

  context.keymap.layer(() => ({
    mode: "global",
    enabled: () => props.panel.focused,
    commands: TABS.map((tab, i) => ({
      bind: String(i + 1),
      title: `Show ${tab}`,
      run: () => {
        show(tab);
      },
    })),
  }));

  const tabLabel = (tab: Tab) =>
    tab === "overview"
      ? "Overview"
      : tab === "activity"
        ? "Activity"
        : tab === "agents"
          ? `Agents ${children().length}`
          : broken().length
            ? `MCP !${broken().length}`
            : "MCP";

  return (
    <box
      flexDirection="column"
      flexGrow={1}
      paddingLeft={2}
      paddingRight={2}
      paddingTop={1}
      gap={1}
      onMouseDown={() => props.panel.focus()}
    >
      <box flexDirection="column" flexShrink={0}>
        <box flexDirection="row" justifyContent="space-between" gap={1}>
          <text fg={context.theme.text.base}>
            <b>{title()}</b>
          </text>
          <Show when={branch()}>
            {(name) => (
              <text fg={context.theme.text.feedback.info.base}>⎇ {name()}</text>
            )}
          </Show>
        </box>
        <text fg={context.theme.text.muted} wrapMode="word">
          {session()?.title ?? "Current session"}
        </text>
      </box>

      <box flexDirection="row" flexShrink={0} gap={1}>
        <For each={TABS}>
          {(tab) => (
            <HoverAction
              flexGrow={1}
              onActivate={() => show(tab)}
              backgroundColor={
                view.tab === tab
                  ? context.theme.background.raised.max
                  : context.theme.background.raised.high
              }
            >
              <box flexGrow={1} alignItems="center">
                <text
                  fg={
                    view.tab === tab
                      ? context.theme.text.base
                      : context.theme.text.muted
                  }
                >
                  {view.tab === tab ? <b>{tabLabel(tab)}</b> : tabLabel(tab)}
                </text>
              </box>
            </HoverAction>
          )}
        </For>
      </box>

      <WaitingCard sessionIDs={[id(), ...children()]} />

      <scrollbox flexGrow={1}>
        <Show when={view.tab === "activity"}>
          <box flexShrink={0} marginBottom={1}>
            <ChangesCard files={changes()} width={props.panel.width} />
          </box>
          <ActivityView sessionID={id()} width={props.panel.width} />
        </Show>

        <Show when={view.tab === "overview"}>
          <box flexDirection="column" gap={1}>
            <Card title="Status" color={stateFor(context, id()).color}>
              <box flexDirection="row" justifyContent="space-between" gap={1}>
                <text fg={context.theme.text.muted}>
                  {agentName(context, id())}
                </text>
                <StateBadge sessionID={id()} />
              </box>
              <Show when={session()?.model?.id}>
                {(model) => <Row label="Model" value={model()} />}
              </Show>
              <Show when={toolActivity(context, id(), now())}>
                {(tool) => <Row label="Using" value={tool()} />}
              </Show>
              <Show when={elapsed(context, id(), now())}>
                {(time) => <Row label="Working for" value={time()} />}
              </Show>
              <Show when={lastRun(context, id())}>
                {(summary) => <Row label="Done in" value={summary()} />}
              </Show>
              <Show when={totalCost() > 0}>
                <Row label="Total cost" value={`$${totalCost().toFixed(3)}`} />
              </Show>
            </Card>
            <Show when={warnings().length}>
              <Card
                title="Check this"
                color={context.theme.text.feedback.error.base}
              >
                <For each={warnings()}>
                  {(warning) => (
                    <HoverAction
                      direction="row"
                      onActivate={() =>
                        context.ui.router.navigate({
                          type: "session",
                          sessionID: warning.sessionID,
                        })
                      }
                    >
                      <text fg={context.theme.text.base} wrapMode="word">
                        {agentName(context, warning.sessionID)}:{" "}
                        {warning.text} ›
                      </text>
                    </HoverAction>
                  )}
                </For>
              </Card>
            </Show>
            <Show when={changes().length}>
              <HoverAction
                paddingLeft={2}
                onActivate={() => show("activity")}
              >
                <Row
                  label={`${changes().length} files changed ›`}
                  value={changeTotals(changes())}
                />
              </HoverAction>
            </Show>
            <ContextCard sessionID={id()} width={props.panel.width} />
            <Show when={active().length}>
              <Card title={`Sub-agents working (${active().length})`}>
                <For each={active()}>
                  {(child) => (
                    <HoverAction
                      direction="column"
                      onActivate={() =>
                        context.ui.router.navigate({
                          type: "session",
                          sessionID: child,
                        })
                      }
                    >
                      <box
                        flexDirection="row"
                        justifyContent="space-between"
                        gap={1}
                      >
                        <box flexDirection="row" gap={1}>
                          <StateBadge sessionID={child} iconOnly />
                          <text fg={context.theme.text.base}>
                            {agentName(context, child)}
                          </text>
                        </box>
                        <text fg={context.theme.text.muted}>
                          {elapsed(context, child, now()) ?? ""}
                        </text>
                      </box>
                      <text fg={context.theme.text.muted}>
                        {"  "}In{" "}
                        {num(
                          context.data.session.get(child)?.tokens.input ?? 0,
                        )}{" "}
                        · Out{" "}
                        {num(
                          context.data.session.get(child)?.tokens.output ?? 0,
                        )}
                      </text>
                      <Show when={toolActivity(context, child, now())}>
                        {(tool) => (
                          <text fg={context.theme.text.feedback.info.base}>
                            {"  "}↳ {tool()}
                          </text>
                        )}
                      </Show>
                    </HoverAction>
                  )}
                </For>
              </Card>
            </Show>
          </box>
        </Show>

        <Show when={view.tab === "agents"}>
          <box flexDirection="column" gap={1}>
            <Show when={!children().length}>
              <text fg={context.theme.text.muted} wrapMode="word">
                No sub-agents yet. Ask the agent to delegate a task.
              </text>
            </Show>
            <Show when={active().length}>
              <text fg={context.theme.text.feedback.warning.base}>
                <b>Running ({active().length})</b>
              </text>
              <For each={active()}>
                {(child) => <AgentRow sessionID={child} />}
              </For>
            </Show>
            <Show when={finished().length}>
              <text fg={context.theme.text.muted}>
                <b>Finished ({finished().length})</b>
              </text>
              <For each={finished()}>
                {(child) => <AgentRow sessionID={child} />}
              </For>
            </Show>
          </box>
        </Show>

        <Show when={view.tab === "mcp"}>
          <box flexDirection="column" gap={1}>
            <Show when={broken().length}>
              <Card
                title="Needs attention"
                color={context.theme.text.feedback.error.base}
              >
                <For each={broken()}>
                  {(server) => (
                    <Row
                      label={server.name}
                      value={
                        server.status.status === "needs_auth"
                          ? "Login required"
                          : "Connection failed"
                      }
                      color={context.theme.text.feedback.error.base}
                    />
                  )}
                </For>
              </Card>
            </Show>
            <Card title={`Connected (${connected().length})`}>
              <For
                each={connected()}
                fallback={<text fg={context.theme.text.muted}>None</text>}
              >
                {(server) => (
                  <Row
                    label={server.name}
                    value="●"
                    color={context.theme.text.feedback.success.base}
                  />
                )}
              </For>
            </Card>
            <Show when={others().length}>
              <Card title="Inactive">
                <For each={others()}>
                  {(server) => (
                    <Row label={server.name} value={server.status.status} />
                  )}
                </For>
              </Card>
            </Show>
          </box>
        </Show>
      </scrollbox>

      <box
        flexDirection={props.panel.width < 48 ? "column" : "row"}
        flexShrink={0}
        gap={1}
        justifyContent={
          props.panel.width < 48 ? "flex-start" : "space-between"
        }
      >
        <HoverAction
          paddingLeft={1}
          paddingRight={1}
          onActivate={() => props.toggle("autoOpen")}
        >
          <text fg={context.theme.text.muted}>
            {props.prefs.autoOpen ? "●" : "○"} Auto-open
          </text>
        </HoverAction>
        <HoverAction
          paddingLeft={1}
          paddingRight={1}
          onActivate={() => props.toggle("notify")}
        >
          <text fg={context.theme.text.muted}>
            {props.prefs.notify ? "●" : "○"} Notify
          </text>
        </HoverAction>
        <HoverAction
          paddingLeft={1}
          paddingRight={1}
          onActivate={() => props.panel.toggleFullscreen()}
        >
          <text fg={context.theme.text.muted}>⛶ Full screen</text>
        </HoverAction>
      </box>
    </box>
  );
}
