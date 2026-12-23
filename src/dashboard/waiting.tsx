/** @jsxImportSource @opentui/solid */
import { usePlugin } from "@opencode/plugin/tui";
import { createSignal, For, Show } from "solid-js";
import { agentName } from "./data";
import { Card, HoverAction } from "./ui";

/** Longer requests must be reviewed in their session, not approved from here. */
const MAX_APPROVABLE = 400;

export function WaitingCard(props: { sessionIDs: string[] }) {
  const context = usePlugin();
  const [busy, setBusy] = createSignal<string>();
  const location = (sessionID: string) =>
    context.data.session.get(sessionID)?.location;
  const permissions = () =>
    props.sessionIDs.flatMap(
      (id) => context.data.session.permission.list(id) ?? [],
    );
  const forms = () =>
    props.sessionIDs.flatMap(
      (id) => context.data.session.form.list(id, location(id)) ?? [],
    );
  const open = (sessionID: string) =>
    context.ui.router.navigate({ type: "session", sessionID });

  const reply = async (
    sessionID: string,
    requestID: string,
    decision: "once" | "reject",
  ) => {
    if (busy()) return;
    setBusy(requestID);
    try {
      await context.client.permission.reply({ sessionID, requestID, decision });
      await context.data.session.permission.sync(sessionID);
    } catch {
      context.ui.toast.show({
        message: "Could not send the reply. Open the session instead.",
        variant: "error",
      });
    } finally {
      setBusy(undefined);
    }
  };

  return (
    <Show when={permissions().length + forms().length}>
      <Card
        title={`Waiting for you (${permissions().length + forms().length})`}
        color={context.theme.text.feedback.warning.base}
      >
        <For each={permissions().slice(0, 1)}>
          {(request) => {
            const detail = () =>
              `${request.action}: ${request.resources.join("\n")}`;
            const short = () =>
              detail().length <= MAX_APPROVABLE &&
              detail().split("\n").length <= 8;
            return (
              <box flexDirection="column">
                <text fg={context.theme.text.base}>
                  <b>{agentName(context, request.sessionID)}</b>
                </text>
                <text fg={context.theme.text.muted} wrapMode="word">
                  {short()
                    ? detail()
                    : `${request.action}: too long to show here`}
                </text>
                <box flexDirection="row" gap={2}>
                  <Show
                    when={busy() === request.id}
                    fallback={
                      <box flexDirection="row" gap={2}>
                        <Show when={short()}>
                          <HoverAction
                            paddingLeft={1}
                            paddingRight={1}
                            onActivate={() =>
                              void reply(request.sessionID, request.id, "once")
                            }
                          >
                            <text
                              fg={context.theme.text.feedback.success.base}
                            >
                              [Allow once]
                            </text>
                          </HoverAction>
                        </Show>
                        <HoverAction
                          paddingLeft={1}
                          paddingRight={1}
                          onActivate={() =>
                            void reply(request.sessionID, request.id, "reject")
                          }
                        >
                          <text fg={context.theme.text.feedback.error.base}>
                            [Reject]
                          </text>
                        </HoverAction>
                      </box>
                    }
                  >
                    <text fg={context.theme.text.muted}>Sending reply…</text>
                  </Show>
                  <HoverAction
                    paddingLeft={1}
                    paddingRight={1}
                    onActivate={() => open(request.sessionID)}
                  >
                    <text fg={context.theme.text.muted}>Open ›</text>
                  </HoverAction>
                </box>
              </box>
            );
          }}
        </For>
        <Show when={permissions().length > 1}>
          <text fg={context.theme.text.muted}>
            +{permissions().length - 1} more approvals
          </text>
        </Show>
        <For each={forms().slice(0, 2)}>
          {(form) => (
            <HoverAction
              onActivate={() => open(form.sessionID)}
            >
              <text fg={context.theme.text.base} wrapMode="word">
                {agentName(context, form.sessionID)} asks: {form.title} ›
              </text>
            </HoverAction>
          )}
        </For>
      </Card>
    </Show>
  );
}
