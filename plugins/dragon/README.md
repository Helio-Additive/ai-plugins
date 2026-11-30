# Helio Dragon

Check and improve the thermal behaviour of a 3D print from a conversation. The
plugin adds skills that guide your AI assistant through Helio Additive's Dragon
service:
preparing a plan for a sliced G-code file, starting a run once you confirm it,
following its progress and retrieving the results.

- **Assess** simulates how the print heats and cools and returns a thermal
  assessment of the G-code.
- **Enhance** returns optimized G-code for a supported printer and material.

You need a Helio Additive account. You sign in with it when the plugin's
connector is first used. Which options are available depends on your Helio
plan, and starting a run can use your account's allowance, so the assistant
shows the plan and waits for your confirmation before it starts one.

Dragon works on G-code that is already sliced. It does not slice models,
control a printer or certify a part.

The plugin works in Claude, ChatGPT, Codex and Kimi Code. This page is also its
listing page in Claude's plugin directory. To install it, see
[Install](https://github.com/Helio-Additive/ai-plugins#install).

## What you can ask

- "Show me the printers and materials Dragon supports."
- "Prepare a Dragon assessment of this G-code for my printer and PLA, and show
  me the plan before starting."
- "Which optimization priorities can I use with this material?"
- "Start the assessment I just confirmed."
- "Check my Dragon run and download the result."

## What this plugin sends and where

The plugin contains skills and one connector. It has no hooks and no bundled
programs, and it installs nothing.

- **Helio Dragon connector.** Tool calls carry what the request needs: the
  printer and material you choose, the G-code file's name and checksum, run
  options such as layer range and speed or flow limits, and plan or run IDs.
  You authorise it by signing in to your Helio account. Its address depends on
  the app:
  - Claude: `https://mcp.helioadditive.com/anthropic/dragon`
  - ChatGPT and Codex: `https://dragon.mcp.helioadditive.com/openai`
  - Kimi Code: `https://mcp.helioadditive.com/kimi/dragon`, or
    `https://mcp2.helioam.cn/kimi/dragon` in mainland China
- **Helio file storage.** When you ask Dragon to work on a G-code file, the
  file you name is uploaded over HTTPS to a short-lived link that the
  connector issues. The link points at Helio's own storage on Amazon S3. No
  account credentials are sent with the upload.
- **Downloads.** Results (G-code with thermal data, or optimized G-code) are
  downloaded over HTTPS from short-lived links that the connector returns,
  and saved to a new local file. Existing files are not overwritten, and your
  original G-code is left untouched.

- **Helio Slicing, only if you have it connected.** When an Enhance result
  comes back without a print-time comparison and the Helio Slicing connector
  is also connected, the assistant can use its G-code timing tool to compare
  the two files. That uploads
  your original G-code and the enhanced G-code to the same Helio storage,
  through the Slicing connector. Without Helio Slicing connected this step is
  skipped.

Uploads are a plain HTTPS PUT, made with whatever tool the assistant has available,
such as `curl`. Before an upload, a SHA-256 checksum of the G-code is computed
on your machine. Downloads use a short Python script that relies only on the
standard library; if a download fails, it removes only the partial file it
created.

The plugin sends nothing to any service outside Helio. Helio's handling of uploaded
files and account data is described in the
[privacy policy](https://www.helioadditive.com/en-us/policies/privacy).

## Source and licences

Dragon is often used after slicing with Helio's slicing service, whose engines
are open source. Source code, licences and acknowledgements are at
[Helio slicer-cli](https://github.com/Helio-Additive/slicer-cli/blob/main/docs/open-source.md).
This plugin is provided under the Helio AI Plugins License in `LICENSE`.

## Support

[helioadditive.com/contact](https://www.helioadditive.com/contact)
