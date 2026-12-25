# #42 future upper chest writer, default inactive

This is a preflight only; not a release or activation. Product source has
`upperChestWriterBuildEnabled=false`. It requires the existing, successfully
loaded v2 pose writer as well. The test fixture rewrites just this literal
in a disposable browser context. There is no URL, preference or localStorage
activation mechanism. No new production writing, migration or deployment.

Two mirrored front-only upper chest region IDs are additional, no lane suffix.
Upper patch occupies y342–368 below the clavicle, distinct from the shoulder,
neck and sternum. Marks are short approximately 30° down-and-out arcs; no directional arrows
or clinical inference. The three old zones on each side remain individually
available below it; shared upper/lower boundary opens the existing chooser.
Older stored area keys, points and schema are never remapped. Selection in
a draft carrying an earlier pose is not available; start a new v2 draft instead.

Active writes require an observed v3/raw-legacy snapshot and the existing
exclusive lock. Upper draft/entry writes and imports must carry the v2 front
pose; old/unversioned upper data is recovery-only. Any older or inactive
reader continues to reject new upper writes. Distinct hidden upper records
(including an old revision-mismatched draft) cause fail-closed all four mutations
under the lock. Upper values in frozen or live legacy raw slots are anomalous
and recovery-only even if a visible duplicate exists: no supported earlier
writer could create that data. Exact canonical duplicates in active slots are
safe to supersede only with an intentional mutation of visible data. An import,
edit or clear of an already visible upper draft atomically updates its redundant
active draft slots rather than creating a new revision-hidden stale copy.
An explicit saved-entry deletion never authorizes discarding a distinct hidden draft slot,
even when the draft matches a saved entry and the selected entry is unrelated.
Deletion is paused; the original recovery file remains available. Normal
unambiguous deletions and deliberate visible draft edit/clear are unchanged.
Subsequent intentional visible draft edits, new saves or imports may supersede
a redundant hidden raw draft when its identical saved entry remains intact.
The deletion-pause warning explains this in both languages; download the raw
recovery file before editing, saving or importing. Unique hidden data remains
read-only and is not reconciled or discarded. PRIVACY.md reflects that limit.
Both pre- and post-mutation checks preserve unique hidden data and frozen/live
legacy strings. The explicit raw recovery file preserves exact strings separately
and is not importable. No automatic reconciliation of unique hidden data or
automatic unlock; keep original data, export and manually review.

Required before any activation: #43 production → #41 production → compatible
Reader production + verified SHA and fresh independent review → update the
historical reader pin to actual deployed SHA → rebase and test exact newer
head, including historical pre-reader/reader stale and rollback scenarios.
Historical reconstructed Reader SHA is not a production pin. The local historical
suite requires exact full source pins for compatible reader, pre-reader and
pre-v3 codec; it serves all pinned static runtime assets on an isolated loopback
origin. It verifies stale active observations, old-version mutations and split
legacy raw preservation, current UI import/edit/clear, hidden recovery, all
unaffected zone/outline/clip paths (byte-identical with writer off), and old
chest IDs after the fixture-only flag substitution. Update the reader pin to
the actual deployed SHA and add this suite to formal CI before writer activation.
The actual BFCache restoration and physical-device behavior remain unverified.
Rollback only
to actual compatible Reader or newer; older clients cannot safely interpret
upper data. No real records accessed, no claim of clinical validation.
