import { expect, test } from "bun:test";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const skill = (name: string) => readFile(join(import.meta.dir, "skills", name, "SKILL.mdx"), "utf8");

// The get_slice fields and values the slicing service returns for the engine choice.
const fields = ["slicingEngine", "engineReason", "projectApp", "outputApp"];
const values = [
  "USER_REQUESTED",
  "PRINTER_DEFAULT",
  "PROBE_RECOMMENDED",
  "PRESET_CATALOG",
  "BAMBU_STUDIO",
  "ORCA_SLICER",
  "SNAPMAKER_ORCA",
  "OTHER",
  "ENGINE_NOT_PROJECT_MAKER",
];

test("check-slice tells the user the engine, why, and which apps made and open the files", async () => {
  const check = await skill("check-slice");
  for (const word of [...fields, ...values]) expect(check).toContain(`\`${word}\``);
  expect(check).toContain("do not refuse or ask for confirmation");
});

test("create-slice and the tool guide name the engine-choice fields", async () => {
  for (const name of ["create-slice", "helio-slicing-tools"]) {
    const text = await skill(name);
    for (const field of fields) expect(text).toContain(`\`${field}\``);
  }
});
