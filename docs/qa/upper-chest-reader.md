# #42 upper-chest compatible reader (not writer activation)

Two additional area keys are recognized only for compatible reading:
`F:R:chest:upper`, `F:L:chest:upper` (front, no lane). The existing six chest areas,
sternum, geometry, other stable IDs, schema and stored values are unchanged.
The user-approved future depiction is a short, approximately 30° line below the
clavicle, away from the neck, shoulder and armpit. It is a subjective location
marker, not a pain-vector/clinical inference. This reader does not add an
interactive location or generate such marks; it displays existing stored labels
and points only.

If any upper record is present in the active payload, ignored revision draft,
frozen legacy snapshot or currently existing legacy payload, the reader
blocks every mutation (draft/save/delete/import) under the storage lock,
including previously queued changes. New upper imports and writes are rejected
even with no existing upper data. Ordinary previous-format writing remains
enabled on unguarded data.

The current normal backup preserves readable active upper records. If upper
data may be hidden, the explicit raw recovery backup preserves exact versioned
and legacy storage strings; this is **not an import format**. Never clear site
data or replace it from that file. Recovery requires separately reviewed manual
reconciliation. An existing tab that discovers incoming upper data retains
its own previous meaningful draft independently of the newer records. Only
the dedicated local recovery download acknowledges that unload protection;
generic/current or raw recovery downloads do not. The guard remains latched
until reload; no automatic unlock or migration.

Release order: #43 production → #41 production → align this Reader to current
main, re-run exact-head independent review and full CI → actual compatible
Reader production verified → update historical-reader CI pin → separate writer
candidate and separate activation. Do not release a writer ahead of this floor.
Rollback to a client older than the compatible reader must not be claimed to
read upper data. No real records used in tests.

Local integration on the #44 candidate preserves the existing inverse
projection and the prepared per-repaint resource budget. Existing upper
points are painted as read-only stored geometry, not an interactive area
or a duplicate selected-area mark; the normal area marks consume the shared
budget before paint. History retains all observation text and one expanded entry map pair at a time,
with a fresh bounded budget per entry. Existing stored upper marks remain
viewable in older entries without enabling edit or deletion.
This is a staged test candidate on #44's head, not its production merge;
realign to the actual released main and rerun required exact-head gates.

Review follow-up: clear/remove/undo preflight the reader guard before changing
in-memory state; a success notice is emitted only after persistence succeeds.
The raw recovery warning identifies hidden and previously deleted legacy
records, notes and workout text. Duplicated exact raw strings are scanned once
per transaction, without a cross-load cache. Large-record runtime remains a
separate performance-measurement question; no device latency claim.
