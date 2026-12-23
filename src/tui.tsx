/** @jsxImportSource @opentui/solid */
import { Plugin } from "@opencode/plugin/tui";
import { Show } from "solid-js";
import { PANEL_ID } from "./dashboard/data";
import type { Prefs } from "./dashboard/data";
import { Dashboard } from "./dashboard/dashboard";
import { AutoOpen, Footer } from "./dashboard/footer";

export default Plugin.define({
  id: "opencode.agent-desk",
  setup(context) {
    const [prefs, setPrefs] = context.storage.store<Prefs>("prefs", {
      initial: { autoOpen: true, notify: true },
    });
    const toggle = (key: keyof Prefs) =>
      void setPrefs((draft) => {
        draft[key] = !draft[key];
      });
    const open = () => {
      if (!context.ui.panel.open(PANEL_ID))
        context.ui.toast.show({
          message: "Open this panel from an active session.",
          variant: "info",
        });
    };
    const refresh = (event: { data: { sessionID: string } }) =>
      void context.data.session.sync(event.data.sessionID);

    const listeners = [
      ...(["shell.created", "shell.exited", "shell.deleted"] as const).map(
        (type) =>
          context.data.on(
            type,
            (event) => void context.data.shell.sync(event.location),
          ),
      ),
      ...(
        [
          "session.inbox.enqueued",
          "session.inbox.delivered",
          "session.inbox.cancelled",
        ] as const
      ).map((type) =>
        context.data.on(
          type,
          (event) =>
            void context.data.session.pending.sync(event.data.sessionID),
        ),
      ),
    ];

    const finished = (sessionID: string, ok: boolean) => {
      void context.data.session.sync(sessionID);
      if (!prefs.notify) return;
      const child = Boolean(context.data.session.get(sessionID)?.parentID);
      const title = context.data.session.get(sessionID)?.title ?? "Session";
      const message = `${title}: ${ok ? "finished" : "failed"}`;
      context.ui.toast.show({
        message,
        variant: ok ? "success" : "error",
        sessionID,
      });
      void context.attention.notify({
        title: "OpenCode",
        message,
        notification: { when: "blurred" },
        sound: {
          name: !ok ? "error" : child ? "subagent_done" : "done",
          when: "blurred",
        },
      });
    };

    const needsYou = (sessionID: string, message: string) => {
      void context.data.session.permission.sync(sessionID);
      void context.data.session.form.sync(sessionID);
      if (!prefs.notify) return;
      context.ui.toast.show({ message, variant: "warning", sessionID });
      void context.attention.notify({
        title: "OpenCode",
        message,
        notification: { when: "blurred" },
        sound: { name: "permission", when: "blurred" },
      });
    };

    const cleanups = [
      ...listeners,
      context.data.on("permission.asked", (event) =>
        needsYou(event.data.sessionID, "Waiting for your approval"),
      ),
      context.data.on("form.created", (event) =>
        needsYou(event.data.form.sessionID, "The agent has a question"),
      ),
      context.ui.slot({
        append: "session.panel",
        render: (panel) => (
          <Show when={panel.name === PANEL_ID}>
            <Dashboard panel={panel} prefs={prefs} toggle={toggle} />
          </Show>
        ),
      }),
      context.ui.slot({
        append: "session.composer.top",
        render: () => <AutoOpen prefs={prefs} />,
      }),
      context.ui.slot({
        append: "prompt.footer.status",
        render: (footer) => <Footer footer={footer} />,
      }),
      context.data.on("session.status", refresh),
      context.data.on("session.step.ended", refresh),
      context.data.on(
        "session.created",
        (event) => void context.data.session.sync(event.data.sessionID),
      ),
      context.data.on("session.execution.succeeded", (event) =>
        finished(event.data.sessionID, true),
      ),
      context.data.on("session.execution.failed", (event) =>
        finished(event.data.sessionID, false),
      ),
      context.data.on("session.execution.interrupted", refresh),
    ];

    context.keymap.layer(() => ({
      mode: "global",
      commands: [
        {
          id: "opencode.agent-desk.open",
          title: "Open agent dashboard",
          group: "OpenCode",
          palette: true,
          slash: { name: "agent-desk" },
          run: open,
        },
        {
          id: "opencode.agent-desk.notify",
          title: "Toggle notifications",
          group: "OpenCode",
          palette: true,
          slash: { name: "agent-desk-notify" },
          run: () => {
            toggle("notify");
          },
        },
      ],
    }));

    return () => cleanups.forEach((cleanup) => cleanup());
  },
});
