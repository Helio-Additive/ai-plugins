import { mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import Ajv from "ajv";
import { mdxToMd } from "./mdx";
import pluginSpecSchema from "../schemas/plugin-spec.schema.json";
import type { AgentPluginsManifest } from "./_generated/plugin";
import type { AgentPluginsMCPConfiguration, StreamableHTTPMCPServer } from "./_generated/mcp";
import type { PluginSpec } from "./_generated/plugin-spec";

export const root = resolve(import.meta.dir, "..");
export type BuildOptions = { testUrl?: string; testVendor?: string };
export type Outputs = Map<string, string | Buffer>;

const ajv = new Ajv({ allErrors: true });
const isPluginSpec = ajv.compile<PluginSpec>(pluginSpecSchema);

function checkedUrl(value: string, label: string, allowHttp = false): string {
  let url: URL;
  try { url = new URL(value); }
  catch { throw new Error(`${label} must be an absolute ${allowHttp ? "HTTP or HTTPS" : "HTTPS"} URL.`); }
  if (!(url.protocol === "https:" || (allowHttp && url.protocol === "http:"))
    || !url.hostname || url.username || url.password || url.hash) {
    throw new Error(`${label} must use ${allowHttp ? "HTTP or HTTPS" : "HTTPS"} without credentials or a fragment.`);
  }
  return value;
}

export function readBuildOptions(env: Record<string, string | undefined>): BuildOptions {
  if (env.GENERATE_TEST !== "true") return {};
  const testUrl = env.MCP_TEST_URL?.trim();
  if (!testUrl) throw new Error("GENERATE_TEST=true requires MCP_TEST_URL (a base URL).");
  return { testUrl: checkedTestBaseUrl(testUrl), testVendor: checkedTestVendor(env.MCP_TEST_VENDOR) };
}

const kimiVendors = ["kimi-global", "kimi-china"] as const;
type KimiVendor = (typeof kimiVendors)[number];
type Vendor = "openai" | "anthropic" | KimiVendor;

const isKimiVendor = (value: unknown): value is KimiVendor => kimiVendors.includes(value as KimiVendor);

function checkedTestVendor(value: string | undefined): Vendor {
  if (value !== "openai" && value !== "anthropic" && !isKimiVendor(value)) {
    throw new Error("MCP_TEST_VENDOR must be openai, anthropic, kimi-global, or kimi-china.");
  }
  return value;
}

/** Gateway route prefix for a vendor. Both Kimi regions share `/kimi/<plugin>` on their own domains. */
const routePrefix = (vendor: Vendor) => isKimiVendor(vendor) ? "kimi" : vendor;

function checkedTestBaseUrl(value: string): string {
  const url = new URL(checkedUrl(value, "MCP_TEST_URL", true));
  if (url.pathname !== "/" || url.search) {
    throw new Error("MCP_TEST_URL must be a base URL without a path or query; each plugin supplies its testPath.");
  }
  return url.origin;
}

/** Discover and validate every spec before any generated bundle is replaced. */
export async function loadPluginSpecs(directory = join(root, "plugins")) {
  const entries = (await readdir(directory, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
    .sort((a, b) => a.name.localeCompare(b.name));
  if (!entries.length) throw new Error(`No plugin directories found in ${directory}.`);
  const plugins = await Promise.all(entries.map(async (entry) => {
    const source = join(directory, entry.name);
    const file = join(source, "spec.yaml");
    const contents = await readFile(file, "utf8");
    let spec: unknown;
    try { spec = Bun.YAML.parse(contents); }
    catch (cause) { throw new Error(`Invalid YAML in ${relative(root, file)}.`, { cause }); }
    if (!isPluginSpec(spec)) {
      throw new Error(`Invalid ${relative(root, file)}: ${ajv.errorsText(isPluginSpec.errors, { separator: "; " })}`);
    }
    if (spec.homepage !== undefined) checkedUrl(spec.homepage, `${relative(root, file)} homepage`);
    if (spec.anthropicDirectory) {
      const listing = spec.anthropicDirectory;
      checkedUrl(listing.author.url, `${relative(root, file)} anthropicDirectory.author.url`);
      for (const key of ["supportUrl", "privacyPolicyUrl", "termsOfServiceUrl"] as const) {
        checkedUrl(listing[key], `${relative(root, file)} anthropicDirectory.${key}`);
      }
      for (const key of ["documentationUrl", "repository"] as const) {
        if (listing[key] !== undefined) checkedUrl(listing[key], `${relative(root, file)} anthropicDirectory.${key}`);
      }
    }
    if (spec.openaiSubmission && "cases" in spec.openaiSubmission) {
      for (const key of ["supportURL", "privacyPolicyURL", "termsOfServiceURL"] as const) {
        checkedUrl(spec.openaiSubmission[key], `${relative(root, file)} ${key}`);
      }
    }
    for (const [provider, connection] of Object.entries(spec.mcp ?? {})) {
      checkedUrl(connection.url, `${relative(root, file)} mcp.${provider}.url`);
    }
    return { source, spec };
  }));
  const names = new Set<string>();
  for (const { spec } of plugins) {
    if (names.has(spec.name)) throw new Error(`Duplicate plugin name: ${spec.name}.`);
    names.add(spec.name);
  }
  return plugins;
}

export function providersFor(options: BuildOptions = {}) {
  return options.testUrl === undefined
    ? ["openai", "anthropic", "kimi-global", "kimi-china", "codex"] as const
    : ["openai", "anthropic", "kimi-global", "kimi-china", "codex", "test"] as const;
}

async function files(directory: string): Promise<string[]> {
  return (await readdir(directory, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name)).sort();
}

// Stable formatting keeps generated diffs independent of construction order.
function json(value: unknown): string {
  return JSON.stringify(value, (_key, item) => {
    if (item !== null && typeof item === "object" && !Array.isArray(item)) {
      return Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b)));
    }
    return item;
  }, 2) + "\n";
}

