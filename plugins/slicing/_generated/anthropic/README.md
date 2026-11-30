# Helio Slicing

Slice 3D models for printing from a conversation. The plugin adds skills that
guide your AI assistant through Helio Additive's slicing service: finding printer,
filament and process profiles, checking settings, creating slicing jobs,
following their progress and retrieving the print-ready files. Slicing runs on
Helio's servers with the Bambu Studio, OrcaSlicer and Snapmaker Orca engines.

The plugin works in Claude, ChatGPT, Codex and Kimi Code. This page is also its
listing page in Claude's plugin directory. To install it, see
[Install](https://github.com/Helio-Additive/ai-plugins#install).

You need a Helio Additive account. You sign in with it when the plugin's
connector is first used.

## What you can ask

- "Find the Bambu Lab X1 Carbon with a 0.4 mm nozzle and show me compatible
  filament and process profiles."
- "Slice this STL for my printer with a 0.20 mm layer height and PLA."
- "Take this 3MF project and slice it for a different printer."
- "Check my most recent slice and download the G-code."
- "Compare the print time of these two G-code files."

## What this plugin sends and where

The plugin contains skills and one connector. It has no hooks and no bundled
programs, and it installs nothing.

- **Helio Slicing connector.** Tool calls carry what the request needs: file
  names and IDs, the printer, filament and process profiles you choose, slicer
  settings, and slice IDs. You authorise it by signing in to your Helio
  account. Its address depends on the app:
  - Claude: `https://mcp.helioadditive.com/anthropic/slicing`
  - ChatGPT and Codex: `https://slicing.mcp.helioadditive.com/openai`
  - Kimi Code: `https://mcp.helioadditive.com/kimi/slicing`, or
    `https://mcp2.helioam.cn/kimi/slicing` in mainland China
- **Helio file storage.** When you ask to slice or inspect a file, the model
  or G-code file you name is uploaded over HTTPS to a short-lived link that
  the connector issues. The link points at Helio's own storage on Amazon S3.
  No account credentials are sent with the upload.
- **Downloads.** Results (G-code, sliced 3MF files and small JSON reports)
  are downloaded over HTTPS from short-lived links that the connector
  returns, and saved to a new local file. Existing files are not overwritten.

To move files, the skills ask the assistant to run `curl` or a short Python script
that uses only the standard library. For a print-time comparison that script
also computes a SHA-256 checksum of the G-code on your machine, and removes
only the temporary folder it created.

The plugin sends nothing to any other service. Helio's handling of uploaded
files and account data is described in the
[privacy policy](https://www.helioadditive.com/en-us/policies/privacy).

## Source and licences

The slicing engines are open source. Source code, licences and
acknowledgements are at
[Helio slicer-cli](https://github.com/Helio-Additive/slicer-cli/blob/main/docs/open-source.md).
This plugin is provided under the Helio AI Plugins License in `LICENSE`.

## Support

[helioadditive.com/contact](https://www.helioadditive.com/contact)
