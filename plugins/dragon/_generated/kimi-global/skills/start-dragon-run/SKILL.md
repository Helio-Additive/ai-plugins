---
name: start-dragon-run
description: Start a confirmed Helio Dragon Assess or Enhance plan exactly once.
---

Use this skill when the user has requested Assess/Enhance execution and a prepared plan is ready, with any planner-required confirmations supplied. The original execution request authorizes starting; do not ask for permission again merely because preparation has finished. A prepare-only request does not authorize execution.

1. Inspect `start_dragon_run` input schema and use the exact `identity` supplied to preparation and retained in its response; never substitute a backend operation ID or reconstruct an identity.
2. Before starting, repeat meaningful reference substitutions, warnings, and any account or quota information returned by the planner when that context is not already fresh in the conversation.
3. Keep the prepared warping choice and layer range. To change them, prepare again before starting. After a run exists for an identity, its plan cannot change; use a new identity for another run. Call start once. Set `confirm: true` only when the plan lists confirmations and the user has acknowledged all of them; without it, Dragon refuses to start such a plan. Never silently retry creation after an ambiguous response: use `get_dragon_run` with the known plan/run identity to recover its state.
4. Report the returned run identity and current state. A creation acknowledgement is not completion.
5. Poll only when asked, or when the user has requested monitoring; use `check-dragon-run` for that follow-up.

Do not create a separate simulation before optimization, modify source G-code, or automatically print an optimized artifact.
