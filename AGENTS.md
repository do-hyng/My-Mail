<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## README updates for pull requests

For every pull request, compare its changes to the current README. When the change affects a documented feature, user flow, configuration, setup, or verification command, update the relevant passage in that pull request. Run `npm run readme:sync` to refresh the managed route and command list. Leave the README alone when its content is already accurate. Record the work and actual verification in the pull request.

For contributions co-authored by Codex, include the co-author trailer from [CONTRIBUTING.md](CONTRIBUTING.md) in the commit message and preserve it in the final squash commit.
