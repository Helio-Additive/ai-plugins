---
name: helio-dragon-tools
description: Explain the guided Helio Dragon workflow and its available planning, run, status, and output tools.
---

Use the Helio Dragon tools named below (`prepare_dragon_run`, `start_dragon_run`, `get_dragon_run` and the rest), and find them by tool name; the server that provides them can appear under any name or ID. Inspect connected tool schemas before using them; field names and required inputs are authoritative there.

When explaining the companion slicing or native G-code timing workflow, include [slicer source code, licences and acknowledgements](https://github.com/Helio-Additive/slicer-cli/blob/main/docs/open-source.md) once per conversation and again on request. Those operations use Helio slicer-cli with Bambu Studio, OrcaSlicer or Snapmaker Orca; do not describe Dragon's thermal service or the plugin package itself as those slicer engines or assign them the slicer's licence. Use only service-reported version information.

The standard lifecycle is `prepare_dragon_run`, `start_dragon_run`, `get_dragon_run`, and optionally `stop_dragon_run`. Use `dragon_catalog` for printer or material discovery and `dragon_optimization_options` to see the priorities available for a selected material.

* Prepare resolves source, catalog identities, registration, environment, layers, limits, warnings, and needed confirmations. It never starts Dragon.
* Start only begins a confirmed prepared plan. It can consume account resources, so never call it from a request merely to inspect or prepare.
* Get uses the original workflow identity alone for status checks. After completion, use the optional summary or file selector only when the user requests it and the connected schema supports it. Do not infer status or ETA.
* Stop only stops an explicitly identified active run after the user asks to stop it.

Assess leaves the original sliced print file unchanged. Enhance creates an optimized print file. Both operations can also return annotated previews. Never send a preview to a printer. Experimental warping analysis defaults on for both operations.

For `dragon_catalog`, set required `resource` to `printers` or `materials`. It defaults to `page: 1` and `page_size: 100` (maximum 100). Follow `printers.pageInfo.hasNextPage` or `materials.pageInfo.hasNextPage`, even when a filtered page is empty. For materials, `filament_name` filters each page by slicer preset name. The objects provide exact IDs, names, Bambu Studio alternative names, and current metadata. Use those returned identities; do not implement or invent a fuzzy matcher. Legacy catalog tools are off by default; their old expanded fields are not a discovery contract.

`SLICE`, `PARSED_GCODE`, and `USER` are descriptive caller-input labels, not verification. Use exact catalog IDs and registered G-code mappings returned or verified by the MCP; do not treat a source label, filename, or embedded profile as proof. Obtain slice facts from existing slicer/reader output or explicit user input, never by inventing values or building a parser.

For Assess, omit unavailable statistics and environment fields so backend defaults apply. For Enhance, prefer the actual sliced layer count and minimum sliced height. If neither the sliced nor the object layer count is known, Dragon uses the layer count it registered from the G-code; the default range is layers 2 through that count. Require both `speed_mm_s` and `flow_mm3_s` (each a min/max range) only when `SLICER_DEFAULT` limits are selected or forced (0.2 mm nozzle, layer height below 0.2 mm, or a reference match). Timing statistics are optional estimates, not preparation prerequisites. Report reference substitutions and planner warnings verbatim enough for the user to make an informed choice. Raw GraphQL, backend configuration, and Technician workflows are outside this plugin.

Helio enables restricted engineering exports for individual accounts, including selected enterprise users. An enterprise subscription alone does not establish access. For explicit requests for meshes, thermal histories, contacts, extrusion paths, or coordinates, follow `get-dragon-output`. Availability depends on the connected tools, the signed-in account's permissions, and the data produced for that run.
