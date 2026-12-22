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
  // A null field is never guessed: the skill says what to do for each one.
  expect(check).toContain("is null on a finished slice");
  expect(check).toContain("do not name or guess the app");
});

// What slicer-cli dev-29 added to the service: each skill names the codes, fields and options it must act on.
const dev29: Record<string, string[]> = {
  "check-slice": ["PROJECT_SETTINGS_NOT_READ", "plates_with_drawn_pictures", "plates_without_pictures", "noPlatePictures"],
  "create-slice": ["PROJECT_PLATES_NOT_KEPT", "OMIT_PLATE_OR_SELECT_ANOTHER_ENGINE", "totalPlates", "noPlatePictures"],
  "helio-slicing-tools": ["PROJECT_SETTINGS_NOT_READ", "PROJECT_PLATES_NOT_KEPT", "totalPlates", "noPlatePictures"],
};

test("the skills name the plate and picture codes and options", async () => {
  for (const [name, words] of Object.entries(dev29)) {
    const text = await skill(name);
    for (const word of words) expect(text).toContain(`\`${word}\``);
    // The probe's plate count is the Bambu engine's, not every engine's.
    expect(text).not.toContain("engine-independent");
  }
  expect(await skill("check-slice")).not.toContain("the slicer does not draw them");
});

// The skills also reach users of a service older than slicer-cli dev-29: what only
// dev-29 does is stated behind something the agent can see on that service.
test("the dev-29 behaviour is gated on what the service reports", async () => {
  const gate = "When the `create_slice` schema has `noPlatePictures`";
  expect((await skill("create-slice")).split(gate).length - 1).toBe(3);
  expect(await skill("helio-slicing-tools")).toContain(gate);
  expect(await skill("check-slice")).toContain("If the document has `plates_with_drawn_pictures`");
  expect(await skill("check-slice")).toContain("If the document does not have it, the service draws no plate pictures");
});

test("create-slice and the tool guide name the engine-choice fields", async () => {
  for (const name of ["create-slice", "helio-slicing-tools"]) {
    const text = await skill(name);
    for (const field of fields) expect(text).toContain(`\`${field}\``);
  }
});

// OrcaSlicer 2.5.4 values the Bambu engine refuses, and the same choice in that engine.
const orcaToBambu = [
  ["rectilinear", "zig-zag"],
  ["ensure_all", "enabled"],
  ["ensure_moderate", "partial"],
  ["none", "disabled"],
];

test("create-slice maps refused values to their equivalent before it lets the engine use defaults", async () => {
  const step = (await skill("create-slice")).match(/^11\. \*\*Values the engine does not have\.\*\*[\s\S]*?(?=^12\. )/m)?.[0] ?? "";
  for (const [orca, bambu] of orcaToBambu) expect(step).toContain(`\`${orca}\` is \`${bambu}\``);
  // The engine refuses the file's own value even when settings holds the equivalent, so both are sent.
  expect(step).toContain("in `settings` together with `allowSubstitution: true`");
  expect(step).toContain("Do not invent one");
  // A default is a different print from the one asked for, so the user agrees to it first.
  expect(step).toContain("When any named value has no equivalent, ask first");
  expect(step).toContain("slice only after the user agrees");
  expect(step).toContain("tell the user each setting that changed");
  expect(await skill("check-slice")).toContain("`create-helio-slice` step 11");
});

test("moving a project to another printer leaves the process to the engine", async () => {
  const create = await skill("create-slice");
  expect(create).toContain("leave the process out, unless the user asks for one");
  expect(create).toContain("Do not pass the printer's `defaultProcessId` here");
  // The option never switched anything, so the service does not offer it.
  for (const name of ["create-slice", "helio-slicing-tools"]) expect(await skill(name)).not.toContain("switchProcess");
});
