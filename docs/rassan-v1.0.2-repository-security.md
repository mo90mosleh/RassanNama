# Repository candidate security review — Step 1

Scope: `integration/rassan-v1.0.2`; approved source `de3de0eafa2a68ff770123458b2bfa9dc3375594`. This review is local/synthetic. It does not certify hosted configuration, provider delivery or production deployment.

## Trust and access boundaries

- Organization data is loaded only after verified Auth identity and an active server-owned membership. Roles do not originate from email, browser claims or mutable user metadata. Existing administrator Auth IDs/passwords are not recreated or changed by migrations.
- Private authorization functions bind membership to a real, current Auth session. Inactive/revoked/cutoff sessions fail closed. Dedicated Viewer remains read-only. Employee scope combines actual assigned positions and governance relationships; supplemental visibility does not change personal ownership.
- Pages contains application assets and public configuration only, with no organizational snapshot or fallback JSON. Direct API authorization remains enforced independently of the UI. Legacy Render capabilities cannot grant access after protected cutover.
- UI authorization revalidation uses a small SECURITY INVOKER snapshot under existing RLS; it includes owned positions, accessible process/KPI IDs, organizational KPI links, personal governance associations and broader access flags. An invalid scope removes protected UI/chat; changed scope reloads authorized records. Focus/visibility and a 30-second interval revalidate open tabs; database denial is immediate. Already-seen information cannot be erased from a user's memory or independent captures.

## Persistent writes and inverse operations

- Namasaz row updates use organization/ID/previous-row conditions. Performance operations capture before/after state in the database transaction. An inverse checks the verified actor, role, organization and exact current state.
- KPI ownership edits retain existing link identifiers and untouched many-to-many associations. Invalid owners roll back the profile edit. A stale receipt cannot overwrite a later edit. Measurements, immutable check-ins and dependent records block destructive inverse operations.
- The private SECURITY DEFINER inverse helper has a fixed empty search path and checks Admin explicitly; the exposed wrappers are SECURITY INVOKER. PUBLIC/anon execute is revoked. Arbitrary table/function names are not accepted from clients.
- Organization units, reporting positions and process hierarchy triggers prevent self/ancestor cycles under per-organization/table transaction locks. Existing identifiers and records are not rewritten. Additive migrations have explicit rollback companions; rollback is for the new objects, not a destructive downgrade of customer business data.

## Provider and recovery boundaries

- Groq is retained. The Edge Function receives a whitelisted public product topic, never organizational records, user questions, personal conversation history, Auth passwords or private contextual prompts for transmission to Groq. Personalized answers use authorized application data and shared KPI/OKR calculations locally.
- Account switching remounts personalized context; role/person/scope changes clear prior history. Browser storage is not authoritative business persistence.
- SMTP credentials remain private and cannot be returned by the client-facing settings RPC. SMTP/recovery operational flags remain off. Recovery proof is identity-bound and cannot replace a different signed-in identity. Tests use controlled providers; actual Groq, SMTP delivery, AD and employee enrollment are later-stage activities.

## Verification and limitations

The rehearsal script runs independent synthetic Admin/Viewer/employee/inactive/revoked identities, migration/grant/RLS checks, relationship and history integrity, transactional failure/conflict/retry checks, and synthetic backup/isolated restore. The restore compares all table fingerprints and policy definitions and probes protected Viewer behavior. Unit/backend and browser gates are recorded in the migration checkpoint and Persian review report.

`supabase db advisors` cannot inspect the default local Supabase endpoint when no local Supabase stack exists. No hosted advisor or hosted database was contacted. The isolated PostgreSQL rehearsal and direct catalog/grant assertions provide the applicable local authorization evidence; provider-specific hosted advisors remain Step 2. Installing a complete Supabase/Docker stack merely for that command is unnecessary.

No actual customer export/backup, real employee details, production credentials or private customer screenshots are committed. Visual evidence is generated from a synthetic text/identity fixture. Regression tests also reuse the existing versioned repository topology as a shape fixture; they do not represent verification of current customer records. Secrets and public artifact checks must be rerun before the final candidate commit.
