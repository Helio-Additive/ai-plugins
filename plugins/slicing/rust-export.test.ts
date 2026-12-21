import { createProcessor } from "@mdx-js/mdx";
import { expect, test } from "bun:test";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

// Cargo embeds these documents verbatim without a JS renderer.
test("Slicing skills are standalone Markdown documents", async () => {
  const root = join(import.meta.dir, "skills");
  const parser = createProcessor();
  for (const dir of await readdir(root)) {
    const path = join(root, dir);
    expect(await readdir(path), path).toEqual(["SKILL.mdx"]);
    const source = await readFile(join(path, "SKILL.mdx"), "utf8");
    const body = source.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "");
    function checkNode(node: { type: string; children?: typeof node[] }) {
      expect(node.type, path).not.toMatch(/^mdx/);
      node.children?.forEach(checkNode);
    }
    checkNode(parser.parse(body));
  }
});
