/** @jsxImportSource @opentui/solid */
import { usePlugin } from "@opencode/plugin/tui";
import type { RGBA } from "@opentui/core";
import type { JSX } from "@opentui/solid";
import { createSignal, onCleanup, Show } from "solid-js";
import { stateFor } from "./data";

export function Card(props: {
  title: string;
  color?: RGBA;
  children: JSX.Element;
}) {
  const context = usePlugin();
  return (
    <box
      flexDirection="column"
      flexShrink={0}
      border
      borderStyle="rounded"
      borderColor={props.color ?? context.theme.text.muted}
      title={` ${props.title} `}
      paddingLeft={1}
      paddingRight={1}
    >
      {props.children}
    </box>
  );
}

/** Label on the left, value on the right. */
export function Row(props: { label: string; value: string; color?: RGBA }) {
  const context = usePlugin();
  return (
    <box flexDirection="row" justifyContent="space-between" gap={1}>
      <text fg={context.theme.text.muted}>{props.label}</text>
      <text fg={props.color ?? context.theme.text.base}>{props.value}</text>
    </box>
  );
}

export function HoverAction(props: {
  children: JSX.Element;
  onActivate: () => void;
  direction?: "row" | "column";
  backgroundColor?: RGBA;
  flexGrow?: number;
  paddingLeft?: number;
  paddingRight?: number;
}) {
  const context = usePlugin();
  const [hovered, setHovered] = createSignal(false);
  return (
    <box
      flexDirection={props.direction ?? "row"}
      flexGrow={props.flexGrow ?? 0}
      flexShrink={0}
      paddingLeft={props.paddingLeft}
      paddingRight={props.paddingRight}
      backgroundColor={
        hovered() ? context.theme.background.raised.max : props.backgroundColor
      }
      onMouseOver={() => setHovered(true)}
      onMouseOut={() => setHovered(false)}
      onMouseUp={props.onActivate}
    >
      {props.children}
    </box>
  );
}

export const FRAMES = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];

/** The plugin API has no terminal spinner, so this draws one. */
export function Spinner(props: { color: RGBA }) {
  const [frame, setFrame] = createSignal(0);
  const timer = setInterval(() => setFrame((n) => (n + 1) % FRAMES.length), 80);
  onCleanup(() => clearInterval(timer));
  return <text fg={props.color}>{FRAMES[frame()]}</text>;
}

/** State of a session, with an animated icon while it is running. */
export function StateBadge(props: { sessionID: string; iconOnly?: boolean }) {
  const context = usePlugin();
  const state = () => stateFor(context, props.sessionID);
  const spinning = () => state().label.endsWith("RUNNING");
  const [icon, ...words] = [
    () => state().label.split(" ")[0],
    () => state().label.split(" ").slice(1).join(" "),
  ];
  return (
    <box flexDirection="row" flexShrink={0} gap={1}>
      <Show
        when={spinning()}
        fallback={<text fg={state().color}>{icon()}</text>}
      >
        <Spinner color={state().color} />
      </Show>
      <Show when={!props.iconOnly}>
        <text fg={state().color}>{words[0]!()}</text>
      </Show>
    </box>
  );
}
