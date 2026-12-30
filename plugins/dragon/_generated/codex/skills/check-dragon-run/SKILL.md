---
name: check-dragon-run
description: Check the current status or completed standard results of an existing Helio Dragon run.
---

Use this skill when the user asks for Dragon progress, results, errors, warnings, or an existing run's status.

1. For routine polling, call `get_dragon_run` with only the exact `identity` used during preparation and start. The backend simulation/optimization ID is a separate value, not a substitute. If the workflow identity is unavailable, ask for it; do not guess from unrelated history.
2. Report the service's actual state, warnings, failure information, and ready artifacts. Do not invent an ETA or say a run completed unless the service says so. When `lastAliveAt` is returned, compare it between polls: if it moves, the run is still working even when `progress` stays the same. It does not show how much time is left. If it is absent, say nothing about it.
3. For Assess results, retain outcome, temperature direction, caveats, grouped suggested fixes, and any valid enhancement estimate. Do not reduce the result to a pass/fail boolean.
4. For Enhance results, give `originalThermalIndexStatistics` and `optimizedThermalIndexStatistics` and judge the change from the mean, the quartiles and where extremes occur. Dragon gives no verdict and no improvement label. If a value got worse, say so. The thermal index compares the temperature of the layer below, at the moment new material lands on it, with limits calibrated by test prints of that material. 0 is the target, where 45 degree overhangs print without overheating defects. +1 is the upper limit, where even a plain straight wall starts to show them. -0.5 is the lower limit, below which warping is likely, and -1 is stone cold. Values above 0 are a risk for overhangs first, not a failure by themselves.
5. When `printTimeComparison.status` is `READY`, report `originalSeconds`, `optimizedSeconds`, and their difference as estimated print times. `deltaSeconds` is optimized minus original: a positive value means longer, and a negative value means shorter. While the comparison is pending, deliver the other results first and say that the print time follows; poll again only if the user wants it. If it is unavailable, report that the comparison is unavailable and deliver the remaining results and ready artifacts. Never fabricate print-time savings.
6. If artifacts are ready and the user asks for them, follow `get-dragon-output`. If the run failed, explain server-provided details and do not create a replacement run without an explicit request.

Identify the print and preview files separately from `printFile` and `previewFile`. Each has a `source`, a `status` (`READY`, `MISSING`, or `UNCHANGED`) and, when a link applies, a `urlField` naming the result field that holds the link. Assess keeps the caller’s original G-code unchanged: its print file is the `ORIGINAL_UPLOAD` with status `UNCHANGED`. Enhance uses `optimizedGcodeUrl` for printing. Never send the preview to a printer. The file with heat comments is for viewing and analysis, also in Bambu Studio or OrcaSlicer with Helio; the file without them is for the printer. Output links appear only after the run is `FINISHED`.

Report `featureFlagsUsed.warpageAnalysisWasEnabled` when returned. If false, explain that warping analysis was off for this run. Routine status checks never include the warping summary. If the user asks for warping results after completion and the connected schema supports `include_warping_summary`, request it once with the same `identity` and `include_warping_summary` set to true. Skip this request if analysis was off or the summary is already available.

Use the experimental `warping` summary under `latest.simulation` for Assess or `latest.optimization` for Enhance. Report only the requested values Dragon supplies. Missing or null values are unknown. Keep other results available if the summary is unavailable.

* `shrinkageXPct`, `shrinkageYPct`, and `shrinkageZPct` are percentage changes in part dimensions. Positive means contraction and negative means expansion.
* `maxDisplacementMm` and `displacementP95Mm` give the maximum and 95th percentile displacement in millimetres. `maxHullShrinkageUm` gives maximum hull shrinkage in micrometres.
* `hullShrinkageIndexP95` is the 95th percentile of the Hull Shrinkage Index on a 0–1 scale. Higher values indicate greater likelihood of a hull line.

Explain that these are experimental predictions. A physical measurement is needed to confirm a defect. Never change a print on this evidence alone. Mention warnings about a degraded solve. Keep zero values, including a zero ratio. Older runs can have only file statistics. If `layers` is null or missing, say the affected height is unknown. Never download the preview to fill gaps.

* `displacementP99Mm` and `hullShrinkageIndexP99` describe the 99th percentile. P99 can highlight a small bulge that P95 misses, but even P99 can miss a local peak. Compare with the maximum when available.
* `displacementAboveThresholdRatio` is the fraction of evaluated deposited volume with displacement strictly above `displacementThresholdMm`. For example, 0.02 at 0.5 mm means 2% of that volume exceeds 0.5 mm. Do not count layers or assume a fixed threshold.
* `residualStressIndexP95` and `residualStressIndexP99` summarize the whole part on a unitless 0–1 scale. Keep them separate from displacement and the Hull Shrinkage Index. They cannot locate stress on a layer or give stress in MPa.

When asked where to inspect the print, use the returned `layers`. Keep each original `layer` ID, including rafts and gaps. Report `zMm`, the highest extrusion endpoint above the printer origin, and `heightMm`, the median extrusion thickness, both in millimetres. Never multiply the layer number by a nominal thickness.

* For a hull line, compare `hullShrinkageIndexMax` and `hullShrinkageIndexP99` (0–1) with `hullShrinkageMm`, the layer average in millimetres. The file maximum uses micrometres.
* For movement, compare `displacementMaxMm` and `displacementP99Mm`, which give 3D distances in millimetres. Preserve the sign of `zDisplacementMaxMm`, the maximum vertical displacement in millimetres. A negative value is valid.

Use `stop_dragon_run` only after an explicit user request to stop the identified active run.

For `STOP_REQUESTED` or `STOP_UNKNOWN`, poll with `get_dragon_run`; neither state confirms cancellation completed. Do not resend an ambiguous cancellation or create a replacement. Only after `STOP_REJECTED`, once the reported rejection is resolved and the user asks again, call `stop_dragon_run` again with the same `identity`. Finished, failed, or stopped runs need no cancellation.
