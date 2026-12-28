import { expect, test } from "bun:test";
import Ajv2020 from "ajv/dist/2020";
import { join } from "node:path";
import manifestSchema from "../schemas/agent-plugins/1.0.0/plugin.schema.json";
import mcpSchema from "../schemas/agent-plugins/1.0.0/mcp.schema.json";
import { loadPluginSpecs, root } from "./build";

const validator = new Ajv2020({ strict: false });
const validateManifest = validator.compile(manifestSchema);
const validateCoreMcp = validator.compile(mcpSchema);

test.each([
  ["dragon", "https://dragon.mcp.helioadditive.com/openai"],
  ["slicing", "https://slicing.mcp.helioadditive.com/openai"],
] as const)("%s public package matches the portable schema and documented OpenAI extensions", async (plugin, endpoint) => {
  const bundle = join(root, "plugins", plugin, "_generated/openai");
  const manifest = await Bun.file(join(bundle, "plugin.json")).json();
  expect(validateManifest(manifest)).toBe(true);
  const ext = manifest.extensions["com.openai"];
  expect(ext.interface.category).toBe("Productivity");
  expect(ext.interface.capabilities).toEqual(["Read", "Write"]);
  expect(ext.interface.developerName).toBe("Helio Additive");
  expect(ext.interface.shortDescription.length).toBeLessThanOrEqual(30);
  expect(ext.interface.longDescription.length).toBeLessThanOrEqual(4000);
  expect(new Set(ext.interface.defaultPrompt).size).toBe(ext.interface.defaultPrompt.length);
  for (const prompt of ext.interface.defaultPrompt) expect(prompt).toMatch(/^[^\r\n@]{1,128}$/);
  const config = await Bun.file(join(bundle, "mcp.json")).json();
  // The upstream MCP schema omits server extensions. Validate the documented
  // extension separately, then validate the complete remaining MCP document.
  const server = config.mcpServers[manifest.name];
  expect(server.url).toBe(endpoint);
  expect(server.extensions["com.openai"].auth).toEqual({
    type: "oauth",
    authorizationUrl: "https://auth.helioadditive.com/oauth/authorize",
    tokenUrl: "https://auth.helioadditive.com/oauth/token",
    client: { mode: "provided", clientId: "openai-plugin", tokenEndpointAuthMethod: "none" },
    baseScopes: [plugin],
  });
  delete server.extensions;
  expect(validateCoreMcp(config)).toBe(true);
});

const plugins = await loadPluginSpecs();

test.each(["slicing", "dragon", "scripting"])("%s publishes its source release notes in the OpenAI manifest", async (plugin) => {
  const source = join(root, "plugins", plugin);
  const notes = plugins.find(p => p.source === source)?.spec.openaiSubmission?.releaseNotes;
  expect(notes).toBeString();
  const manifest = await Bun.file(join(source, "_generated/openai/plugin.json")).json();
  expect(validateManifest(manifest)).toBe(true);
  expect(manifest.extensions["com.openai"].publication.release_notes).toBe(notes);
});

test.each(["openai", "codex", "anthropic", "kimi-global", "kimi-china"])(
  "Dragon reports available timing and finishes independently on %s", async (host) => {
    const directory = join(root, "plugins/dragon/_generated", host, "skills");
    const status = await Bun.file(join(directory, "check-dragon-run/SKILL.md")).text();
    expect(status).toContain("printTimeComparison.status");
    expect(status).toContain("deltaSeconds");
    expect(status).toContain("report that the comparison is unavailable and deliver the remaining results");
    for await (const path of new Bun.Glob("*/SKILL.md").scan(directory)) {
      const skill = await Bun.file(join(directory, path)).text();
      expect(skill).not.toMatch(/\bgcode-timing\b|\b(?:create|get)_gcode_timing\b|Slicing (?:tools|connection|connector)/i);
    }
  },
);

test.each(["openai", "codex", "anthropic", "kimi-global", "kimi-china"])(
  "Dragon explains optional warping predictions on %s", async (host) => {
    const path = join(root, "plugins/dragon/_generated", host, "skills/check-dragon-run/SKILL.md");
    const text = await Bun.file(path).text();
    for (const field of [
      "include_warping_summary", "displacementP99Mm", "hullShrinkageIndexP99",
      "displacementThresholdMm", "displacementAboveThresholdRatio",
      "residualStressIndexP95", "residualStressIndexP99", "zMm", "heightMm",
      "hullShrinkageMm", "hullShrinkageIndexMax", "displacementMaxMm", "zDisplacementMaxMm",
    ]) {
      expect(text).toContain(field);
    }
    expect(text).toContain("experimental predictions");
    expect(text).toContain("Keep zero values");
    expect(text).toContain("Preserve the sign");
    expect(text).toContain("Never download the preview to fill gaps");
    expect(text).not.toContain("no per-layer values");
  },
);
