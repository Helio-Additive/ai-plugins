# Contributing

Contributions are welcome. By opening a pull request you agree to section 6 of
the [Helio AI Plugins License](LICENSE): you keep ownership of your
contribution and give Helio the right to use and relicense it.

## Layout

- `plugins/<plugin>/spec.yaml`: the plugin's identity, presentation text and MCP
  endpoints, checked against `schemas/plugin-spec.schema.json`.
- `plugins/<plugin>/skills/**/*.mdx`: the plugin's skills.
- `plugins/<plugin>/_generated/`: build output, one bundle per host (`anthropic`,
  `codex`, `openai`, `kimi-global`, `kimi-china`). Never edit it by hand; commit it
  with the source change that produced it. `_generated/test/` is local only and
  ignored by Git.
- `assets/`: shared branding images, copied into every bundle.
- `LICENSE`: the plugin licence, copied into every bundle by the build. Change
  it only at the root.
- `.claude-plugin/marketplace.json`: the Claude Code marketplace, written by the
  build. `.agents/plugins/marketplace.json`: the Codex marketplace, kept by hand.
- `lib/build.ts`: finds the specs, checks them and writes the bundles.
- `lib/_generated/`: TypeScript types generated from the schemas.
- `schemas/`: the plugin-spec schema and the pinned Agent Plugins schemas (see
  `schemas/README.md`).
- `scripts/`: build entry points and opt-in host checks.
- `AGENTS.md`: instructions for coding agents working in this repository.

## Build

Use forward slashes for paths inside bundles on every platform. Use native paths
for files on disk and for marketplace installer arguments. On Windows, run
`bun run build` and `bun test lib scripts` from a clean checkout. Check that
all generated files match Git, including the file list. Claude bundles should
contain only `.claude-plugin/icon.png` for branding. Other hosts use
`assets/icon.png`.

Install Nix and Devbox and run `devbox shell`; `devbox.json` pins Bun, Just,
Node and Make. Then:

```sh
bun install --frozen-lockfile
just make
bun run typecheck
bun run test
```

`just make` regenerates the types and every bundle. A plugin's `_generated/` is
only replaced once all of its output rendered, so a rendering error leaves the
last good output in place. If the build fails after that, rebuild with
`just make` before you commit.

## G-code transfer checks

Run `bun test plugins/slicing/gcode-timing-helper.test.ts` with Python 3
available as `python3`. The tests use local fixtures and synthetic URLs.

- On Linux, macOS or Ubuntu in WSL, run the full suite. The timing helper
  needs a POSIX shell, nonblocking file opens and a Python interval timer
  to enforce the 60-second deadline. Keep the FIFO test enabled here.
- Native Windows Python lacks that timer. Use WSL for timing transfers.
  The Windows suite checks that hashing, uploading and downloading stop
  before network access and that a failed download leaves no temporary
  directory. The POSIX cases appear as skipped. Run them separately in WSL.
- The Dragon output helper runs on both platforms. Its tests check binary
  output, timeout configuration, redirect rejection and partial file cleanup.

## Dependency updates

Run `bun audit` after a frozen install. The overrides in `package.json` keep
the HTML selector libraries (`css-what`, `domutils`), MDX helpers (`toml`,
`uuid`) and Hive's proxy dependency (`basic-ftp`) on patched releases.
Remove each override once its parent resolves a patched version on its own.

After changing the lockfile, repeat the build and tests above. Run
`bun scripts/package-release.ts` and `python3 scripts/check-release.py` to
verify the archives. For a dependency-only fix, check that the generated
types and plugin bundles stay unchanged.

## Specs

Each directory under `plugins/` holds a `spec.yaml`; the build finds them by
name, with no registry to update. A spec declares:

- `name`, `version` and `description`. Every generated manifest of the plugin
  takes this version; each plugin is released on its own.
- Optional `homepage`, an HTTPS website.
- `displayName`, `shortDescription`, `longDescription` and `defaultPrompts` for
  the OpenAI presentation.
- `mcp.openai` and `mcp.anthropic` specify the HTTPS URL, public OAuth client ID
  and optional scopes. Codex uses the declared OpenAI endpoint and registration.
- `mcp.kimi-global` and `mcp.kimi-china`: the HTTPS `url` only. Kimi registers its
  own OAuth client when the user signs in, so its manifest has no client fields.
- `testPath`: the plugin's route segment for test bundles, such as `/slicing`.

Unknown fields are rejected. Never put tokens or client secrets in a spec.

To add a plugin, create `plugins/<name>/spec.yaml` and `skills/`, add its
`./plugins/<name>/_generated/codex` entry to `.agents/plugins/marketplace.json`,
and run `just make`. The build writes `.claude-plugin/marketplace.json` from the
specs; commit it with the other generated output and never edit it by hand.

## Test a change locally

A test build adds a `_generated/test/` bundle for one host, pointed at a service
you choose. All three variables are required:

```sh
GENERATE_TEST=true MCP_TEST_URL=https://<test-host> MCP_TEST_VENDOR=anthropic just make
```

`MCP_TEST_URL` is a base URL (HTTP or HTTPS, optional port, no path). The build
appends `/<route><testPath>`, where `testPath` already starts with `/`.
`MCP_TEST_VENDOR` is `openai`, `anthropic`, `kimi-global` or `kimi-china`; the
route is the vendor name, except `kimi` for both Kimi vendors. For example, a
shared test host serves `/openai/slicing`, while Slicing’s dedicated production
URL uses `/openai`. A normal `just make` removes the test bundle.

To build and install a test bundle in one step:

```sh
just install claude   # or: just install codex
```

With `MCP_TEST_URL` set, the installer builds against that test base. Otherwise
Codex copies each plugin's native production package and Claude uses its shared
production service. The installer replaces only the Helio plugins and the
`helioadditive-plugins` marketplace; it stops if that marketplace holds other
plugins. Restart the host afterwards. To keep your normal setup
untouched, set `CLAUDE_CONFIG_DIR` (Claude) or `CODEX_HOME` (Codex) to an empty
temporary folder first.

For Kimi Code CLI, install the test bundle from the TUI with
`/plugins install /absolute/path/to/plugins/<plugin>/_generated/test`.

Opt-in checks, each using temporary homes and never signing in:

- `python3 scripts/check-codex-git-install.py`: installs and upgrades the
  committed Codex packages from a local Git snapshot.
- `python3 scripts/check-codex-install.py`: the `just install codex` helper.
- `python3 scripts/check-host-parser.py` and `python3 scripts/check-host-callback.py`:
  an installed OpenAI host's MCP discovery and sign-in callback, after an `openai`
  test build.

Package and type checks do not prove that sign-in or the live tools work; try the
read-only check in the README with a real account for that.

## Release

Each plugin has its own version in its `spec.yaml` and its own release. Follow
[Release one plugin](README.md#release-one-plugin) and its directory rules. A
release tagged `<plugin>-v<version>` (for example `slicing-v0.1.2`) runs the
release workflow: it checks the tag against that plugin's spec version, builds,
and uploads that plugin's portable OpenAI submission ZIP (if the spec has
directory metadata) and native desktop ZIP. Refresh the API schema snapshot first
if it is stale: `REFRESH_API_SCHEMA=true just make`.

To check the packages locally, run `bun scripts/package-release.ts <plugin>-v<version>`
after `just make` (with no tag it packages every plugin). Run
`python3 scripts/check-release.py [<plugin>]` to inspect the actual archives.
See [OpenAI reviewer preparation](docs/openai-review/README.md) for the v0.1.1 audit and dashboard procedure.
