/** @jsxImportSource @opentui/solid */
import { usePlugin } from "@opencode/plugin/tui";
import type { SlotMap } from "@opencode/plugin/tui/context";
import { createEffect, onMount, Show } from "solid-js";
import { PANEL_ID } from "./data";
import type { Prefs } from "./data";
import { StateBadge } from "./ui";

export function AutoOpen(props: { prefs: Prefs }) {
  const context = usePlugin();
  onMount(() => {
    if (props.prefs.autoOpen && !context.ui.panel.current())
      context.ui.panel.open(PANEL_ID);
  });
  return null;
}

export function Footer(props: { footer: SlotMap["prompt.footer.status"] }) {
  const context = usePlugin();
  const id = () => props.footer.sessionID;

  createEffect(() => {
    const current = id();
    if (!current) return;
    void context.data.session.pending.sync(current);
    const where = context.data.session.get(current)?.location;
    if (!where) return;
    void context.data.location.vcs.sync(where);
    void context.data.shell.sync(where);
  });

  return (
    <Show when={props.footer.mode === "normal" && id()}>
      {(_) => (
        <box flexDirection="row" gap={1}>
          <StateBadge sessionID={id()!} />
        </box>
      )}
    </Show>
  );
}
