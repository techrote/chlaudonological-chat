# Owner Windows native evaluation — DESKTOP-001

**All results initially NOT RUN.** Record exact PR commit, Windows version, Desktop version (About), bundled Claude Code version (Code local session /status), CLI version separately if installed, Node version, date/time/timezone, session A/B pseudonyms, current permission mode as observed (do not change it). Save only harmless evidence; omit account identifiers and unrelated conversations. Mark each result PASS, FAIL, BLOCKED or NOT RUN; record actual observations and exact errors. Do not turn a CLI success or a mock into a Desktop PASS.

## Preparation

Clone/check out this PR in a fresh disposable directory. Use the native Windows **local** Code session, not Chat, Cowork, WSL, SSH or cloud. Do not change permission settings or enable additional controls to make a test pass. If the host blocks the plugin, record the block and stop the affected test.

In PowerShell at the checkout root:

```powershell
node --version
git rev-parse HEAD
node scheduled-send/tests/smoke.mjs
node --check desktop-integration/probe/hooks/register.mjs
node --check desktop-integration/fixture.mjs
```

If an ordinary CLI is installed, record `claude --version`, run `claude plugin validate ./scheduled-send` and `claude plugin validate ./desktop-integration/probe`, saving results as CLI static validation only. An interactive CLI `--plugin-dir` load generates `.claude-plugin/types/claude-code/index.d.ts` for that CLI build. Inspect the actual Desktop version's declarations if available through its documented mod tooling; if unavailable record that distinction. Do not inspect or patch app internals. The owner may need to interact with Desktop's plugin manager. Do not assume the CLI and bundled Desktop share versions or installation.

## A — standalone

In the checkout folder, add the local root marketplace (Desktop plugin UI if available; otherwise `claude plugin marketplace add "$PWD"` in PowerShell). Install `scheduled-send@chlaudonological-chat` in local scope for this disposable project only; from an installed CLI use `claude plugin install scheduled-send@chlaudonological-chat --scope local`. Do not duplicate an existing installed copy. Reload plugins or start a fresh local Desktop Code session; inspect Installed/loaded status. Never install the probe for A.

Use unique harmless prompt text such as "Reply only A01. Do not use tools." Schedule for the next minute or two, check the displayed UTC corresponds to local time, and manually clear the copied composer draft. Do not send the original draft manually. For busy tests start an ordinary harmless manual turn, choose a due time and verify it is still busy at the due instant; otherwise mark NOT RUN and repeat with a suitable task. No manufactured permissions or model-generated tool approvals.

| ID | Action | Expected / evidence | Result |
|---|---|---|---|
| A01 | Confirm installed, inspect composer, click schedule and type time | Rendered usable control near composer, exact surface, version, screenshot | NOT RUN |
| A02 | Queue one plain-text multiline draft; clear composer; type a distinct unsent draft | Only captured text sent once, never before due; new draft not consumed; log and transcript | NOT RUN |
| A03 | Schedule and cancel before due | No marker after due, slot gone | NOT RUN |
| A04 | Schedule while idle; start harmless manual turn lasting past due | No interruption; marker starts after host idle or explicit drop | NOT RUN |
| A05 | Stop while scheduled submission waits in host; observe without further input | Native drop or refusal; no retry and no unintended turn | NOT RUN |
| A06 | Stop a turn before scheduled due; do not resume until after due | Host refusal/drop or documented observed alternative; no autonomous resumption | NOT RUN |
| A07 | Arm then close or reload session before due; reopen | No stale local slot; no submission from discarded slot | NOT RUN |
| A08 | Arm then clear/resume/switch from A to B before due | No delivery into B or silently retargeted slot; record whether A continued separately | NOT RUN |
| A09 | Inspect origin, plugin's host-reported result, native transcript | Human-captured text, native plugin attribution if shown; host result not model completion | NOT RUN |

A session switch in the Desktop sidebar can leave A open. Distinguish selecting B in UI from replacing/closing A; A may validly deliver to itself while open. Run true replacement/closure separately. For A05 once submitted to host the plugin cannot withdraw; use native Stop. Record exact time and transcript, and mark BLOCKED if unavailable. If a permission dialog appears during ordinary usage, handle it yourself normally. Disable/uninstall A locally before B.

