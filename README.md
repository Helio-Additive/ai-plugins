# Helio Additive AI plugins

Plugins that let AI assistants use Helio Additive's services: slice 3D models for
printing, and run Dragon thermal simulation and optimisation on G-code.

| Plugin | What it does |
| --- | --- |
| `helioadditive-slicing` | Slice a model or a 3MF project with Bambu Studio, OrcaSlicer or Snapmaker Orca, check a job, download its files, and compare print times. |
| `helioadditive-dragon` | Plan, start and check Helio Dragon Assess and Enhance runs, and download their results. |
| `scripting` | Skills only: write scripts against the Helio GraphQL API, with templates for ten languages and the full API reference. |

The slicing and Dragon plugins connect to Helio's services and ask you to sign in
with your Helio account the first time you use them. The scripting plugin has no
connection and needs no sign-in.

## Install

### Claude Code

```sh
claude plugin marketplace add Helio-Additive/ai-plugins
claude plugin install helioadditive-slicing@helioadditive-plugins
claude plugin install helioadditive-dragon@helioadditive-plugins
# Optional, skills only:
claude plugin install scripting@helioadditive-plugins
```

The Claude desktop app's **Add marketplace** dialog takes the same repository.
Start a new session (or run `/reload-plugins`), then open `/mcp` to sign in to
each Helio server.

### Codex

```sh
codex plugin marketplace add https://github.com/Helio-Additive/ai-plugins.git --ref main
codex plugin add helioadditive-slicing@helioadditive-plugins
codex plugin add helioadditive-dragon@helioadditive-plugins
# Optional, skills only:
codex plugin add scripting@helioadditive-plugins
```

To update, run `codex plugin marketplace upgrade helioadditive-plugins` and add
the plugins again. Restart Codex to load the new versions.

### Kimi Code CLI

Each plugin has a Kimi bundle: `_generated/kimi-global` worldwide and
`_generated/kimi-china` for mainland China. Clone this repository, then in Kimi
Code CLI:

```text
/plugins install /absolute/path/to/ai-plugins/plugins/slicing/_generated/kimi-global
/reload
/mcp
```

`/mcp` lists the plugin's server; sign in with `/mcp-config login <that name>`.

Use `plugins/dragon/...` for Dragon. Kimi copies the plugin when it installs it,
so install it again after you pull an update. Skills are called as
`/skill:<plugin>:<skill>`.

### OpenAI apps

Download one ZIP per plugin from its newest `<plugin>-v<version>` [release](https://github.com/Helio-Additive/ai-plugins/releases).
Choose `<plugin>-openai-submission-<version>.zip` to upload to OpenAI.
Choose `<plugin>-codex-desktop-<version>.zip` for a desktop host using the native Codex layout.

## First check

After you sign in, ask: "Use Helio slicing to list the available printer
profiles. Do not create a job or upload a file." A list of printers means the
plugin is connected and signed in.

## Source and licences

The plugins and this repository are covered by the
[Helio AI Plugins License](LICENSE), and every plugin bundle carries a copy. In
short: you may use, copy, change and share them to work with Helio's services;
the code templates and snippets are yours to use in any project; and Helio's
hosted services stay subject to the
[Terms of Service](https://www.helioadditive.com/en-us/policies/terms). The
licence text is what applies.

The slicer engines the slicing service runs are open source. Their source,
licences and acknowledgements are listed in
[slicer-cli](https://github.com/Helio-Additive/slicer-cli/blob/main/docs/open-source.md).
Those licences cover the slicer software, not these plugins.

## Release one plugin

Each plugin has its own version and is released on its own. Do these steps for
one plugin at a time:

1. Bump `version` in `plugins/<plugin>/spec.yaml`. Run `just make` and commit the
   regenerated output. Never edit `_generated/` by hand; `bun run test` fails if a
   generated manifest has a different version from its spec.
2. Claude: merge `main` into `release/<plugin>` (for example `release/slicing`).
3. Claude: if the directory refuses the new version, appeal in the directory
   (see the rules below).
4. Publish a GitHub release tagged `<plugin>-v<version>` (for example
   `slicing-v0.1.2`). The release workflow fails unless the tag matches the spec
   version, then builds and attaches only that plugin's ZIPs.
5. OpenAI: upload that plugin's new `<plugin>-openai-submission-<version>.zip`
   by hand in the OpenAI dashboard.

### Claude plugin directory rules

- The directory tracks one branch per plugin: `release/slicing` and
  `release/dragon` (`release/connect` later). It does not track `main`.
- Push to a `release/*` branch only to release that plugin. Each move starts a
  directory scan, and a version that passes goes live by itself.
- What we saw on 2026-12-21: the automated policy check refused every update
  that changed skill text. The refusal text says a text change in a plugin with
  commands or links ("Text changed in a plugin with commands") is not accepted
  automatically, and in a plugin with images no text change is ("Text changed in
  a plugin with images"). An update that changed no plugin text passed and went
  live by itself. Expect a text change to be refused; this is not guaranteed
  either way.
- If a version is refused, appeal in the directory and say: the links are
  required policy, support and documentation pages; the commands only upload
  the user's own file to, or download a result from, an https link that our
  server returned; the icon is the listing icon only. A refused version does
  not change the live version.
- Each plugin's Claude MCP URL must be the same as its directory connector URL,
  so users who have both get one set of tools.

### Connector listing rules

- The tool names on a connector listing change only through a listing edit that
  a reviewer approves. When the MCP server adds, removes or renames a tool,
  update the listing.
- Every tool needs a title and `readOnlyHint` or `destructiveHint`, and its
  description must match what it does. See the
  [review criteria](https://claude.com/docs/connectors/building/review-criteria)
  and [after publishing](https://claude.com/docs/connectors/building/after-publishing).

### Skills rules

- Ship skills only after the MCP server version they describe is deployed.
  Skills must never describe a tool that the live server does not have.
- Slicing skills: after every slice, tell the user which engine was used and
  why, and which desktop app opens the output cleanly. Warn the user when that
  app is not the app that made the input project.

## Contributing

How the plugins are built from their specs, how to test a change locally and how
releases are made: see [CONTRIBUTING.md](CONTRIBUTING.md).
