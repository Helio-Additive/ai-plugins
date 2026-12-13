---
name: create-helio-slice
description: Create a Helio Additive slicing job when a user explicitly asks to slice a 3D model for printing.
---

Use this skill for explicit requests to create a new 3D-print slicing job. The `create_slice` MCP tool creates work and may consume manufacturing resources.

Before the first slicing job in a conversation, unless already shown, include a brief note that Helio slicer-cli uses Bambu Studio, OrcaSlicer and Snapmaker Orca engines, with a [source code, licences and acknowledgements](https://github.com/Helio-Additive/slicer-cli/blob/main/docs/open-source.md) link. Provide it again on request. Do not invent the deployed release or repeat the dependency list on every response.

For custom print settings, use `configure-helio-slice-settings` to inspect the engine's schema, choose compatible presets, and validate overrides before submission.

1. Inspect the tool input schema before collecting or submitting values. Do not guess required fields, model locations, printer profiles, materials, or slicing settings.
2. If required inputs are missing, ask one concise question that lists only the missing inputs. Preserve any values the user already supplied.
3. Reuse a `fileId` returned by a prior probe or slice whenever available. If the user refers to a previous upload by name, use `list_uploaded_files` and `get_uploaded_file` to find it; ask the user to disambiguate duplicate names. Otherwise, for a file on the user's disk, follow "Upload a local file" below and supply the returned key as `inputKey` with its `inputType` and any upload version. Do not upload the same file again for another plate, engine, preset, or settings combination.
4. Probing explicitly is optional: `create_slice` automatically waits for the file's one engine-independent probe before slicing. To inspect metadata first, use `create_input_probe` and poll `get_input_probe`; use the typed integer `plates`, then fetch native metadata JSON from `infoDownloadUrl` to identify the source application and embedded profiles. `infoKey` identifies that S3 document; metadata is not embedded in the response. Poll again for a fresh URL if it expires. Probes take no slicing engine or machine preset.
5. Plate `0` or an omitted plate means **all plates**; a positive plate means that one-based plate only. Preserve the user's selection. Each selected plate runs independently against the same retained file.
6. **The user's printer hardware.** When the `create_slice` schema has `nozzles`, use it to state what the user's printer has: its AMS units and the nozzle they feed, the flow type and diameter of each nozzle, a nozzle rack, a filament switcher. State only what the user told you or the project file holds. For a printer with two nozzles, a nozzle rack, an AMS or a filament switcher, ask the user for a hardware fact the job depends on and you do not have; never guess hardware. A value left out comes from the project file or the printer preset. Leave the filament grouping (`filamentMapMode`, `filamentMap`, `filamentNozzleMap`) unset so the engine groups the filaments itself, unless the user asks for a specific assignment. If the schema has no `nozzles`, the service does not take these yet: do not send them or move them into `settings`.
7. **A project file's own settings.** A project (a 3MF with settings) loads the way Bambu Studio, OrcaSlicer and Snapmaker Orca load it: the settings the file lists as changed by its maker (`different_settings_to_system`) are kept, and every other value comes from the current preset. So:  
   * To change a setting, pass it in `settings`. Do not edit the project file for it.  
   * If you or another tool did edit settings inside a project file, list every edited key in the file's `different_settings_to_system`, or set `projectSettingsAsSaved` to `true` when the schema has it. Otherwise the edit is replaced by the preset's value.  
   * `projectSettingsAsSaved: true` slices every value exactly as the file holds it, old preset values included. Use it for a file you built or edited, or when the user asks for the file's saved values; do not set it for an ordinary user or MakerWorld project.
8. Call `create_slice` only after the user has explicitly requested creation and steps 6 and 7 are resolved; pass the resolved `nozzles` and `projectSettingsAsSaved` values in that request when the schema has them. `slicingEngine` is optional: omit it to use the probe's recommendation and `fits` for an embedded 3MF, or the selected printer's release catalog for a model file. Snapmaker's own printers, including U1, use `SNAPMAKER`; other shared printers prefer Bambu. For a 3MF without a recommendation, explicit compatible presets also allow catalog selection. Explicit printer overrides use the replacement printer's compatible catalog rather than the file's original printer. Presets must be available in the selected engine; resolve any returned compatibility issues rather than bypassing them. Preserve an engine the user explicitly selected. A geometry-only file, including a shape-only 3MF, needs printer/nozzle and filament profiles; do not invent physical hardware or material.
9. Report the resulting slice ID, reusable file ID, selected engine, and current state. A null terminal status may mean probing or waiting for plate jobs. Inspect structured `issues` and GraphQL error extensions: missing-profile issues mean ask only for the actual missing printer/nozzle or filament, then reuse `fileId` with `presetOverrides`. An already-probed incomplete project is rejected before slice creation; a fresh upload's parent can stop as FAILED after probing, before any plate jobs are created. Do not keep polling or silently retry a failed request. Report which plates were requested and each plate's `status`, native `returnCode`, and `errorString`; do not claim completion until the parent succeeds.
10. When a plate of a project file completes, read what the load replaced, as `check-helio-slice` describes (`settings_replaced_by_presets` in the plate's `RESULT_JSON` artifact). When the document has that field, tell the user what it names along with the completed job; when it does not, report the job as complete without it.
11. Offer to check the slice status or download its output files when complete. Follow the `get-helio-slice-output` skill when the user asks for the files.

If the service rejects the request, report its error in plain language and identify the user-correctable input when one is given. Do not silently retry a creation request.

## Upload a local file

A model or project file on the user's disk reaches the service in three moves: `get_presigned_url` returns an upload link, the host sends the file's bytes to that link with HTTP PUT, and `create_slice` (or `create_input_probe`) registers the upload. The bytes never pass through a tool call. Upload only the file the user named for this request.

1. Call `get_presigned_url` with `file_name` set to the file's name including its extension; the tool refuses a name without one. The result holds `url`, `key` and `mimeType` (inside a `getPresignedUrl` object when the result is wrapped). The key has the form `tmp/<opaque-id>.<extension>` and keeps the extension of the name you sent.
2. Send the file with HTTP PUT to `url`, streamed from disk, with the `Content-Type` header set to exactly the returned `mimeType`. The link is signed for that header: any other value, or no `Content-Type` at all, is refused with an HTTP 403 response. Keep the whole URL, including its query string, and add no authorization header; the example below shows the request. Require a successful exit status and HTTP response before continuing. The link is valid for one hour; if it has expired, call `get_presigned_url` again and upload to the new link. The response's `x-amz-version-id` header, when present, is the upload version (`inputVersionId`); sending it is optional.
3. Pass the returned `key` unchanged as `input.inputKey` and the file's format as `input.inputType`, using the values the tool schema lists (a `.3mf` file is `THREE_MF`). The key's extension has to agree with `inputType`, and registering a key whose upload did not succeed fails with an error about fetching the input.
4. The response returns a `fileId`. Use that `fileId`, not the upload key, for every later probe and slice of the same file.

For example, for step 2, with `upload_url`, `mime_type` and `input_path` set to the returned link, the returned `mimeType` and the local file:

```sh
curl --fail --silent --show-error --header "Content-Type: $mime_type" --upload-file "$input_path" -- "$upload_url"

```

If this host cannot send the file itself, because it has no shell or HTTP client or no outbound network access, the file can still be uploaded from the machine that holds it. Give the user the upload command to run there, explain that the file has not been uploaded yet, and continue with the returned `key` once the user confirms the command succeeded. Do not report that uploading is unsupported, paste file contents into a tool call, or open the link in a browser.

Treat the upload link as time-limited access. Do not expose it to anyone other than the user or persist it in a repository, document, or external service.
