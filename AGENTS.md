# Working contract

Labware, not production infrastructure. Read LABWARE.md. The separate scheduled-send/ plugin has a fixed, minimal scope; do not grow it into the broker.

Prefer small runnable vertical slices, plain strings, documented target APIs, observed need and proportional smoke tests. Respect host permissions and Stop. Characterize functional blockers only and use supported alternatives or manual input. No cybersecurity investigation, hardening, threat modelling, access-control workstreams, speculative abstractions or expensive CI. Localhost and scratchpad write-proof are fixed initial requirements for the separate bridge, not a reason to invent a server for the standalone mod.

Preserve message provenance. No blind retries, false attribution, or claims of live Desktop qualification without owner evidence. Defer non-vital cleanup.
