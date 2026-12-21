---
name: helio-slicing-tools
description: Explain Helio Slicing MCP capabilities, find compatible printer and material profiles, or inspect and validate BambuStudio, OrcaSlicer, or Snapmaker Orca settings.
---

Use the `helioadditive-slicing` MCP server. Check the connected tool schemas for current fields and constraints.

On first use in a conversation, unless already shown, include a short attribution: Helio Slicing uses Helio slicer-cli with Bambu Studio, OrcaSlicer and Snapmaker Orca engines. Provide [source code, licences and acknowledgements](https://github.com/Helio-Additive/slicer-cli/blob/main/docs/open-source.md), and provide the link again on request. Use a service-reported release identifier when available; never assume the latest release processed a job. These notices concern the slicer software, not the licence of the plugin package.

Authentication is handled by the host when the plugin is installed; there is no separate setup step. Never request or store passwords, access tokens, or client secrets. If a tool reports an authorization failure, report the error and ask the user to reconnect the plugin; do not retry or substitute credentials.

## Tools

* `get_presigned_url`: Get a short-lived HTTPS upload link, a `key` and a `mimeType` for a file on the user's disk; takes `file_name`. The host sends the file to the link with HTTP PUT, then passes the `key` as `inputKey`. `create-helio-slice` has the full procedure.
* `list_uploaded_files`: Browse the user's retained uploads with names, file IDs and input types; filter by name or input type instead of asking for another upload.
* `get_uploaded_file`: Retrieve an uploaded file and its probe details by exact file ID.
* `list_slices`: Browse the user's slices; filter by name, `fileId`, or status (`IN_PROGRESS`, `SUCCEEDED`, `FAILED`). Use `get_slice` for detailed outcomes.
* `cancel_slice`: Cancel a slice that has not finished, by its `id`, only when the user asks. If a slice stays `RUNNING` far longer than expected, tell the user and offer to cancel it; do not cancel it on your own. Plates still queued or running end `FAILED`; finished plates keep their results; a finished slice is returned unchanged. Slicing again needs a new slice.
* `rename_uploaded_file` and `rename_slice`: Change a display name only when requested. Supply the exact ID and a name of 1..255 characters. These operations do not move stored files or create slicing work; renaming a file does not rename existing slices.
* `slicer_version`: Get the supported slicer runner version; accepts an empty object.
* `slicer_machines`: Find printer presets, nozzle sizes, and default process/filament IDs. Accepts an optional `filter`; `vendor` keeps one maker's printers, for example `"Snapmaker"` within the `SNAPMAKER` catalog, which also packages other vendors' printers.
* `slicer_filaments`: Find material presets compatible with a selected machine. Accepts an optional `filter`.
* `slicer_processes`: Find print process presets, such as layer-height profiles. Accepts an optional `filter`.
* `get_slicer_settings`: Get the decoded settings JSON Schema, using `type: "BAMBU"`, `"ORCA"`, or `"SNAPMAKER"`. Describes supported settings, not a job's current values. Snapmaker has its own schema. Pass `keys` (exact setting names) or `search` (text in a name or description) to get only those settings; the whole schema is 150 to 200 KB. `compact` controls descriptions: `true` leaves them out, `false` keeps them, and when omitted a filtered answer over about 20,000 characters leaves them out.
* `validate_slicer_settings`: Check settings against that schema. Takes `engine: "BAMBU"`, `"ORCA"`, or `"SNAPMAKER"`, `settings` as a JSON-encoded string, and an optional `machineId` from `slicer_machines` to check the layer height against that printer's nozzle; returns `{valid, issues:[{code, field, message, action}]}`. Use structured diagnostics to explain what failed and how to correct it in the user's language. Schema validation does not guarantee printer-dependent feasibility.
* `create_input_probe`: Optionally inspect a file before slicing. Supply `fileId`, or `inputType` and `inputKey` with an optional upload version. No engine or machine preset is needed. Repeated requests reuse the same probe.
* `get_input_probe`: Poll by probe `id`; successful results contain typed integer `plates`, reusable `fileId`, `infoKey`, and a short-lived `infoDownloadUrl`. Fetch that URL for native metadata JSON; it is not embedded in the response. Poll again for a fresh URL if it expires. A failed probe may also provide a native error document.
* `create_slice`: Requires `fileId` OR `inputType`/`inputKey` and optional version. Leave `input.slicingEngine` out so the target printer's usual engine is used: `BAMBU` for Bambu Lab printers, `SNAPMAKER` for Snapmaker printers, `ORCA` for other makers. The target printer is the one in `presetOverrides`, or else the 3MF project's own. When that engine lacks the printer or presets, another catalog is used and `warnings` says so (`ENGINE_FALLBACK`). Name another engine only when the user asks for it or when the user's own presets were made for it. Explicit printer overrides replace the file's original printer and must use a compatible catalog. Preserve an explicit user engine override, but resolve a returned compatibility issue rather than forcing a non-fitting engine. Automatically probes first if needed. Plate `0` or omission selects all plates; a positive value selects one one-based plate. Shape-only files need printer and filament presets before plate jobs can be created.
* `get_slice`: Retrieve a slice by `id`, including `fileId`, selected `slicingEngine`, `state` (`QUEUED`, `RUNNING`, `SUCCEEDED`, `FAILED`; `status` stays null until it finishes), structured configuration `issues`, `warnings` (one entry per kind, with its plates), every plate's `status`, native `returnCode` and `errorString`, and its artifacts. Artifacts carry a `downloadUrl` when at most six are selected, as for one plate; otherwise `downloadUrlsOmitted` says how to get the URLs. `artifactPlates` and `artifactKinds` select artifacts. A FAILED slice is terminal; ask for missing configuration or explain the engine refusal rather than polling forever.
* `get_slice_artifact`: Retrieve one artifact by its `id` from `get_slice`, with a fresh short-lived `downloadUrl` and its `sha256`.

## Choose profiles and settings

For detailed print configuration, use `configure-helio-slice-settings`.

* All profile filters support `engine` (`BAMBU`, `ORCA`, or `SNAPMAKER`), `search`, `vendor`, and `forSlicerVersion`. Omitting `engine` searches all three catalogs. Every result includes its engine and an engine-qualified ID; preserve that ID unchanged.
* Machine filters also support `nozzleDiameterMm`. Filament and process filters support `compatibleMachine`; pass the selected machine's returned ID and engine to avoid mixing catalogs.
* A catalog answer larger than about 20,000 characters comes a page at a time with `total` and `pageInfo`. Narrow the filter, or follow `pageInfo.hasNextPage` with `page` and `pageSize` (up to 100). Filament and process rows omit `compatibleMachines` unless `includeCompatibleMachines` is true; filter with `compatibleMachine` instead of reading those lists.
* Populate `create_slice.input.presetOverrides` with returned IDs: machine `id` → `machineId`, process `id` → `processId`, filament IDs → `filamentIds`.
* The user's own preset files (a folder, files or a URL) go in `create_slice.input.userPresets` after upload, and are chosen by name with `printerPresetName`, `processPresetName` and `filamentPresetNames`; see `create-helio-slice`.
* `slicer_machines` rows carry `nativeEngine` when the printer's maker makes an engine (`BAMBU` for Bambu Lab, `SNAPMAKER` for Snapmaker); `filter.nativeOnly: true` keeps only those printers in the engine you name.
* The slice engine and every selected profile must agree. Snapmaker U1 uses the `SNAPMAKER` catalog and `slicer_cli-snapmaker`, not ordinary Orca profiles. Never substitute a Bambu or ordinary Orca profile just because a path or name resembles a Snapmaker profile.
* Probe metadata names native binaries: `slicer_cli` maps to `BAMBU`, `slicer_cli-orcaslicer` to `ORCA`, and `slicer_cli-snapmaker` to `SNAPMAKER`. `recommended` is the preferred binary and `fits` lists fitting binaries for the file's original printer. A plain STL without printer information can have no recommendation; use the actual selected printer catalog rather than inventing hardware.
* To use machine defaults, take `defaultProcessId` and `defaultFilamentIds` from the machine result, preserving filament order. Defaults may be null or empty; look up missing profiles rather than inventing IDs.
* For custom settings, inspect `get_slicer_settings`, then call `validate_slicer_settings` with the same engine before submission. Pass `settings` as a JSON string, for example `"{\"layer_height\":0.2}"`.
* Generic settings cannot change printer hardware, nozzle diameter, bed geometry, machine G-code, paths, or host access. Use only advertised process/filament settings; do not offer a software nozzle-diameter change.

## Create and retrieve

List tools use one-based `page` and `pageSize` (defaults 1 and 20; bounded to 50 pages and 100 rows per page). Follow `pageInfo.hasNextPage`, and use filters to narrow large histories rather than requesting pages beyond the cap. Both support `filter.name` with `equalTo`, `notEqualTo`, `contains`, `startsWith` or `endsWith`, plus `sortBy` (`NAME` or `INSERTED_AT`) and `sortDirection` (`ASCENDING` or `DESCENDING`). Default order is newest first. Names are not unique: show matching IDs and ask the user to disambiguate instead of guessing.

Use `create-helio-slice` for explicitly requested job creation and `check-helio-slice` for status. Geometry-only `THREE_MF` inputs require explicit profiles. To start from a file on the user's disk, upload it as `create-helio-slice` describes (`get_presigned_url`, an HTTP PUT of the file to the returned link, then the returned key as `inputKey`), or use an existing file ID. Reuse the same file ID across plates, engines, presets, and settings; never request another upload just to slice another plate. Optional `input.name` labels a new slice or a newly registered file without changing its stored key.

For requested downloads, use `get-helio-slice-output` with a ready artifact's service-provided `downloadUrl`. Stream output to a local file; never open G-Code download URLs in a browser.
