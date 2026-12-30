import { expect, test } from "bun:test";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const steps = (text: string) => [...text.matchAll(/^(\d+)\. /gm)].map((match) => match[1]);

// A step whose sub-list is indented too little, or that follows a paragraph
// without a blank line, loses its number when the MDX is rendered.
const skills = await readdir(join(import.meta.dir, "skills"));
for (const skill of skills) {
  test(`${skill} keeps its step numbers in the generated skill`, async () => {
    const source = await readFile(join(import.meta.dir, "skills", skill, "SKILL.mdx"), "utf8");
    const generated = await readFile(join(import.meta.dir, "_generated/anthropic/skills", skill, "SKILL.md"), "utf8");
    expect(steps(generated)).toEqual(steps(source));
  });
}
