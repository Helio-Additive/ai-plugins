import { mkdir, readFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { loadPluginSpecs, root } from "../lib/build";

// `<plugin directory>-v<version>`, e.g. `slicing-v0.1.2`, packages that plugin only.
// Without a tag, every plugin is packaged at its own spec version (CI check).
const tag = process.argv[2];
let plugins = await loadPluginSpecs();
if (tag !== undefined) {
  const [, directory, version] = tag.match(/^(.+)-v(\d+\.\d+\.\d+)$/) ?? [];
  const plugin = plugins.find(({ source }) => basename(source) === directory);
  if (!plugin) throw new Error(`Release tag ${tag} names no plugin directory; use <plugin>-v<version>.`);
  if (plugin.spec.version !== version) {
    throw new Error(`Release tag ${tag} must match plugins/${directory}/spec.yaml version ${plugin.spec.version}`);
  }
  plugins = [plugin];
}
const output = resolve(root, "dist/releases");
await mkdir(output, { recursive: true });
for (const { source, spec } of plugins) {
  for (const format of [
    { bundle: "codex", suffix: "codex-desktop", manifest: ".codex-plugin/plugin.json", mcp: ".mcp.json" },
    { bundle: "openai", suffix: "openai-submission", manifest: "plugin.json", mcp: "mcp.json" },
  ]) {
    if (format.bundle === "openai" && !spec.openaiSubmission) continue;
    const bundle = join(source, "_generated", format.bundle);
    const manifest = JSON.parse(await readFile(join(bundle, format.manifest), "utf8"));
    if (manifest.version !== spec.version) throw new Error(`Stale bundle: ${spec.name}`);
    if (spec.mcp) {
      const mcp = JSON.parse(await readFile(join(bundle, format.mcp), "utf8"));
      if (mcp.mcpServers[spec.name].url !== spec.mcp.openai.url) throw new Error(`Non-production bundle: ${spec.name}`);
    }
    const zip = join(output, `${spec.name}-${format.suffix}-${spec.version}.zip`);
    await Bun.$`rm -f ${zip}`;
    await Bun.$`zip -qr ${zip} .`.cwd(bundle);
    console.log(zip);
  }
}