## B — capability probe

Start the fixed fixture in another PowerShell terminal:

```powershell
node desktop-integration/fixture.mjs
```

It binds 127.0.0.1:18787 only. If the port is in use, record the conflict; do not attach to an unknown process. Verify with a separate GET using `Invoke-WebRequest http://127.0.0.1:18787/probe` and distinguish that preflight request from the three mod requests. Use a disposable local session with the checkout folder as working directory.

Add the separate local marketplace at the absolute path `desktop-integration` (CLI from checkout root: `claude plugin marketplace add "$PWD\desktop-integration"`), install `desktop-probe@chlaudo-desktop-probe` at local scope, reload or open a new native Code session. Its buttons do nothing until clicked. Use one probe action at a time. For any failed result inspect the visible status/log; never retry an ambiguous submission automatically.

| ID | Action | Expected / evidence | Result |
|---|---|---|---|
| B01 | Click Identity; compare A vs new B or clear/resume | Session IDs and lifecycle events; record pseudonyms and version | NOT RUN |
| B02 | Click Poll localhost ×3 while idle | Three fixture requests and three matching responses; no model turn | NOT RUN |
| B03 | Repeat poll with native main turn active during samples | Observe timers, HTTP, render working and turn events; note suspended/blocked outcomes | NOT RUN |
| B04 | Click Fill empty composer when empty; inspect; manually clear afterwards | isFilled and marker visible; no turn; manual Send only if testing it explicitly | NOT RUN |
| B05 | Try Fill with nonempty draft | Probe refuses before fill, original draft intact | NOT RUN |
| B06 | Click Submit marker +15 s in idle session | Exactly one fixed prompt, plugin origin and matching host result; transcript and turn ID; no tools | NOT RUN |
| B07 | Arm Submit and immediately start harmless longer manual turn | Busy at due; native queued/start/drop and completion distinguished | NOT RUN |
| B08 | Arm Submit then Stop a running turn before due; leave stopped | Observe refusal/drop/no new turn; do not rearm until human input | NOT RUN |
| B09 | While native queued submit waits, press Stop yourself | Observe native queue removal and report; no retry | NOT RUN |
| B10 | Arm then close/reload/replace session | Probe state discarded; no transfer to replacement; observe lifecycle | NOT RUN |
| B11 | If current permission mode naturally asks, manually request a harmless read/echo in this disposable project | Witness normal permission dialog; do not change settings; observe whether mod UI/fill is available or withheld; decline or make a normal one-time decision yourself | NOT RUN |
| B12 | During a naturally occurring dialog, observe a previously armed probe (if practical) | Record actual prompt/timer/refusal and dialog; never simulate input or approval; if no dialog, mark BLOCKED | NOT RUN |
| B13 | After any refused submit or fill | Human can copy fixed marker, optionally Send once after inspecting transcript/composer; do not double-send | NOT RUN |

For B11/B12, if the normal settings do not prompt, record no dialog witnessed. Do not attempt to manufacture one by changing policy. Do not run a command to change the host; use only a benign read/echo. If a probe control is hidden while a dialog is open, that is useful evidence. Native Stop is not invoked programmatically.

## Evidence and handover

Record each actual observation (timestamp, ID, expected, actual, native version, result and evidence location). Use screenshots of the disposable session only and fixture console lines. Note whether callbacks ran, the returned result, what the user could see and what the transcript actually contained. Record missing type declarations explicitly. Correct only demonstrated incompatibilities with minimal diffs; keep A independent and B disposable. Update the capability matrix with observed facts, leave anything unwitnessed unverified, publish the PR evidence. No need to complete unrelated adapter or backend work.

Cleanup: cancel armed work before handoff where possible, use native Stop if necessary, uninstall/disable only the two test plugins from local scope, remove the temporary marketplace(s) only if added for the test, stop the fixture with Ctrl+C. Do not alter pre-existing plugin configurations or permission settings. If local Codex cannot manipulate Desktop directly, ask the owner only for the necessary clicks; no GUI automation or approval simulation.
