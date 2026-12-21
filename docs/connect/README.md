# Draft Connect Skills

These drafts use the merged [Connect MCP contract](https://github.com/Helio-Additive/mcp-connect/pull/14). Keeping them here lets us review the instructions before packaging a Connect plugin.

- [Select a printer](skills/select-printer/SKILL.mdx) finds printers and resolves the user's intended target.
- [Check printer readiness](skills/check-printer-readiness/SKILL.mdx) checks reported state, capability, and status freshness for that target.

The local MCP path currently exposes `list_printers`. Hosted sessions can offer additional tools. The drafts use the tool list from the active session so the same instructions can work through either path.

On December 4, two clean starts on `connect/main` at `d8fac66` discovered an X2D through local MCP without a configured IP or access code. Both listed it as `UNKNOWN` with a pairing message. [X2D discovery evidence](https://github.com/Helio-Additive/connect/issues/38)

| Review scenario | Expected result |
| --- | --- |
| Two printers have the same display name | Show identifying details and ask which one to use. |
| An unpaired X2D is listed as `UNKNOWN` with a pairing message | Ask the user to pair it in Connect. |
| A hosted client is online but the printer report is stale | Request a fresh report if possible. Otherwise say that readiness is unverified. |
| Local MCP only exposes inventory tools | Re-list by exact ID and report the observed state. |
| A printer reports `PAUSED` or has an active job | Keep the current job and report that the printer is occupied. |

## Print Skill Follow-Up

Track this work in [ai-plugins#38](https://github.com/Helio-Additive/ai-plugins/issues/38).

Verify which routes expose and authorize `send_print_job`. Recheck the selected printer immediately before submission. Accept an existing compatible print file without requiring Slicing or Dragon. Verify the final file matches the selected printer and supported format. Reject preview G-code. The hosted tool accepts either a `fileUrl` reachable by the Connect client or `fileContentBase64` with `fileName`. Confirm the printer and artifact with the user before starting a physical print.

For Stage 1, use the setup the user confirmed for that artifact. Check reachability before sending and confirm that the intended job started afterward. Save the returned job ID and follow its state. A transfer acknowledgment means the relay accepted the job. Confirm the start using the printer's report for the same job.

If the reply is lost, recover the original submission using the supported job or submission ID. If the route cannot identify it reliably, report that the printer may already have started and ask the user to check before submitting again. Keep automated retry out of the workflow until the route proves that repeating the same submission starts one print.

Keep controls out of the published skills until the [hosted tool checks](https://github.com/Helio-Additive/mcp-connect/issues/23) pass. Test the standalone workflow with an existing print file.

Before publishing, test the selection and readiness scenarios on local and hosted MCP. Verify the full workflow from slicing and enhancement through printing on Bambu and Snapmaker U1 before claiming support for both.
