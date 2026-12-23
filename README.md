# OpenCode Agent Desk

A compact OpenCode TUI panel for session status, running subagents, approvals, changed files, tool activity, shells, and MCP connections.

## Requirements

- OpenCode 2.6.7 or later. The plugin has been typechecked against OpenCode 2.6.7; other versions have not been runtime-tested.
- Node.js and npm for local package development.

## Install

After the package is published:

```sh
opencode plugin add opencode-agent-desk
```

OpenCode registers this TUI-only plugin in the global `cli.json`.

For local development, add the absolute plugin directory to the `plugins` array in `~/.config/opencode/cli.json`:

```json
{
  "plugins": ["D:/projects/opencode-agent-desk"]
}
```

Restart OpenCode after changing the plugin list.

## Use

- `/agent-desk` opens the dashboard.
- `/agent-desk-notify` toggles completion and approval notifications.
- The dashboard can auto-open in a session when enabled and no other plugin panel is active.
- Click a tab or interactive row to open its view or related session. Hover highlights controls.

The dashboard reads session, agent, tool, permission, Git, shell, and MCP data through OpenCode's plugin context. It does not estimate task progress.

## Develop

```sh
npm install
npm run typecheck
npm pack --dry-run
```

Husky runs the typecheck before each commit. `prepublishOnly` runs it before publication as well. The package currently has no automated TUI interaction tests; verify mouse interactions and narrow-panel layout in OpenCode before publishing.

## Release

Push a GitHub Release after updating the version and changelog. The `publish.yml` workflow checks the package and publishes that version to npm with provenance. Before the first automated release:

1. Publish the initial package once from an authenticated npm environment (`npm publish --access public`).
2. In npm package settings, configure GitHub Actions as the trusted publisher: owner `AnggaaIs`, repository `opencode-agent-desk`, workflow `publish.yml`.
3. Confirm GitHub Actions is enabled for the repository.

The publish workflow uses npm trusted publishing (OIDC), not a long-lived npm token. Do not create a GitHub Release until the npm trusted publisher has been configured.

## License

MIT. See [LICENSE](LICENSE).
