# Chlaudonological Chat — modular Labware plan

## Charter

A local, transparent **stringwork connector**: move human- or agent-authored plain text into an existing, deliberately selected conversational ADE/IDE session and report what happened. Claude Code Desktop is the first interchangeable target adapter. Preserve existing conversation context and host permission/interruption behavior. No new agent runtime, model gateway, orchestration framework, general task manager or cybersecurity programme.

The standalone Scheduled Send proof of concept is limited to a single ephemeral slot and inline menu. It is independent, not a broker dependency or the basis of a larger plugin. Do not expand its scope.

## Initial bridge (separate implementation)

A small local Node.js process using built-in HTTP and file APIs; local browser queue GUI at http://127.0.0.1:8787. Explicitly bind to 127.0.0.1, never wildcard or LAN. One deliberately selected Claude session, no discovery of others or remote forwarding. No additional LLM calls. Plain strings only, not attachments, shell/tool invocations, transcript scraping or a command execution endpoint.

| Module | Responsibility |
|---|---|
| String envelope | ID, text, declared sender, creation and due times (UTC), selected session ID, state and outcome. |
| Transport | Local HTTP request/response, independent of target and timing. |
| Scratchpad admission | Minimal shared-file write proof, independent and replaceable. |
| Queue | In-memory ordered records, edit/cancel before dispatch; simple JSON only if persistence proves essential. |
| Scheduler | Immediate or not-before UTC time; no conditional triggers initially. |
| Target adapter | attach(session), deliver(envelope), optional prepareDraft(envelope); explicit outcome. |
| Claude adapter | Mod polls local broker; documented native API submission, attributed sender. |
| Queue GUI | Thin same-origin browser client of same HTTP API as agents. |
| Provenance | Local JSONL: message ID, declared sender, admission, session, times, attempt/outcome/reason; no unnecessary message copies. |

No abstraction framework. Simple functions and JSON. One process, one page, one adapter, one session. General-purpose reuse comes from boundaries, not speculative features.

### Rudimentary admission and API

Owner selects local scratchpad.md outside checkout. Broker issues a fresh random challenge; client appends a matching response line to that file and requests verification. On a matching, unexpired challenge issue a random local bearer token for this broker run. GUI displays the challenge for a human to write in their editor; agents with local file access do the same. Fixed configured file path, never a client-chosen path. All message/adapter operations require the token. This is a cooperative local write-proof handshake, not verified process identity or production authentication. Sender labels are declared provenance. No account system, roles, TLS, remote access, secret-management architecture, threat modelling, penetration testing or hardening campaign. Do not commit live scratchpads, tokens or logs.

First API: POST /challenge, POST /admit, GET /session, GET /messages, POST /messages, PATCH /messages/:id, DELETE /messages/:id, POST /adapter/attach, POST /adapter/take, POST /adapter/outcome. Human explicitly selects the single session; reject attaching a different one while attached. GETs never dispatch. Queue manager offers text, sender, due time, state, edit/cancel, dispatch now (reschedule to now), and read-only history. Other agents use the same plain HTTP API; no MCP wrapper required.

States: queued → dispatched → submitted | held | uncertain; cancel before dispatch. Claim a single envelope before calling adapter; lost outcome is uncertain, not retried. Distinguish host acceptance from model completion. No exactly-once or durable guarantee. Manual inspection at end-of-work cleanup is enough initially. Keep copy/paste fallback.

## Claude capability investigation and functional alternatives

Use public Mods API first: $.http.fetch for local polling, $.clock.every for timer, $.session.id for target check, $.prompt.submit({text}) for native submission (waits for idle; may drop). Preserve mod origin and prefix external messages with declared sender. Never represent independently generated messages as human-typed. The standalone inline mod uses asUser only for the human's captured draft. The bridge neither changes tool permissions nor invokes tools for external clients.

| Feature / blocker | Initial path | Supported alternative |
|---|---|---|
| Native Send menu not a listed extension point | AbovePrompt; BesidePrompt on compatible versions | Local web queue manager; no app patch. |
| Busy session | Native idle queue | Hold until observed idle; no forced interruption. |
| Stop/Esc drops queued prompts and may refuse background submission until user input | Record held/drop | Human resumes by genuine input, then explicitly releases held message or pastes it. No retry to override Stop. |
| Permission dialog/policy or unavailable composer | Observe native refusal and normal user prompts | Keep message visible; explicit human action to populate composer where allowed or copy/paste manually. |
| Desktop HTTP/background hook unavailable | One benign localhost request and native delivery test | User-initiated polling or manual copy; consider official Channels only where supported/enabled and honoring host behavior. |
| Session closes, reloads or switches | Check ID before dispatch | Hold until operator reattaches; never silently retarget. |
| Tool execution after delivery | Normal Claude permissions | Human handles the normal dialog or revises instruction; broker has no tool authority. |
| Uncertain delivery | Hold and log | Manual transcript inspection during cleanup. |

Investigate only functional API behavior: versions, rendering, ordinary localhost request, busy/idle, Stop, permission prompt, host outcome and supported alternatives. Never hook or rewrite permission decisions, modify settings to remove restrictions, simulate approval, impersonate user input, evade Stop, patch Electron, inspect credentials or investigate exploits. If a feature is blocked, preserve useful partial functionality; don't force an unsupported path. An SDK-owned session is a distinct target, not proof of preserving an existing Desktop conversation.

Sources: [Mods overview](https://code.claude.com/docs/en/plugins/mods/overview), [reference](https://code.claude.com/docs/en/plugins/mods/reference), [API and interruption semantics](https://code.claude.com/docs/en/plugins/mods/api), [interface](https://code.claude.com/docs/en/plugins/mods/interface), [upstream types](https://github.com/anthropics/claude-code/blob/main/mods/types/claude-code.d.ts). Installed declarations prevail. Actual Windows Desktop behavior remains unwitnessed.

## Delivery sequence

- L0 — standalone scheduled-send source and owner Desktop demonstration, independent of L1–L4.
- L1 — local HTTP, scratchpad proof, string queue, single selected session stub, provenance; demonstrate via curl/PowerShell.
- L2 — Claude adapter and bounded native behavior characterization with harmless text in one existing local Desktop session. Deliver smallest supported alternative for any blocker.
- L3 — local web queue manager using the same API; human and second local agent client send attributed text, schedule/edit/cancel and view outcomes.
- L4 — tidy observed problems, document start/stop and limitations, retain lightweight smoke tests. Defer persistence, reconciliation and other nonessential refinements unless they block delivery.

Acceptance: one local Windows session, human-scheduled plain text, external-agent string with distinct visible provenance, single-session routing, cancel, busy case, Stop/refusal, inspectable log. Harmless messages only in test sessions. Fake-adapter checks then owner Desktop smoke test; no expensive CI or formal production qualification.

## Explicit boundaries

**No security workstream at any time in this Labware programme.** Localhost and rudimentary scratchpad admission are the fixed initial requirements; existing host controls remain functional constraints. Do not pre-design a permanent defence surface or bolt on restrictions that would force future adapter exceptions. Any later deployment with changed trust boundaries is a separate owner decision, not implied here. No multi-session registry, remote access, MCP wrapper, webhooks, conditional orchestration, cache optimizer, agent swarm, browser automation or alternate ADE/IDE implementation until demonstrated need and owner direction. Keep the useful product small, modular and easy to replace.
