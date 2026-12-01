# Helio Dragon

Check and improve the thermal behaviour of a 3D print from a conversation. The
plugin adds skills that guide your AI assistant through Helio Additive's Dragon
service: preparing a plan for a sliced G-code file, starting a run when you ask
for one, following its progress and retrieving the results.

- **Assess** simulates how the print heats and cools and returns a thermal
  assessment of the G-code.
- **Enhance** returns optimized G-code for a supported printer and material.

You need a Helio Additive account. You sign in with it when the plugin's
connector is first used. Which options are available depends on your Helio
plan.

Dragon works on G-code that is already sliced. It does not slice models,
control a printer or certify a part.

This page is the plugin's listing in Claude's plugin directory. The same
skills are also built for ChatGPT, Codex and Kimi Code; for those apps, see
the [repository README](https://github.com/Helio-Additive/ai-plugins#readme).

## What you can ask

- "Show me the printers and materials Dragon supports."
- "Prepare a Dragon assessment of this G-code for my printer and PLA, and show
  me the plan. Do not start it."
- "Which optimization priorities can I use with this material?"
- "Run the assessment you just prepared."
- "Check my Dragon run and download the result."
- "Stop my Dragon run."

## When a run starts

Starting a run can use your Helio account's allowance. The assistant starts a
run only when you have asked for one.

- If you ask only to prepare a run or to see the plan, the assistant stops at
  the plan and starts nothing.
- If you ask for an assessment or an enhancement to be run, that request is
  the go-ahead. The assistant prepares the plan and then starts it, without
  asking a second time.
- Some plans need your confirmation: one that uses a reference printer or
  material in place of the one you named, or one sliced with combined infill
  layers. The assistant explains the reason, and the Dragon service refuses to
  start such a plan until you have confirmed it.

Your app may also ask you to approve a tool call before it is made, depending
on your settings.

## What this plugin sends and where

The plugin contains skills and one connector. It has no hooks and no
executable files, and it installs nothing. One skill includes a short Python
script, written out in full in the skill, that the assistant runs to download
a result.

### The connector and what its tools do

In Claude, the Helio Dragon connector is at
`https://mcp.helioadditive.com/anthropic/dragon`. You authorise it by signing
in to your Helio account. It offers seven tools.

| Tool | What it does |
| --- | --- |
| `dragon_catalog` | Reads the printers and materials Dragon supports. |
| `dragon_optimization_options` | Reads the optimization priorities for a material and which of them your account can use. |
| `get_presigned_url` | Creates a short-lived link for uploading one file to Helio's storage. |
| `prepare_dragon_run` | Registers the uploaded G-code in your Helio account and builds a plan. It never starts a run. |
| `start_dragon_run` | Starts the prepared assessment or enhancement. This can use your account's allowance. |
| `get_dragon_run` | Reads a run's status, settings, diagnostics and results, and links to its output files. |
| `stop_dragon_run` | Asks Dragon to cancel a run in progress. The run's status shows whether it stopped. The assistant uses it only when you ask to stop a run. |

None of these tools deletes a file, changes your account settings, makes a
payment or contacts a printer.

### What is sent

- **To the connector.** Tool calls carry what the request needs:
  - the printer and material you choose;
  - the G-code file's name, its SHA-256 checksum and the key of the uploaded
    copy;
  - whether you want Assess or Enhance;
  - facts about the slice that the plan needs, such as nozzle diameter, layer
    height, layer count, first-layer bed temperature, whether the printer has
    a heated chamber, and print-time or speed figures when they are known;
  - run options such as layer range, optimization priority and speed or flow
    limits;
  - your confirmation, when a plan needs one;
  - plan and run identifiers.
- **To Helio file storage.** When you ask Dragon to work on a G-code file, the
  whole file you name is uploaded over HTTPS to the short-lived link that the
  connector issues. The link points at Helio's own storage on Amazon S3. No
  account credentials are sent with the upload. The upload is a plain HTTPS
  PUT, made with whatever tool the assistant has available, such as `curl`.
- **Kept by Helio.** The uploaded G-code, the plan and the run are kept under
  your Helio account, so that a run can be followed and is not started twice.

### What comes back

- **From the connector.** Catalog entries, the plan with any substitutions,
  warnings and confirmations it needs, the optimization priorities your
  account can use, and a run's
  status, settings, diagnostics and results. Dragon reports a print-time
  comparison when its Enhance result includes one. If timing is unavailable,
  you still receive the other results and available files.
- **Downloads.** Results (G-code with thermal data, or optimized G-code) are
  downloaded over HTTPS from short-lived links that the connector returns.

### Files on your computer

Before an upload, a SHA-256 checksum of the G-code is computed on your
machine. A download is saved to a new local file. Existing files are not
overwritten, and your original G-code is left untouched. The download script
relies only on Python's standard library; if a download fails, it removes
only the partial file it created.

### Nothing else

The plugin uses no other connector. It sends nothing to any service other
than the Helio Dragon connector and Helio's file storage on Amazon S3.
Helio's handling of uploaded files and account data, including how long
uploaded G-code is kept, is described in the
[privacy policy](https://www.helioadditive.com/en-us/policies/privacy).

## Source and licences

Dragon is often used after slicing with Helio's slicing service, whose engines
are open source. This plugin does not slice and does not call that service;
when you ask about slicing, its skills point to the source code, licences and
acknowledgements at
[Helio slicer-cli](https://github.com/Helio-Additive/slicer-cli/blob/main/docs/open-source.md).
This plugin is provided under the Helio AI Plugins License in `LICENSE`.

## Support

[helioadditive.com/contact](https://www.helioadditive.com/contact)
