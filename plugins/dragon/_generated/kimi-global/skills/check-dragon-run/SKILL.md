---
name: check-dragon-run
description: Check the current status or completed standard results of an existing Helio Dragon run.
---

Use this skill when the user asks for Dragon progress, results, errors, warnings, or an existing run's status.

1. For routine polling, call `get_dragon_run` with only the exact `identity` used during preparation and start. The backend simulation/optimization ID is a separate value, not a substitute. If the workflow identity is unavailable, ask for it; do not guess from unrelated history.
2. Report the service's actual state, warnings, failure information, and ready artifacts. Do not invent an ETA or say a run completed unless the service says so.
3. For Assess results, retain outcome, temperature direction, caveats, grouped suggested fixes, and any valid enhancement estimate. Do not reduce the result to a pass/fail boolean.
4. For Enhance results, report quality and consistency improvements exactly as returned, including unknown values. Do not convert unknown quality to Medium or fabricate print-time savings. When `printTimeComparison.status` is `READY`, report `originalSeconds`, `optimizedSeconds`, and their difference as estimated print times. `deltaSeconds` is optimized minus original: a positive value means longer, and a negative value means shorter.
5. If Dragon has no ready print-time comparison, report that the comparison is unavailable and deliver the remaining results and ready artifacts. The Dragon run keeps its reported completion status.
6. If artifacts are ready and the user asks for them, follow `get-dragon-output`. If the run failed, explain server-provided details and do not create a replacement run without an explicit request.

Identify the print and preview files separately from `printFile` and `previewFile`. Assess keeps the caller’s original G-code unchanged. Enhance uses `optimizedGcodeUrl` for printing. Never send the preview to a printer.

Report `featureFlagsUsed.warpageAnalysisWasEnabled` when returned. If false, explain that warping analysis was off for this run. If the user asks for warping results after completion and the connected schema supports `include_warping_summary`, request it once with the same `identity` and `include_warping_summary` set to true. Skip this request if analysis was off or the summary is already available.

Use the experimental `warping` summary under `latest.simulation` for Assess or `latest.optimization` for Enhance. Report only the requested values Dragon supplies. Missing or null values are unknown. Keep other results available if the summary is unavailable.

* `shrinkageXPct`, `shrinkageYPct`, and `shrinkageZPct` are percentage changes in part dimensions. Positive means contraction and negative means expansion.
* `maxDisplacementMm` and `displacementP95Mm` give the maximum and 95th percentile displacement in millimetres. `maxHullShrinkageUm` gives maximum hull shrinkage in micrometres.
* `hullShrinkageIndexP95` is the 95th percentile of the Hull Shrinkage Index on a 0–1 scale. Higher values indicate greater likelihood of a hull line.

The file summary cannot locate affected layers or provide a Residual Stress Index. Never substitute displacement for stress, infer layer maxima, or download the preview to fill gaps.

Use `stop_dragon_run` only after an explicit user request to stop the identified active run.

For `STOP_REQUESTED` or `STOP_UNKNOWN`, poll with `get_dragon_run`; neither state confirms cancellation completed. Do not resend an ambiguous cancellation or create a replacement. Only `STOP_REJECTED` allows a cancellation retry with `retry_rejected: true`, after resolving the reported rejection and an explicit retry request. Finished, failed, or stopped runs need no cancellation.
