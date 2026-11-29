# DESKTOP-001 — native integration characterization

Status: **DOCUMENTED / OWNER-NATIVE EVALUATION PENDING**. Baseline main commit `af8d7e1ec6441b26b0e1938d936530f4b48b897c` inspected 2026-11-29. This is a repository-side preparation pass, not a Windows Desktop execution receipt. No installed Desktop version, live installation, rendered control, native delivery, permission interaction or Stop result was witnessed. Installed declarations take precedence over web documentation. The standalone mod remains independent.

## Findings and scope

The current standalone mod has the documented mod manifest, module registration, AbovePrompt Button/Input, prompt.read, clock.now/every, session.id and prompt.submit shapes. Its existing Node test is a fake API, not a host. The source now distinguishes matching host reports from rewritten/unknown outcomes and yields the band to a native survey. No change to its one ephemeral slot, copied draft, timing, explicit human-draft asUser use, no-retry policy or independence.

The published Mods reference lists BesidePrompt from v2.1.331. The inspected upstream declaration limits that cell to Box/Text/Client (with limited Client drawing), no ordinary Button/Input and no keyboard focus. A native Send dropdown extension point is not listed. Therefore retain the interactive AbovePrompt row, not an ornamental BesidePrompt cell or custom client implementation. Verify against the installed version before deciding otherwise. A CLI test is not a Desktop test.

## Capability and blocker matrix

D = documented contract; C = conditional (host/build/policy/lifecycle); U = native Windows behavior unverified. All rows are U for this run; the first column is the documented assessment, not a claimed observation.

| Capability | Assessment | Interface / evidence to obtain | Functional fallback |
|---|---|---|---|
| Native Send dropdown | Not listed | Inspect installed render-site declarations | AbovePrompt |
| Interactive composer-adjacent controls | D/C | AbovePrompt Button/Input; actual click and input | Manual copy/paste |
| Session identity | D | session.id(), compare before and after clear/resume | Explicit human reselect |
| Lifecycle | D/C | session.start, session.end; reload and switch; start is not raised on clear/resume/branch | Clear pending state; reattach only by human |
| Local HTTP | D/C | http.fetch on host; fixed 127.0.0.1:18787 response; compare fixture console | User-triggered poll if periodic unavailable; manual copy if HTTP unavailable |
| Background polling | D/C | clock.every / after; observe idle and busy, finite three samples | Human-triggered action |
| Prompt submission | D/C | prompt.submit({text}), default wait for idle; native transcript marker | Explicit fill, then human Send |
| Composer population | D/C | prompt.read/fill; isFilled and refusal (dialog/no_composer/unanswered on upstream types) | Manual copy/paste; never overwrite existing work |
| Busy/idle | D/C | AbovePrompt props.isWorking and main turn.start/complete; ignore subagents | Native idle wait or human release |
| Acknowledgement | D/C | result.text or drop; independently compare transcript and turn events | Hold on mismatch/error, inspect; no retry |
| Provenance | D/C | Native mod origin, visible external sender prefix; observe fixed marker and transcript | Preserve explicit sender prefix in manual copy |
| Permission dialog | Human/C | Observe ordinary dialog using current settings; no permission hook changes | Human handles dialog or holds/revises text |
| Stop/interruption | D/C | Pending submit may be dropped; new work may be refused until genuine input | Hold, no auto-retry; explicit human release |
| Closed/reloaded session | D/C | Mod memory resets on reload; compare identity; close before due | Hold/reselect; never silently redirect |

## Native probe

The `probe/` mod has four explicit operator actions: identity, three fixed HTTP GET samples, fill the empty composer, and one fixed harmless external-marker prompt due after 15 seconds. No backend coupling, incoming prompt transport, tool execution, permission handlers, approval simulation, transcript scraping, credentials, persistent queue or retries. All observational hooks pass the events through. The local `fixture.mjs` serves one constant string only. It is not a broker and does not accept messages. Stop it when finished.

The probe logs only identity/version, fixed-marker origin, main turn IDs/reasons and probe outcomes. Run it only in a disposable local Windows Code session. Install it separately, only at local scope; remove it afterwards. See [EVALUATION.md](EVALUATION.md).

## Integration handover to STRINGWORK-001

The smallest likely adapter is a separate local mod which attaches one human-selected session using session.id(), calls the existing broker's documented localhost endpoints with the admitted run token, takes at most one envelope, verifies the same session ID before submission and reports the result. Use the broker's existing scratchpad admission contract, not the probe fixture. This mission neither implements nor changes that backend. No automatic retargeting.

For external text, use default prompt.submit({text}) with a visible declared sender and envelope ID prefix; never use asUser for external agents. Default wait-for-idle keeps the existing turn intact. Main turn events and render working-state are hints, not proof of availability; prefer explicit hold where uncertain. Treat matching result as host-reported acceptance, not model completion or independent proof; drop as held, exception/missing/mismatched result or lost outcome as uncertain. No blind retry, especially after Stop. Do not claim a later genuine input implies release of a held external envelope.

If background polling or native submit is blocked, allow a user-initiated fetch/prepare action where supported, with an empty composer check and append semantics (not a destructive replace). Distinguish prepared draft from delivered text. Normal human Send remains decisive. If HTTP or fill fails, present text and provenance in the existing local web queue for manual copy/paste. Never interpret an unanswered fill as proof that nothing landed. Respect the ordinary permission dialogs and native Stop throughout.

Official Channels are a separate research-preview MCP event path, potentially usable only if already supported/enabled for the actual target and observed to address that open Desktop session. Not a dependency or a reason to build an MCP wrapper. CLI/SDK-created or resumed sessions are different execution targets; do not treat them as proof of in-place Desktop injection. Desktop scheduled tasks similarly do not demonstrate delivery into this existing composer/session. Defer alternatives until the small native probe establishes a blocker. No application patching.

## Source basis

Public documentation consulted 2026-11-29:
- [Mods overview and platform coverage](https://code.claude.com/docs/en/plugins/mods/overview)
- [Mods reference and render sites](https://code.claude.com/docs/en/plugins/mods/reference)
- [Mods API, timer and Stop semantics](https://code.claude.com/docs/en/plugins/mods/api)
- [Draw in the interface](https://code.claude.com/docs/en/plugins/mods/interface)
- [Create a mod and obtain installed declarations](https://code.claude.com/docs/en/plugins/mods/create)
- [Desktop plugin installation](https://code.claude.com/docs/en/desktop)
- [Channels](https://code.claude.com/docs/en/channels)
- [Upstream declarations](https://github.com/anthropics/claude-code/blob/main/mods/types/claude-code.d.ts), inspected blob `56f89fc2d7c0f699725f8aa131125b0ddce9b4a5`: RenderComponent, AbovePrompt, BesidePrompt, PromptBox, PromptFilled, PromptSubmitArgs, PromptSubmitResult, SessionEndInput, TurnCompleteInput, timer and HTTP APIs.

No native compatibility or native blocker is established solely by these sources.
