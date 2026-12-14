---
name: check-dragon-run
description: Check the current status or completed standard results of an existing Helio Dragon run.
---

Use this skill when the user asks for Dragon progress, results, errors, warnings, or an existing run's status.

1. Call `get_dragon_run` with the exact `identity` used during preparation and start. The backend simulation/optimization ID is a separate value, not a substitute. If the workflow identity is unavailable, ask for it; do not guess from unrelated history.
2. Report the service's actual state, warnings, failure information, and ready artifacts. Do not invent an ETA or say a run completed unless the service says so.
3. For Assess results, retain outcome, temperature direction, caveats, grouped suggested fixes, and any valid enhancement estimate. Do not reduce the result to a pass/fail boolean.
4. For Enhance results, report quality and consistency improvements exactly as returned, including unknown values. Do not convert unknown quality to Medium or fabricate print-time savings. When `printTimeComparison.status` is `READY`, report `originalSeconds`, `optimizedSeconds`, and their difference as estimated print times. `deltaSeconds` is optimized minus original: a positive value means longer, and a negative value means shorter.
5. If Dragon has no ready print-time comparison, report that the comparison is unavailable and deliver the remaining results and ready artifacts. The Dragon run keeps its reported completion status.
6. If artifacts are ready and the user asks for them, follow `get-dragon-output`. If the run failed, explain server-provided details and do not create a replacement run without an explicit request.

Identify the print and preview files separately from `printFile` and `previewFile`. Assess keeps the caller’s original G-code unchanged. Enhance uses `optimizedGcodeUrl` for printing. Never send the preview to a printer.

Report `featureFlagsUsed.warpageAnalysisWasEnabled` when returned. If `warping` is present, report the two experimental indexes from `wholeFile` and the highest values with their one-based layer numbers from `layers`. Both use 0–1, with higher values indicating more risk. These values are maxima. Residual Stress Index describes overall warping risk for the part and cannot locate where it will lift. Hull Shrinkage Index shows where a hull line is likely. Never substitute displacement for stress or treat missing data as zero. If analysis was disabled or unavailable, say so and deliver the other results.

Use `stop_dragon_run` only after an explicit user request to stop the identified active run.

For `STOP_REQUESTED` or `STOP_UNKNOWN`, poll with `get_dragon_run`; neither state confirms cancellation completed. Do not resend an ambiguous cancellation or create a replacement. Only `STOP_REJECTED` allows a cancellation retry with `retry_rejected: true`, after resolving the reported rejection and an explicit retry request. Finished, failed, or stopped runs need no cancellation.
