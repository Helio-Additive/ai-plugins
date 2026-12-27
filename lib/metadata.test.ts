import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadPluginSpecs, renderPlugin, root } from "./build";

const plugins = await loadPluginSpecs();
const sourceUrl = "https://github.com/Helio-Additive/slicer-cli/blob/main/docs/open-source.md";

describe("public plugin metadata", () => {
  let metadataSource: string;
  beforeAll(async () => {
    metadataSource = await mkdtemp(join(tmpdir(), "plugin-metadata-"));
    await mkdir(join(metadataSource, "skills", "example"), { recursive: true });
    await writeFile(join(metadataSource, "skills", "example", "SKILL.mdx"),
      "---\nname: example\ndescription: Minimal metadata test fixture.\n---\n\nPreserve this skill.\n");
  });
  afterAll(async () => {
    if (metadataSource) await rm(metadataSource, { recursive: true, force: true });
  });

  test("homepage is optional and rejects invalid or credential-bearing URLs", async () => {
    const directory = await mkdtemp(join(tmpdir(), "plugin-homepage-"));
    try {
      const source = join(directory, "example");
      await mkdir(source);
      for (const homepage of [undefined, "https://example.com/product"]) {
        await writeFile(join(source, "spec.yaml"), JSON.stringify({ ...plugins[0]!.spec, homepage }));
        expect((await loadPluginSpecs(directory))[0]!.spec.homepage).toBe(homepage);
      }
      for (const homepage of ["", "http://example.com", "/relative", "https://", "https://bad host",
        "https://user:secret@example.com", "https://user@example.com", "https://example.com/#fragment",
        "https://example.com/" + "x".repeat(1024)]) {
        await writeFile(join(source, "spec.yaml"), JSON.stringify({ ...plugins[0]!.spec, homepage }));
        await expect(loadPluginSpecs(directory)).rejects.toThrow();
      }
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  for (const { spec } of plugins) {
    test(`${spec.name}: publishes directory links only in the native Claude manifest`, async () => {
      const options = { testUrl: "http://localhost:8080", testVendor: "anthropic" };
      const bundles = await renderPlugin(spec, metadataSource, options);
      const baseline = await renderPlugin({ ...spec, anthropicDirectory: undefined }, metadataSource, options);
      for (const [provider, outputs] of bundles) {
        const before = baseline.get(provider)!;
        expect([...outputs.keys()]).toEqual([...before.keys()]);
        for (const [path, content] of outputs) {
          if (path === ".claude-plugin/plugin.json") {
            expect(JSON.parse(String(content))).toEqual({
              ...JSON.parse(String(before.get(path))),
              author: { name: "Helio Additive", url: "https://www.helioadditive.com" },
              supportUrl: "https://www.helioadditive.com/contact",
              privacyPolicyUrl: "https://www.helioadditive.com/en-us/policies/privacy",
              termsOfServiceUrl: "https://www.helioadditive.com/en-us/policies/terms",
              documentationUrl: "https://github.com/Helio-Additive/ai-plugins/blob/main/README.md",
              repository: "https://github.com/Helio-Additive/ai-plugins",
              keywords: spec.anthropicDirectory!.keywords,
            });
            expect(JSON.parse(String(content)).displayName).toBe(spec.displayName);
            expect(spec.anthropicDirectory!.keywords!.length).toBeGreaterThan(0);
          } else {
            expect(content).toEqual(before.get(path)!);
          }
        }
      }
      for (const provider of ["anthropic", "test"]) {
        expect(bundles.get(provider)!.has(".claude-plugin/plugin.json")).toBe(true);
      }
    });

    test(`${spec.name}: projects optional homepage without changing MCP or OAuth`, async () => {
      const homepage = "https://example.com/product";
      for (const testVendor of ["openai", "anthropic"]) {
        const options = { testUrl: "http://localhost:8080", testVendor };
        // Metadata projection does not require recompiling the full scripting
        // schema. A real small skill still checks unchanged non-manifest bytes.
        const baseline = await renderPlugin({ ...spec, homepage: undefined }, metadataSource, options);
        const bundles = await renderPlugin({ ...spec, homepage }, metadataSource, options);
        for (const [provider, outputs] of bundles) {
          for (const [path, content] of outputs) {
            if (!path.endsWith("plugin.json")) {
              expect(content).toEqual(baseline.get(provider)!.get(path)!);
              continue;
            }
            const manifest = JSON.parse(String(content));
            const before = JSON.parse(String(baseline.get(provider)!.get(path)));
            expect(before.homepage).toBeUndefined();
            expect(before.extensions?.["com.openai"]?.interface?.websiteURL).toBeUndefined();
            expect(before.interface?.websiteURL).toBeUndefined();
            if (path === "kimi.plugin.json") {
              // No undocumented Kimi homepage/websiteURL fields.
              expect(manifest).toEqual(before);
              continue;
            }
            if (path === ".codex-plugin/plugin.json") {
              expect(manifest.interface.websiteURL).toBe(homepage);
              delete manifest.interface.websiteURL;
            } else {
              expect(manifest.homepage).toBe(homepage);
              delete manifest.homepage;
              if (path === "plugin.json") {
                expect(manifest.extensions["com.openai"].interface.websiteURL).toBe(homepage);
                delete manifest.extensions["com.openai"].interface.websiteURL;
              }
            }
            expect(manifest).toEqual(before);
          }
        }
      }
    });
  }

  for (const name of ["helioadditive-slicing", "helioadditive-dragon"]) {
    test(`${name}: source links reach every provider without assigning a plugin licence`, async () => {
      const { spec, source } = plugins.find(p => p.spec.name === name)!;
      expect(spec.homepage).toBe("https://www.helioadditive.com");
      expect(spec.shortDescription.length).toBeLessThanOrEqual(30);
      for (const testVendor of ["openai", "anthropic"]) {
        const bundles = await renderPlugin(spec, source, { testUrl: "http://localhost:8080", testVendor });
        for (const outputs of bundles.values()) {
          for (const [path, content] of outputs) {
            if (!path.endsWith("plugin.json")) continue;
            const manifest = JSON.parse(String(content));
            expect(manifest.description).toContain(sourceUrl);
            expect(manifest.license).toBeUndefined();
            const presentation = manifest.extensions?.["com.openai"]?.interface ?? manifest.interface;
            if (presentation) expect(presentation.longDescription).toContain(sourceUrl);
          }
          const skills = name === "helioadditive-slicing"
            ? ["helio-slicing-tools", "create-slice", "gcode-timing"] : ["helio-dragon-tools"];
          for (const skill of skills) {
            expect(String(outputs.get(`skills/${skill}/SKILL.md`))).toContain(sourceUrl);
          }
        }
      }
    });
  }

  test("a plugin README ships only in Claude bundles and discloses where files go", async () => {
    const withConnector = plugins.filter(({ spec }) =>
      ["helioadditive-slicing", "helioadditive-dragon"].includes(spec.name));
    expect(withConnector).toHaveLength(2);
    for (const { spec, source } of withConnector) {
      const readme = await readFile(join(source, "README.md"), "utf8");
      // Claude's directory requires at least 40 words outside code blocks.
      expect(readme.replace(/```[\s\S]*?```/g, "").split(/\s+/).filter(Boolean).length).toBeGreaterThan(40);
      expect(readme).toContain(`# ${spec.displayName}`);
      expect(readme).toContain(spec.mcp!.anthropic!.url);
      expect(readme).toContain("What this plugin sends and where");
      const bundles = await renderPlugin(spec, source, { testUrl: "http://localhost:8080", testVendor: "anthropic" });
      for (const [provider, outputs] of bundles) {
        expect(outputs.get("README.md")).toBe(provider === "anthropic" || provider === "test" ? readme : undefined);
      }
      const other = await renderPlugin(spec, source, { testUrl: "http://localhost:8080", testVendor: "openai" });
      expect(other.get("test")!.has("README.md")).toBe(false);
    }
    const { spec } = withConnector[0]!;
    // A plugin without a README still builds.
    const bare = await renderPlugin(spec, metadataSource, { testUrl: "http://localhost:8080", testVendor: "anthropic" });
    expect(bare.get("anthropic")!.has("README.md")).toBe(false);
  });

  test("the Dragon README describes every connector tool its skills call and when a run starts", async () => {
    const { source } = plugins.find(p => p.spec.name === "helioadditive-dragon")!;
    const readme = await readFile(join(source, "README.md"), "utf8");
    const outputs = (await renderPlugin(plugins.find(p => p.spec.name === "helioadditive-dragon")!.spec, source)).get("anthropic")!;
    // Claude's directory compares the listing with what the tools do, so a tool a skill
    // calls must be described in the README.
    const called = new Set<string>();
    for (const [path, content] of outputs) {
      if (!path.startsWith("skills/")) continue;
      for (const [, tool] of String(content).matchAll(/`((?:[a-z]+_)?dragon_[a-z_]+|get_presigned_url)`/g)) called.add(tool!);
    }
    expect([...called].sort()).toEqual([
      "dragon_catalog", "dragon_optimization_options", "get_dragon_run", "get_presigned_url",
      "prepare_dragon_run", "start_dragon_run", "stop_dragon_run",
    ]);
    for (const tool of called) expect(readme).toContain(`| \`${tool}\` |`);
    // The start skill treats a request to run as the go-ahead, so the README must not
    // promise a second confirmation.
    expect(readme).toContain("## When a run starts");
    expect(readme).not.toMatch(/waits for your confirmation/i);
  });

  test("Claude bundles carry the listing icon as their only image, and no portable manifest", async () => {
    // The shared icon falls back to the logo when the repository has no separate icon.
    const icon = await readFile(join(root, "assets/icon.png")).catch(() => readFile(join(root, "assets/logo.png")));
    for (const { spec, source } of plugins) {
      const bundles = await renderPlugin(spec, source, { testUrl: "http://localhost:8080", testVendor: "anthropic" });
      for (const [provider, outputs] of bundles) {
        const claude = provider === "anthropic" || provider === "test";
        expect(outputs.has(".claude-plugin/icon.png")).toBe(claude);
        for (const key of outputs.keys()) expect(key).not.toContain("\\");
        if (!claude) {
          expect(outputs.get("assets/icon.png")).toEqual(icon);
          continue;
        }
        // Claude's directory refuses images a plugin doesn't need, and reads only .claude-plugin/.
        expect(outputs.get(".claude-plugin/icon.png")).toEqual(icon);
        expect([...outputs.keys()].filter(path => /\.(png|jpe?g|gif|svg|webp|ico|woff2?|ttf|otf)$/i.test(path))).toEqual([".claude-plugin/icon.png"]);
        expect(outputs.has("plugin.json")).toBe(false);
      }
    }
  });

  test("every bundle carries the repository licence, with no SPDX identifier in its manifest", async () => {
    const licence = await readFile(join(root, "LICENSE"), "utf8");
    expect(licence).toStartWith("Helio AI Plugins License\n");
    expect(licence).toContain("Helio Additive, Inc.");
    for (const { spec, source } of plugins) {
      const bundles = await renderPlugin(spec, source, { testUrl: "http://localhost:8080", testVendor: "anthropic" });
      expect([...bundles.keys()]).toEqual(["openai", "anthropic", "kimi-global", "kimi-china", "codex", "test"]);
      for (const outputs of bundles.values()) {
        // Hosts copy only the bundle folder, so the licence has to travel inside it.
        expect(outputs.get("LICENSE")).toBe(licence);
        for (const [path, content] of outputs) {
          // The licence is Helio's own text: an SPDX identifier in a manifest would misstate it.
          if (path.endsWith("plugin.json")) expect(JSON.parse(String(content)).license).toBeUndefined();
        }
      }
    }
  });
});
