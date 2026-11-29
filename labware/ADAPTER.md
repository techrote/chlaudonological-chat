# Target adapter contract / Desktop handover

STRINGWORK-001 implements the pull side of the LABWARE.md attach/deliver contract. The broker never invokes the target application, never accepts tool commands and never knows Claude-specific APIs. The separate adapter maps the HTTP claim to deliver(envelope) and reports a receipt.

## Selection and admission

The operator selects a single {sessionId, adapterId} using POST /adapter/attach. The adapter independently obtains a run-scoped token by the same scratchpad write proof as any client (POST /challenge, append exact line, POST /admit). A human may perform the proof on the adapter's behalf if the native extension cannot write files; the local token can be supplied to that adapter by the operator for the broker run. Do not put live tokens in the repository.

Use GET /session and compare both fields with the actual target before any claim. Repeating attach with the same pair is harmless; attempting to change either field is refused. Do not silently retarget. The broker does not discover other sessions. The simulated adapter uses adapterId simulated. Choose the actual adapter ID explicitly at startup once its implementation exists.

## Delivery loop

1. Check the actual host session and native state. Poll POST /adapter/take with the selected pair only when it is appropriate to offer a message to that session. Do not claim if a known busy/interruption/permission condition makes submission inappropriate; leave the item queued.
2. Null means there is no due envelope or one is already in flight. Wait between polls.
3. A non-null envelope contains id, text, sender, admissionId, client, sessionId, adapterId, createdAt, dueAt, state=dispatched, attemptId and dispatchedAt. Verify actual session again. The plain text must be delivered as such, with accurate declared-sender attribution; no impersonation of human input.
4. Use the host's supported native prompt submission path, honoring idle/Stop/permission behavior. An optional prepareDraft operation is adapter-side only and is not acceptance. If a draft needs human confirmation, report held.
5. POST /adapter/outcome with the same pair and messageId=envelope.id, attemptId=envelope.attemptId, state and short reason. Explicit states: submitted (positive host acceptance witness), held (known non-submission, e.g. permission or session change), uncertain (ambiguous acceptance or lost response). A simulated receipt must explicitly say simulation. Submitted is never model completion.
6. If receipt submission is ambiguous, do not repeat target delivery or blindly repeat the HTTP claim. Stop that polling loop and inspect. Broker expiry marks unacknowledged claims uncertain after 30 seconds. The broker rejects late receipts and does not requeue the message. A later claim is for a different queued ID.

The future adapter may need to revisit the fixed 30-second attempt deadline after native behavior is observed. Do not wait indefinitely for an idle queue after claiming; prefer checking readiness before claiming. The adapter must not issue further native submissions after the attempt deadline. If the native API has no positive acceptance observation, report uncertain rather than inventing one. This is not a lease or exactly-once protocol.

## Integration mission boundaries

Read LABWARE.md for the supported Mods API investigation and stop conditions. Investigate ordinary localhost HTTP access, installed API capabilities, actual session identity, idle submission, Stop/Esc, normal permissions and positive outcome observation only. No changes to native permissions, no forced interruption, no impersonation, no application patching. The existing scheduled-send/ plugin is separate and must not acquire a broker dependency.

If native HTTP or target submission is blocked, retain the browser queue and manual copy/paste. If the native extension cannot carry its own token, use a human-performed admission with an explicitly supplied token. If a supported native path cannot be demonstrated, do not call it qualified. An independent SDK session is not evidence of preserving an existing Desktop conversation.

## Handover acceptance

First demonstrate with harmless text in one owner-selected existing Desktop session: human and agent messages distinguished, no cross-session submission, busy behavior, Stop/refusal handled without blind retry, provenance correlated to the attempt. Record exact Desktop version and observed outcomes separately. Browser/HTTP simulated functionality is not proof of live Desktop delivery.