// Bundle keys use slashes on every host. Keep native paths for filesystem access.
export function bundlePath(path: string): string {
  return path.split(sep).join("/");
}

/** Assemble complete provider bundles in memory before writing any output. */
export async function renderPlugin(spec: PluginSpec, source: string, options: BuildOptions = {}): Promise<Map<string, Outputs>> {
  const shared: Outputs = new Map();
  const skillsDirectory = join(source, "skills");
  for (const path of await files(skillsDirectory)) {
    if (!path.endsWith(".mdx")) continue;
    const contents = await readFile(path, "utf8");
    const frontmatter = contents.match(/^(?:\uFEFF)?---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/)?.[0] ?? "";
    const markdown = await mdxToMd(path);
    shared.set(bundlePath(relative(source, path)).slice(0, -1),
      `${frontmatter ? `${frontmatter.trimEnd()}\n\n` : ""}${markdown.trimEnd()}\n`);
  }
  const assetsDirectory = join(root, "assets");
  for (const path of await files(assetsDirectory)) {
    shared.set(bundlePath(relative(root, path)), await readFile(path));
  }
  if (!shared.has("assets/icon.png") && shared.has("assets/logo.png")) {
    shared.set("assets/icon.png", shared.get("assets/logo.png")!);
  }
  // Hosts install only the bundle folder, so every bundle carries the repository licence.
  shared.set("LICENSE", await readFile(join(root, "LICENSE"), "utf8"));
  const manifest = {
    $schema: "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
    name: spec.name,
    version: spec.version,
    description: spec.description,
    ...(spec.homepage === undefined ? {} : { homepage: spec.homepage }),
    author: { name: "Helio-Additive" },
    extensions: {
      "com.openai": {
        interface: {
          displayName: spec.displayName,
          shortDescription: spec.shortDescription,
          longDescription: spec.longDescription,
          ...(spec.homepage === undefined ? {} : { websiteURL: spec.homepage }),
          defaultPrompt: spec.defaultPrompts,
          developerName: "Helio-Additive",
          composerIcon: "./assets/icon.png",
          composerIconDark: "./assets/logo-dark.png",
          logo: "./assets/logo.png",
          logoDark: "./assets/logo-dark.png",
          category: "Productivity",
          capabilities: ["Read", "Write"],
        },
      },
    },
  } satisfies AgentPluginsManifest;
  // Kimi Code CLI reads only kimi.plugin.json (https://www.kimi.com/code/docs/en/kimi-code-cli/customization/plugins.html).
  // Its mcpServers reuse Kimi's MCP schema, which has no OAuth client or scope fields:
  // the CLI discovers OAuth metadata and registers a public client dynamically, so only
  // the endpoint is projected. Presentation uses Kimi's own `interface` fields.
  const kimiManifest = (url?: string) => json({
    name: spec.name, version: spec.version, description: spec.description, author: manifest.author,
    skills: "./skills/",
    interface: {
      displayName: spec.displayName, shortDescription: spec.shortDescription,
      longDescription: spec.longDescription, developerName: manifest.author.name,
    },
    ...(url === undefined ? {} : { mcpServers: { [spec.name]: { url } } }),
  });
  const packages = new Map<string, Outputs>();
  for (const provider of providersFor(options)) {
    const outputs = new Map(shared);
    const claude = provider === "anthropic" || (provider === "test" && options.testVendor === "anthropic");
    if (claude) {
      // Claude's directory shows the bundle README as the listing page and expects it to say
      // what the plugin sends and fetches. Other hosts' bundles stay as submitted.
      const readme = await readFile(join(source, "README.md"), "utf8").catch((cause: NodeJS.ErrnoException) => {
        if (cause.code === "ENOENT") return undefined;
        throw cause;
      });
      if (readme !== undefined) outputs.set("README.md", readme);
      // Claude's directory looks for the listing icon beside the manifest.
      const icon = shared.get("assets/icon.png");
      if (icon !== undefined) outputs.set(".claude-plugin/icon.png", icon);
      outputs.set(".claude-plugin/plugin.json", json({
        // Without displayName the Claude directory derives a listing name from the slug.
        name: manifest.name, displayName: spec.displayName, version: manifest.version,
        description: manifest.description,
        homepage: spec.homepage, author: manifest.author, ...spec.anthropicDirectory,
      }));
    }
    const codex = provider === "codex" || (provider === "test" && options.testVendor === "openai");
    const kimi = isKimiVendor(provider) || (provider === "test" && isKimiVendor(options.testVendor));
    let portableManifest: AgentPluginsManifest = manifest;
    if (provider === "openai" && spec.openaiSubmission) {
      const submission = spec.openaiSubmission;
      if ("cases" in submission) {
        for (const name of submission.bundledFixtures ?? []) {
          const fixture = await readFile(join(root, "docs/openai-review/fixtures", name));
          outputs.set(bundlePath(join("assets/review", name)), fixture);
        }
      }
      const extension = manifest.extensions["com.openai"];
      const listing = "cases" in submission ? {
        interface: {
          ...extension.interface,
          developerName: submission.developerName,
          supportURL: submission.supportURL,
          privacyPolicyURL: submission.privacyPolicyURL,
          termsOfServiceURL: submission.termsOfServiceURL,
          longDescription: [submission.introduction, spec.longDescription].filter(Boolean).join(" "),
        },
        review: { test_cases: submission.cases },
      } : extension;
      portableManifest = {
        ...manifest,
        author: "developerName" in submission ? { name: submission.developerName } : manifest.author,
        extensions: { "com.openai": {
          ...listing,
          publication: { release_notes: submission.releaseNotes },
        } },
      } satisfies AgentPluginsManifest;
    }
    if (!spec.mcp) {
      if (kimi) {
        outputs.set("kimi.plugin.json", kimiManifest());
        packages.set(provider, outputs);
        continue;
      }
      outputs.set("plugin.json", json(portableManifest));
      if (codex) {
        outputs.delete("plugin.json");
        outputs.set(".codex-plugin/plugin.json", json({ name: manifest.name, version: manifest.version, description: manifest.description, interface: manifest.extensions["com.openai"].interface, skills: "./skills/" }));
      }
      packages.set(provider, outputs);
      continue;
    }
    const vendor = provider === "test" ? checkedTestVendor(options.testVendor)
      : provider === "codex" ? "openai" : provider;
    const endpoint = (declared: string) => provider === "test" && options.testUrl !== undefined
      ? checkedTestBaseUrl(options.testUrl) + "/" + routePrefix(vendor) + spec.testPath : declared;
    if (isKimiVendor(vendor)) {
      outputs.set("kimi.plugin.json", kimiManifest(endpoint(spec.mcp[vendor].url)));
      packages.set(provider, outputs);
      continue;
    }
    const connection = spec.mcp[vendor];
    // OpenAI documents server-level auth extensions omitted by the published MCP
    // schema. Reuse the generated plugin's namespace shape; do not patch the schema.
    const server = {
      type: "streamable-http",
      url: endpoint(connection.url),
      extensions: {
        "com.openai": {
          auth: {
            type: "oauth",
            // Only the submission bundle: a test bundle may sign in at another issuer.
            ...(provider === "openai" && connection.authorizationUrl && connection.tokenUrl
              ? { authorizationUrl: connection.authorizationUrl, tokenUrl: connection.tokenUrl } : {}),
            client: {
              mode: "provided",
              clientId: connection.clientId,
              ...(connection.tokenEndpointAuthMethod ? { tokenEndpointAuthMethod: connection.tokenEndpointAuthMethod } : {}),
            },
            ...(connection.scopes ? { baseScopes: connection.scopes } : {}),
          },
        },
      },
    } satisfies StreamableHTTPMCPServer & Pick<AgentPluginsManifest, "extensions">;
    const mcp = {
      $schema: "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json",
      mcpServers: { [spec.name]: server },
    } satisfies AgentPluginsMCPConfiguration;
    outputs.set("plugin.json", json(portableManifest));
    if (claude) {
      outputs.set(".mcp.json", json({
        mcpServers: {
          [spec.name]: {
            type: "http",
            url: server.url,
            oauth: {
              clientId: server.extensions["com.openai"].auth.client.clientId,
              ...(connection.scopes ? { scopes: connection.scopes.join(" ") } : {}),
            },
          },
        },
      }));
    } else if (codex) {
      // The desktop legacy loader ignores MCP servers when root plugin.json exists.
      outputs.delete("plugin.json");
      outputs.set(".codex-plugin/plugin.json", json({
        name: manifest.name, version: manifest.version, description: manifest.description,
        interface: manifest.extensions["com.openai"].interface,
        skills: "./skills/", mcpServers: "./.mcp.json",
      }));
      outputs.set(".mcp.json", json({ mcpServers: { [spec.name]: {
        type: "http", url: server.url,
        oauth: { clientId: connection.clientId, callbackUrl: "http://127.0.0.1/callback" },
        ...(connection.scopes ? { scopes: connection.scopes } : {}),
      } } }));
    } else {
      outputs.set("mcp.json", json(mcp));
    }
    packages.set(provider, outputs);
  }
  for (const [provider, outputs] of packages) {
    if (provider !== "anthropic" && !(provider === "test" && options.testVendor === "anthropic")) continue;
    // Claude reads only .claude-plugin/, and its directory refuses images a plugin doesn't
    // need. Keep the listing icon; drop the portable manifest and the images it names.
    outputs.delete("plugin.json");
    for (const path of [...outputs.keys()]) if (path.startsWith("assets/")) outputs.delete(path);
  }
  return packages;
}

export async function buildPlugin(spec: PluginSpec, source: string, options: BuildOptions = {}): Promise<void> {
  // Render everything first, preserving previous installations on compilation errors.
  const packages = await renderPlugin(spec, source, options);
  const destination = join(source, "_generated");
  // Stage beside the destination so the final rename is always on the same filesystem.
  const staging = await mkdtemp(join(dirname(destination), ".generated-"));
  try {
    for (const [bundle, outputs] of packages) {
      for (const [path, contents] of outputs) {
        const destination = join(staging, bundle, path);
        await mkdir(dirname(destination), { recursive: true });
        await writeFile(destination, contents);
      }
    }
    // Everything below _generated is owned by this generator, including stale bundles.
    await rm(destination, { recursive: true, force: true });
    await rename(staging, destination);
    console.log(`Built ${relative(root, destination)} (${packages.size} bundles)`);
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}
