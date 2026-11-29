# Scheduled Send — standalone proof of concept (0.1.0)

One pending plain-text message in the current loaded Claude Code session. Normal Send is untouched; a small composer-adjacent AbovePrompt menu takes a time and copies the current draft. No broker, HTTP, filesystem bridge, queue manager, cross-session targeting, persistent queue, database, agent framework or cache management. This is the whole scope of this plugin, not the beginning of a larger plugin.

## Try on Windows Desktop

Use a disposable local Code session and harmless test text. Check the Desktop bundled Claude Code version with /status; target v2.1.331 or newer, installed declarations prevail. From PowerShell:

```powershell
git clone https://github.com/techrote/chlaudonological-chat.git
cd chlaudonological-chat
node scheduled-send/tests/smoke.mjs
claude plugin validate ./scheduled-send
claude plugin marketplace add "$PWD"
claude plugin install scheduled-send@chlaudonological-chat
```

Start a local Desktop Code session or reload plugins if needed. Alternatively test CLI alone with `claude --plugin-dir ./scheduled-send`. The marketplace can also be added by GitHub repository name. Do not install both copies.

1. Type ordinary text in the native composer. Do not press Send.
2. Click Schedule send… and enter HH:mm (next occurrence, today or tomorrow) or HH:mm DD/MM (future date in current year). Press Enter in the time field. Confirm the displayed UTC due time agrees with the desired local time; the mod runtime local timezone is used.
3. The draft is **copied, not cleared**; clear it yourself before typing another message. This avoids destructive non-atomic composer clearing. Only plain text is supported; attachments, @file expansion and slash-command semantics are not reproduced.
4. Cancel before due. At due, a single attempt goes through Claude's own prompt API, which normally waits for idle. After dispatch to the host, the plugin cannot withdraw its pending submission; use the normal Stop control if needed.
5. Inspect transcript and outcome. Drops or ambiguous results are held for dismissal, never retried. A matching host result is a reported submission, not independent transcript evidence or model completion. A different returned text is held for inspection, without retry. No additional model calls.

The slot is memory-only. Reloading, ending or changing sessions discards it; do not depend on durable unattended delivery. A submission already handed to the host is governed by that host. Provenance notices log human-draft origin, session, due time, character count and outcome, without copying message contents. asUser is used only for a manually captured human-authored draft; the host retains mod origin. Native permissions and interruption controls remain in force.

## Qualification

The smoke test uses a fake API: date parsing, timing, draft snapshot, overlap, cancellation, drop, ambiguity, session mismatch and lifecycle. It does not establish actual Desktop rendering, installed API compatibility, timezone mapping or host delivery. Owner checks: validate, observe inline control, deliver benign text, cancel, try a busy session and Stop, change sessions. Record actual version and result. The native Send dropdown is not a listed render site. BesidePrompt (v2.1.331+) is documented, but the inspected upstream declarations restrict it to Box, Text and Client trees without ordinary Button/Input controls. AbovePrompt remains the documented interactive alternative; it yields to surveys. No application patching. See [the separate Desktop investigation](../desktop-integration/README.md) for the native evaluation protocol; it is not a plugin dependency.

References: [Mods reference](https://code.claude.com/docs/en/plugins/mods/reference), [interface](https://code.claude.com/docs/en/plugins/mods/interface), [API/background submission and interruption](https://code.claude.com/docs/en/plugins/mods/api), [types](https://github.com/anthropics/claude-code/blob/main/mods/types/claude-code.d.ts).
