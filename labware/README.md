# CHLAUDO — STRINGWORK-001

Minimal functional Labware. A local broker, human queue manager and independently running simulated target. Node.js 22 or newer; no installation of npm dependencies. This is not the standalone scheduled-send mod.

**Simulation only:** nothing in this implementation sends to Claude Desktop. The selected adapter ID and simulator receipts are visible in the queue. No tool invocations, remote access or agent runtime.

## Windows quick start (PowerShell)

From the checkout:

~~~powershell
cd labware
node --version
npm test
$env:CHLAUDO_SCRATCHPAD = Join-Path $HOME '.chlaudo\scratchpad.md'
node server.mjs
~~~

The default scratchpad is the same path if the environment variable is absent. The broker creates missing files/directories and prints the absolute scratchpad and provenance paths. Choose a path outside the repository that both human and local agents can write. Keep it separate from provenance.jsonl, which defaults to the same directory. Open http://127.0.0.1:8787 in your browser.

1. Get a fresh write proof, copy the displayed line, append it on a new line in the printed scratchpad.md using your editor, save and verify. The challenge is valid for two minutes. Labels are declared, not verified identities.
2. Select session ID demo-session and adapter ID simulated. The selection is fixed until broker restart.
3. In another PowerShell terminal in labware, run:

~~~powershell
node simulator.mjs demo-session
~~~

4. Compose harmless text, sender human, leave due time blank for immediate eligibility or choose a future local time. The simulated process prints the message and reports a simulated submission; the queue manager displays its outcome.
5. Schedule a second message for later, edit it, then use Dispatch now or Cancel. Copy text from history for manual use if needed.
6. To demonstrate a held outcome, stop only the simulator (Ctrl+C) and restart it with node simulator.mjs demo-session held. The uncertain mode reports uncertainty; lost omits the outcome and the broker marks the attempt uncertain after 30 seconds. Never use these modes against a real host.
7. Stop the simulator and broker with Ctrl+C. The queue and admissions are lost; local JSONL metadata remains. Inspect provenance.jsonl outside the checkout. No cleanup of proof lines is required; old lines cannot satisfy fresh challenges.

No npm install, network dependency or browser extension is needed. The server binds explicitly to IPv4 loopback. The UI and simulator both use the same HTTP API described below.

## Copyable local-agent example (PowerShell)

Run in a separate terminal while the broker is running and the operator has selected the simulated target.

~~~powershell
$base = 'http://127.0.0.1:8787'
$c = Invoke-RestMethod -Method Post -Uri "$base/challenge"
Add-Content -LiteralPath $c.scratchpad -Encoding utf8 -Value ''
Add-Content -LiteralPath $c.scratchpad -Encoding utf8 -Value $c.line
$a = Invoke-RestMethod -Method Post -Uri "$base/admit" -ContentType 'application/json' -Body (@{
  challengeId = $c.challengeId; client = 'codex'
} | ConvertTo-Json)
$h = @{ Authorization = "Bearer $($a.token)" }
Invoke-RestMethod -Uri "$base/session" -Headers $h
$m = Invoke-RestMethod -Method Post -Uri "$base/messages" -Headers $h -ContentType 'application/json' -Body (@{
  sender = 'codex'; text = 'Harmless stringwork demonstration'; dueAt = $null
} | ConvertTo-Json)
Invoke-RestMethod -Uri "$base/messages" -Headers $h
~~~

To schedule instead, set dueAt to (Get-Date).ToUniversalTime().AddMinutes(2).ToString('o'). To edit a queued record, PATCH /messages/$($m.id) with JSON fields to change. To cancel, DELETE that URL. To dispatch now, PATCH with {"dueAt":null}. Submission does not wait for target acceptance; inspect state. The simulator's localAdmission and api functions are also usable as a minimal Node example, with the same endpoints.

## API

Base: http://127.0.0.1:8787. JSON request/response. Except for GET /, POST /challenge and POST /admit, supply Authorization: Bearer TOKEN. All times in API and log are UTC ISO 8601; dueAt must have a timezone when supplied. The UI translates local input into UTC.

| Method and path | Input | Result |
|---|---|---|
| POST /challenge | empty | challengeId, exact line, scratchpad path, expiresAt |
| POST /admit | challengeId, client | token, admissionId, declared client |
| GET /session | none | selected session or null |
| POST /adapter/attach | sessionId, adapterId | immutable selection; same pair idempotent |
| GET /messages | none | queue and history array; no dispatch |
| POST /messages | text, sender, optional dueAt | 201 queued envelope; null/omitted dueAt = now |
| PATCH /messages/:id | text, sender and/or dueAt | edited queued envelope; null dueAt = now |
| DELETE /messages/:id | none | cancelled envelope retained in history |
| POST /adapter/take | sessionId, adapterId | one eligible envelope or null |
| POST /adapter/outcome | sessionId, adapterId, messageId, attemptId, state, reason | recorded terminal receipt |

Errors are JSON {"error":"..."}: 400 invalid request, 401 missing admission, 403 unfulfilled/expired proof, 404 missing resource, 409 incompatible session/state/attempt, 500 local operation failure. No blind automatic retries. IDs are opaque. All admitted clients cooperate within the same local broker; no account or role system.

State progression: queued → dispatched → submitted / held / uncertain; queued → cancelled. Held, uncertain and cancelled are retained as read-only history. A fresh deliberate message is a separate ID, not a retry. Submitted means the adapter reports host acceptance (or simulated acceptance), never model completion. See [adapter contract](ADAPTER.md).

## Components

- admission.mjs — fixed shared scratchpad proof and run-scoped tokens.
- queue.mjs — plain envelopes, selected session, ordering, due times and outcomes.
- server.mjs — Node HTTP transport, startup and metadata JSONL.
- simulator.mjs — independently running pull adapter and small HTTP client helpers.
- index.html — single-page browser client.
- test/functional.test.mjs — lightweight Node native smoke tests.

The local JSONL records run ID, event, UTC time, message ID, declared sender, selected session, admission/actor IDs, due/creation times, attempt ID and outcome/reason as applicable. It omits message bodies and bearer tokens. Use concise outcome reasons without copying message text. No hidden claims of client identity.

## Known limitations

- In-memory queue, tokens and session selection are lost on process stop. Provenance is not a recovery journal and cannot reconstruct text.
- Scheduler is pull-driven. Without an attached, polling adapter, eligible messages remain queued. The simulator polls every 500 ms; browser refresh is every 1.5 seconds.
- One outstanding claim; a missing outcome becomes uncertain after 30 seconds, not automatically requeued. Late receipts are rejected. No exactly-once guarantee, no sophisticated reconciliation.
- Session cannot change without restart. All admitted local clients share the same queue and can edit/cancel queued messages. This is cooperative write-proof admission only.
- No live Claude Desktop adapter, no permission or interruption handling in the broker. Copy/paste is the supported fallback until integration is qualified.
- Browser proof is a manual file write; if clipboard is unavailable, select and copy the displayed text manually. No browser graphical automation or production-scale qualification.

## Qualification

Run npm test from labware (Node 22+). Five functional smoke tests exercise real localhost HTTP, scratchpad admission, browser HTML/script syntax, human/agent submission, selection, serialized claiming, edits, cancellation, scheduled delivery, simulated outcomes, provenance, lost receipts and no automatic retry. The tests use temporary scratchpads and logs. They exercise the browser's API but do not drive a real browser. The single Windows smoke job is a proportional execution witness, not a CI programme.

The owner still needs to perform the short browser walkthrough above on Windows. Live Desktop qualification is separate, governed by LABWARE.md and the integration handover.
