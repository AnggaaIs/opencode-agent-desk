/** @jsxImportSource @opentui/solid */
import { usePlugin } from "@opencode/plugin/tui";
import type { VcsStatusOutput } from "@opencode/client";
import { createEffect, createSignal, For, onCleanup, Show } from "solid-js";
import { Card, Row } from "./ui";

/** Uncommitted files according to Git, refreshed after each agent step. */
export function useChanges(directory: () => string | undefined) {
  const context = usePlugin();
  const [files, setFiles] = createSignal<VcsStatusOutput["data"]>([]);
  const load = async () => {
    const current = directory();
    if (!current) return;
    try {
      const result = await context.client.vcs.status({
        location: { directory: current },
      });
      if (current === directory()) setFiles(result.data);
    } catch {
      setFiles([]); // Not a Git repository
    }
  };
  createEffect(() => void load());
  onCleanup(context.data.on("session.step.ended", () => void load()));
  onCleanup(context.data.on("session.execution.succeeded", () => void load()));
  return files;
}

export function changeTotals(files: VcsStatusOutput["data"]) {
  const added = files.reduce((sum, f) => sum + f.additions, 0);
  const removed = files.reduce((sum, f) => sum + f.deletions, 0);
  return `+${added} -${removed}`;
}

export function ChangesCard(props: {
  files: VcsStatusOutput["data"];
  width: number;
}) {
  const context = usePlugin();
  const fit = (path: string) => {
    const max = Math.max(12, props.width - 22);
    return path.length > max ? `…${path.slice(1 - max)}` : path;
  };
  return (
    <Show when={props.files.length}>
      <Card title={`Changed files (${props.files.length})`}>
        <For each={props.files.slice(0, 15)}>
          {(file) => (
            <Row
              label={`${file.status[0]!.toUpperCase()} ${fit(file.file)}`}
              value={`+${file.additions} -${file.deletions}`}
            />
          )}
        </For>
        <Show when={props.files.length > 15}>
          <text fg={context.theme.text.muted}>
            +{props.files.length - 15} more
          </text>
        </Show>
      </Card>
    </Show>
  );
}
