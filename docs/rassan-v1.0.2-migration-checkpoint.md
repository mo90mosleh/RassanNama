# RassanNama v1.0.2 migration checkpoint

- Integration branch: `integration/rassan-v1.0.2`
- Approved NamaPlatform source: `de3de0eafa2a68ff770123458b2bfa9dc3375594`
- RassanNama starting point: `20d6a8310b97307daea49663ce428c04c59d2b77`
- Release candidate: `v1.0.2` through the existing centralized version mechanism.
- Repository Step 1: **READY FOR STAGING**. Hosted staging and production release have separate acceptance gates.

## Checklist

- [x] **0. Pin the baselines and create the integration branch.** Both exact commit objects resolved locally and through GitHub. The Rassan baseline matched remote `main` at initialization. The Pages workflow filters push deployments to `main` and supports manual dispatch. Avoid manually dispatching it during integration preparation.
- [x] **1a. Establish the build and hosted data baselines.** Verify typecheck, Pages build, unit and backend tests, live row counts, and existing administrator linkage. Record initial repository and storage findings.
- [x] **1b. Capture the browser baseline.** Record pass and failure counts against the pinned target with outbound browser requests blocked.
- [x] **1c. Complete the repository and hosted catalog inventory.** Map source and target paths, document browser persistence, and inspect the active RLS policies, grants, functions and triggers using the Rassan catalog.
- [x] **1d1. Verify the operator-assisted browser export procedure.** Added a local download that reads only three exact organization keys after origin confirmation. Preflight accepts bundles from multiple profiles and returns counts. Five synthetic exporter and preflight tests passed, including wrong-origin rejection, preservation of raw values and divergent historical revisions. The actual browser export remains with the authorized operator.
- [ ] **1d. Complete restricted customer-side verification.** Verify actual browser-local exports, document and Power BI provider access, and existing administrator sign-in compatibility in staging.
- [x] **2a. Rehearse the base backup and restore with synthetic data.** Verify record identities, relationships, and full row contents across a PostgreSQL dump and restore.
- [ ] **2b. Prepare customer data preservation and migration rehearsal.** Identify affected rows and stable keys, dependencies, document objects, and browser-local records. Prepare restricted backups and a restore rehearsal. Test additive migrations and repeatable imports in local PostgreSQL using synthetic Rassan-shaped fixtures. Compare identities, relationships, and content in addition to counts.
- [x] **2c. Prepare scoped relational OKR and Power BI storage.** Preserve legacy identifiers through relational keys. Validate access roles before connecting the application or importing data.
- [x] **2d. Prepare transaction and conflict checks for OKR writes.** Validate scoped reads, revision conflicts, and immutable check-in inserts against synthetic data.
- [x] **2e. Prepare private preflight for browser exports.** Report invalid rows and conflicts without logging private records, and keep authoritative Pages relations independent of legacy overlays.
- [x] **2f. Verify candidate backup and restore with all staged migrations.** Compare identities, complete row digests and policy definitions, then verify Viewer access on the restored fixture.
- [x] **3a. Establish trusted membership identities in PostgreSQL.** Keep the existing administrator identity, require active session-bound membership, remove email-based enrollment, and enforce unique usernames and person linkage.
- [x] **3b. Enforce relational chart, process and KPI scopes.** Replace legacy browser grants on the affected organizational tables. Validate organization-wide Admin and Viewer reads and employee position scope in local PostgreSQL.
- [x] **3c. Protect the Pages build and remove the static data fallback.** Require verified membership before fetching organizational data, clear protected UI on logout, and exclude legacy data assets from the build.
- [x] **3d. Prepare and validate username sign-in.** Resolve usernames on the server and delegate password verification to Supabase Auth while keeping the existing administrator email entry path during transition.
- [x] **3e. Implement administrator account access operations.** Stage the account directory, activation, deactivation and session cutoff under an authenticated administrator.
- [x] **3f1. Prepare protected Render cutover.** Preserve the origin and links while requiring the same verified Rassan identities as Pages.
- [x] **3f2. Add self-service password change and split-account session protection.** Keep Documents, password change and logout in the shared account menu across desktop and mobile.
- [x] **3f3a. Validate position scope administration and personal privilege delegation.**
- [x] **3f3b. Enroll verified identities while preserving the existing administrator.**
- [x] **3f3c1. Validate recovery identity and delivery reservations.** Added service-only reservations with organization scope and independent Auth user IDs. Self recovery requires the account username and its complete confirmed email, including any alias. The separate administrator-reset reservation accepts an exact active Viewer or employee ID after the service verifies its acting administrator, and cannot target the existing dedicated Admin. Both paths share a per-account delivery budget. Isolated PostgreSQL validated grants, alias mismatches, inactive and unconfirmed exclusions, independent limits and expiry, then verified the synthetic candidate restore. This milestone adds database controls only and does not enable recovery.
- [x] **3f3c2. Implement the gated Persian recovery and administrator reset flow.** The staging UI requests the exact username and confirmed email or one verified Admin-selected account ID. SMTP requires explicit recovery enablement, verified TLS delivery and an approved HTTPS callback. The signed short-lived challenge travels in the fragment, is removed from the address bar and binds the Auth response to one ID. Redemption checks current membership, changes only that account, returns no session and revokes previous access. TypeScript, Deno, the protected build, 112 unit tests and 27 protected-browser tests passed. Isolated GoTrue v2.177.0 verified separate alias identities, single-use recovery, old Viewer password and refresh-token rejection and continued original Admin sign-in. The isolated PostgreSQL RLS and synthetic restore checks passed. The normal build and service keep recovery disabled. Hosted identity, SMTP delivery, callback and provider verification remain open.
- [ ] **3f3c. Complete provider provisioning verification, administrator password reset, and recovery.** Preserve the existing administrator. Use case-insensitive usernames, distinct Supabase identities, and trusted user-ID-based roles. Test Admin, read-only Viewer, and person-linked employee access across multiple positions. Test anonymous denial, authenticated chart access, scoped processes and KPIs, My Objectives, recovery, revocation, private documents, and Power BI provider boundaries. Keep recovery and SMTP disabled until configured and verified.
- [x] **4a. Set the centralized release candidate version.** Use the same package manifest convention as the approved source and show it in the portal shell and sign-in screen.
- [x] **4b1. Connect Pages OKR and My Objectives to protected persistence.** Read the scoped portfolio, preserve full Viewer reporting, and save administrator edits through the revision-checked API.
- [x] **4b2. Connect protected Power BI and KPI monitoring reads.** Load only scoped records and suppress the Pages browser-local fallback.
- [x] **4b3. Persist KPI measurements, revisions and dashboard cards.** Keep legacy measurement IDs and author references. Enforce authorized writes and safe retries on Pages.
- [x] **4b4. Enable manual KPI profile editing for Admin.** Save protected fields by the existing KPI ID and reject stale edits.
- [x] **4b5. Adapt the portal viewport and verify a synthetic desktop/mobile dashboard.**
- [x] **4b6. Connect authoritative APQC, RACI and DOA to protected process profiles.**
- [x] **4b7a. Validate protected chart branches, portrait clearance, and assigned names.** Ported chart sizing and routing from the pinned approved source. The desktop chart keeps connector paths visible in both directions and shows assigned names under each position. The mobile chart shows assigned names in its drill-down. Type checking, the protected Pages/Worker build, 109 unit tests, and 21 protected-browser tests passed, including a Viewer chart with synthetic assignments. The full legacy browser gate remains open.
- [x] **4b7b. Verify protected personal Quick Links.** Saved shortcuts are scoped by the trusted organization and Auth user IDs. Processes, KPIs, full OKR objectives and Power BI report choices come from authorized data. Existing preference keys remain in the browser, with no automatic association based on a name or email. A Viewer test covered persisted authorized shortcuts, separation from another account and the legacy key, and suppression of stale restricted destinations. Type checking, the protected build, 109 unit tests and 22 protected-browser tests passed.
- [x] **4b7c. Adapt guided tours to protected routes and visible controls.** Updated dashboard, chart, KPI, OKR, governance, provider, settings and account guidance for Rassan. Admin-only steps are gated by role and mobile guidance uses the visible account trigger. Type checking, the protected build, 109 unit tests and 24 protected-browser tests passed. Reviewed synthetic screenshots of the desktop Admin SMTP step and mobile Viewer account step and verified focus restoration and the spotlight coordinates.
- [x] **4b7d. Validate protected process-map relationship edits.** Restored the existing Admin-only handler that the generic fields check had blocked. The protected browser mock verified an organization-bound add, reload, edit and delete by record ID and preserved the pre-existing relation throughout. Type checking and the protected build passed. Existing RLS and relationship validation stay in force.
- [x] **4b7e. Validate the Namasaz KPI creation transaction.** The scoped database operation creates the profile and its authorized organizational link together. PostgreSQL verified Viewer denial, rollback for an invalid linked owner, idempotent retry, rejection of a divergent replay and the full synthetic schema restore. This checkpoint records the database operation; the wizard integration is tracked separately.
- [x] **4b7f. Validate the protected Namasaz wizard.** Admin can preview and confirm process, chart, KPI and OKR changes through the authenticated APIs. The existing process and chart rows use scoped conditional updates, KPI creation uses the atomic ownership transaction, and OKR uses the revision-checked transaction. Viewer cannot open the wizard. The protected build, TypeScript, 112 unit tests and 31 protected-browser tests passed. Four Namasaz browser cases also passed after adjusting mobile preview spacing. Visually reviewed the synthetic mobile preview. Automated undo, conversational revision shortcuts and full parity remain open.
- [x] **4b7g. Gate dashboard search, recent visits and module suggestions.** Full OKR and Power BI shortcuts follow the active authorization, scoped My Objectives stays available, and Viewer search uses the live authorized OKR data. Recent visits use the verified organization and Auth user IDs and skip inaccessible destinations. The protected build and TypeScript passed on a fresh candidate archive. Both targeted Viewer and employee browser tests passed.
- [x] **4b7. Transfer and validate the remaining approved functionality.** Adapt the approved layouts, chart modes and geometry, processes and APQC, RACI/DOA, KPI/OKR and Jalali periods, Power BI, Quick Links, Namasaz, guided tours, settings, feedback improvements, and shared account menu to Rassan. Verify desktop and mobile, with Documents in the account menu. Preserve Rassan branding, integrations, and disabled feedback.
- [x] **5a. Prepare scoped Namayar and the Groq privacy boundary.** Keep employee answers within the protected portal and restrict the staged external provider to fixed public prompts after membership verification.
- [x] **5b1. Stage protected SMTP settings and test operations.** Store encrypted credentials and keep the profile disabled pending verified test delivery.
- [x] **5a2. Validate Namayar guidance for the protected Namasaz workflow.** The updated guide describes current preview and confirmation behavior. The portal returns a direct management link only for a verified Admin and handles the question locally. TypeScript and the build passed on a fresh archive of the integration branch with this change. Deno and all 113 unit tests passed.
- [ ] **5b2. Complete remaining Rassan service and provider validation.** Preserve Groq and stage updates to `namayar-groq-test`, including authenticated context and accurate product guidance. Test permission changes and prevent restricted data and personalized history from reaching external LLMs. Rehearse SMTP and secure account provisioning with synthetic accounts. Preserve the current administrator's credentials and require verification for identity changes.
- [x] **6a. Record repository evidence and the Persian review report.** The current repository candidate passed TypeScript, the protected build, 122 unit/backend cases, Render/Worker syntax and three Edge entry points. The existing PostgreSQL authorization and synthetic restore evidence remains applicable. The [Persian review report](rassan-v1.0.2-review-report.fa.md) records the current browser and visual results and the remaining staging and production gates.
- [x] **6b. Accept the comprehensive protected browser regression.** The stable build from `9e8207209f6d4eb83e52162c35ed5cbf80302320` ran 125 cases: 125 passed, 0 failed, and 0 skipped. See the latest Step 1 entry for candidate validation and visual evidence.
- [ ] **6. Validate release readiness.** Record TypeScript, production build, backend, PostgreSQL/RLS, Playwright, and visually reviewed desktop and mobile evidence. Label mock and hosted validation. Verify backup, restoration, data preservation, security review, and provisioning readiness. Prepare a Persian release report and staged deployment sequence.
- [ ] **7. Production deployment and validation.** Obtain release clearance after phase 6. Follow the approved deployment sequence and validate production before marking Rassan upgraded or tagging an official release.

## Resume

Repository Step 1 is complete. Wait for separate staging instructions. Once authorized to begin Step 2, run `presentation/scripts/windows/Prepare-RassanLocalWorkspace.ps1` without preparation arguments on the Rassan Windows 11 computer to inventory local tools. Confirm CPU, memory and free disk space before selecting the isolated staging setup. Keep 1d, 2b and provider verification open until their restricted evidence is available.

1. Fetch the integration branch, check for local changes before switching, then read this file at the remote tip. Inspect the branch log from the pinned Rassan baseline to the tip. A checked phase should have a validation entry and its own commit. Locate a phase commit by its message rather than putting its own SHA in this file.
2. Start from the first open phase and reuse recorded evidence that still applies. Review any partial work before rerunning tests. Do not repeat completed work or reapply migrations. Recheck evidence only if dependent inputs changed.
3. For each validated phase, update this file in the same commit as the work. Record commands, outcomes, fixture type, remaining gates, and the next action. Push the phase commit to this branch and verify it is reachable on GitHub. Keep incomplete work listed as such and record a blocker or an in-progress checkpoint when needed.
4. The target repository is public. Store only safe summaries here. Keep private evidence, customer records, browser exports, screenshots of real data, account contact details, backups, credentials, and provider settings out of Git. Use the original approved brief for restricted provisioning details.

## Validation log

### Phase 0 — pinned baselines

- GitHub fetches resolved both exact SHAs. Local Git resolved both commit objects. The remote `main` ref matched the approved target SHA.
- Next action: check out the integration branch, run the baseline target suite, and inventory persistence and access paths. Recheck hosted data using read-only operations and keep any sensitive findings in restricted storage.

### Phase 1a — build and read-only baseline

- Use Node 24 and run from `presentation/`. `npm ci --cache /workspace/work/npm-cache --no-audit --no-fund`, `npm run typecheck`, `npm run build:pages`, and `npm test` passed. The suite reported 96 passing unit and backend tests. The workspace cache avoids the default cache path, which is outside the writable workspace. The Pages build was local only and used the legacy snapshot mode.
- Read-only SQL on the Rassan Supabase project confirmed that the six expected counts match the brief. The existing portal membership joins to a confirmed Auth administrator with an existing password. Treat that identity as the compatibility anchor. Actual sign-in, and whether an email change is needed, remain unverified.
- The Pages build copies a JSON snapshot into static output. The current application also has browser-local KPI monitoring and OKR writes in `portal/KpiMonitoring.tsx` and `portal/okr/OkrWorkspace.tsx`, with readers in their corresponding storage modules. The absence of hosted KPI measurement rows does not establish that historical measurements are absent. Check the authorized browser profiles and origins for both storage keys before replacing these paths. Export only into restricted storage. Rehearse conflict-safe import keyed by organization, stable record ID, and reporting period in an isolated database.
- Repository paths to review include `presentation/portal/api.ts`, `presentation/portal/pages-auth.sql`, `presentation/imports/schema.sql`, `presentation/render/server.mjs`, and `presentation/worker/index.js`. The hosted catalog confirms legacy reads and an Auth user trigger still need review. Documents use external references, so database backup alone cannot verify access or restoration of the underlying files. Inspect document and report permissions through their providers in a restricted session.
- Source-only UI modules cover account lifecycle, position access, personal My Objectives, manual KPI entry, SMTP, Namasaz, and layout and account-menu improvements. The target has Rassan-specific process map, KPI organizational scope, Pages and private Render paths, Power BI references, and Groq integration. Compare these areas before porting. The older parity branch diverged before the approved target baseline and was not used as a base.
- Carry forward the TypeScript, build, unit test, and hosted count results unless their inputs change.

### Phase 2a — synthetic PostgreSQL backup and restore

- `bash -n presentation/scripts/rehearse-rassan-restore.sh` and `bash presentation/scripts/rehearse-rassan-restore.sh` passed using Docker and PostgreSQL 17. The script loads the repository's base schema and policies, adds a minimal Auth identity and membership fixture, and creates synthetic relational records. It restores a custom-format dump in a separate local database and compares table counts and cryptographic digests of complete rows, including identities and foreign keys.
- This exercise validated the base restore workflow only. Phase 2b still requires the current hosted schema in an isolated rehearsal, customer-specific migrations, authorized browser exports and an import rehearsal, protected backup creation and access verification, and the separate document/provider restoration plan.

### Phase 4a — centralized release candidate

- The target now uses `presentation/package.json` as its version source, as in the approved NamaPlatform baseline. The lockfile matches. The sign-in view and expanded sidebar read the same version, `1.0.2`.
- TypeScript, a separate local Pages production build, and all 96 unit and backend tests passed. The generated JavaScript contains the release candidate version. A local Chromium smoke check confirmed the sign-in label at widths of 1366 px and 390 px.

### Phase 1b — browser baseline recorded

- At the pinned Rassan target, use `npm run build:pages` and run `PAGES_BASE_PATH=/OrgDocsManagementSystem-demo/ CHROMIUM_PATH=<local-wrapper> npm run test:e2e -- --workers=2 --timeout=12000` from `presentation/`. The wrapper launches Chromium with `--proxy-server=http://127.0.0.1:9` so loopback preview and Playwright network mocks work while external requests fail closed.
- The run completed with **51 passed, 45 failed, and 1 skipped**. The baseline measures the legacy build and uses the checked-in legacy snapshot in some mocks. Hosted provider validation and visual review remain open. Do not publish legacy Playwright traces or any data from the snapshot.
- All baseline cases passed for Pages auth, OKR workspace, chart card clicks, person contacts, compact mobile controls, shared header height, Rassan's process map, and the architecture tree. The private import spec was skipped in the Pages run.
- Failing cases by spec stem: `architecture` (2), `assistance-layout` (2), `chart-deep-links` (2), `chart-header-actions` (1), `chart-menu` (2), `chart-navigation` (4), `chart-tour` (5), `chart-unified-shell` (2), `feedback` (1), `kpi-levels` (1), `mobile` (3), `namayar` (9), `organization-filters` (1), `pages-snapshot` (1), `portal` (2), `process-feedback` (1), `process-workspace` (4), and `visual-consistency` (2). These failures predate the integration code changes in this run. Some legacy tests assert public access and must be revised to exercise the approved authenticated behavior.
- **Original phase 1c resume checkpoint (completed).** Read the approved brief and map the remaining feature differences from the pinned source to the target entry points. Inspect the actual hosted schema and authorization controls read-only, and verify app and provider boundaries in staging. Browser-local evidence needs access to the authorized browser profiles and the existing deployed origin. Keep exports, content digests of customer data and provider evidence in restricted storage. Preserve the existing administrator and rehearse rollback before any production authorization change.

### Phase 1c — access and persistence inventory

- [Inventory and private browser export procedure](rassan-v1.0.2-inventory.md). Checked the storage prefixes against their implementations. The published procedure is read-only and limits export to the relevant KPI, OKR and process-relationship keys.
- Catalog-only queries inspected 25 public relations, 65 public policies and 79 browser-role grants. RLS was enabled on the reviewed relations. Verified the current Auth enrollment trigger and the continued presence of legacy policies and browser grants. The source-to-target mapping uses the pinned trees and preserves Rassan paths and integrations.
- Continue phase 1d when an authorized operator can check the actual browser profiles, existing administrator sign-in and external providers. Customer-side checks remain required for review readiness. Development can continue with synthetic records and read-only evidence.

### Phase 2b — backup and rollback procedure prepared

- [Protected backup and restore runbook](rassan-v1.0.2-backup-restore.md) records the recovery manifest, isolated restore, separate provider and browser artifacts, comparison and rollback steps. It reuses the validated synthetic rehearsal from phase 2a.
- Phase 2b remains open pending a customer-authorized restricted backup, supported target restoration and preservation evidence, reconciliation using the authorized browser exports, and the rollback rehearsal against the actual candidate.

### Phase 3a — identity and membership migration

- `presentation/supabase/migrations/20261209065354_rassan_membership_identity.sql` extends the existing membership table without changing existing Auth users, passwords, memberships or organization IDs. It deactivates email-based administrator enrollment, adds case-insensitive username uniqueness and scoped person linkage, and protects username-to-Auth lookup with service-only execution.
- `bash presentation/scripts/rehearse-rassan-authorization.sh` passed in isolated PostgreSQL 17 on synthetic legacy and new identities. Assertions cover existing administrator compatibility at the SQL layer, distinct Viewer membership, no role acquisition through email or user metadata, case-insensitive uniqueness, required employee person linkage, and denial for anonymous, expired, mismatched, inactive or unconfirmed identities. Checked referenced Auth columns against hosted catalog metadata only.
- Stage the migration alongside the future account endpoints and explicit provisioning. Old administrator login compatibility, frontend session handling, account lifecycle and full database row scope remain open. The host was not changed.

### Phase 3b — chart, process and KPI data policies

- `presentation/supabase/migrations/20261209065601_rassan_organizational_scope.sql` replaces legacy browser grants and policies on the affected relational data. Active memberships get chart reads. Admin and Viewer have organization-wide visibility, and only Admin can mutate the scoped data. Employees combine assigned positions, explicit process permissions, authoritative RACI/DOA position links, and direct position KPI links. Process relation reads require access to both endpoints. The organization deployment capability is excluded from browser grants.
- `bash presentation/scripts/rehearse-rassan-authorization.sh` passed against isolated PostgreSQL 17 with synthetic records. Verified revocation of legacy table and column privileges, Viewer reads and write denial, Admin updates, two-position employee access, relationship endpoint filtering, and independent broader KPI permission. The named OKR and Power BI permission types are stored but their data enforcement remains open.
- The hosted inventory did not establish position-to-process coverage through authoritative RACI/DOA rows. Populate explicit position links through reviewed Rassan data where necessary before enabling employee access. Do not infer permission from free-text titles. Coordinate the policy change with protected Pages and the private Render identity transition so legacy access does not break unexpectedly.

### Phase 3c — protected Pages candidate

- Pages now waits for a verified Supabase session and live membership before fetching organizational records. A lost session or membership clears protected content. The build clears generated output before writing protected Pages and excludes the legacy snapshot and Groq test page. The prior static customer fixture and historical deployments were not rewritten.
- TypeScript, Pages build and 96 unit and backend tests passed. Five focused Playwright cases passed using synthetic Auth and API responses with external Chromium requests blocked. Covered existing email Admin sign-in and logout, revoked membership before data fetch, Viewer chart access and settings denial, the disabled recovery route, and absent snapshot/test assets.
- This stage preserves existing email sign-in as an interim compatibility path. Username login integration, account operations, private Render transition, persistence migration, OKR and Power BI enforcement, provider validation, and visual review remain open. No hosted deployment occurred.

### Phase 3d — username sign-in candidate

- Added `rassan-sign-in`, a staged Edge Function that uses private username resolution and a PostgreSQL attempt budget, delegates credential verification to Supabase Auth, verifies the returned Auth user ID, and returns session tokens only to the caller. Configure `RASSAN_PORTAL_ORIGINS` with reviewed staging/prod portal origins when deploying later. Existing email sign-in remains available for administrator compatibility.
- Isolated PostgreSQL rate-limit and permission assertions, TypeScript, Pages build, 98 unit and backend tests, and five network-isolated Playwright tests passed. Staged Edge invocation was mocked. The real provider, approved usernames, administrator provisioning and protected recovery remain open.

### Phase 2c — relational OKR and report storage

- The additive migration `presentation/supabase/migrations/20261209070212_rassan_okr_report_scope.sql` prepares protected cycles, objectives, results, check-ins, pillars and report descriptors. It accepts stable legacy IDs and keeps parent, period, department and result relationships constrained.
- Local PostgreSQL assertions passed for full Admin and Viewer visibility, Viewer write denial, current departmental employee scope, explicit current organization objectives, full OKR and Power BI grants, and anonymous denial. Power BI metadata accepts authenticated embed routes; legacy publish-to-web links require verified protected replacements before import. Provider-side report access remains a separate verification.
- Browser imports, transactional edits, portal integration and actual provider access still require validation. The additive tables contain no customer rows.

### Phase 2d — transactional OKR persistence

- `presentation/supabase/migrations/20261209070423_rassan_transactional_okr.sql` adds a scoped portfolio read and a revision-checked admin transaction. It accepts additive and updated records, rejects objective ancestry cycles and stale revisions, and keeps check-ins immutable through the browser API. Direct browser writes to the OKR tables are revoked.
- The isolated PostgreSQL suite verified that stable IDs and historical check-in values survive a batch write, an outdated edit fails, duplicate historical check-ins are rejected, a failed foreign key rolls back all earlier writes, and an invalid session cannot read or write a portfolio.
- The browser must connect to these APIs and stop relying on local OKR copies before this phase is available to users. Only synthetic records were written.

### Phase 4b1 — protected OKR and My Objectives in Pages

- Protected Pages now loads scoped relational OKR data. Administrators save incremental changes through the revision-checked transaction and do not write the legacy browser key. Employees see their current departments in My Objectives. Only users with full workspace permission can open the OKR workspace; read-only Viewer can use its monitoring view.
- TypeScript, Pages build, 98 unit/backend tests, and seven focused Playwright tests passed. Added synthetic browser coverage for an Admin write and reload with no browser-local OKR write, and for an employee dashboard limited to authorized current departmental objectives. The database tests from phase 2d supply transaction and concurrency-conflict evidence.
- Existing legacy values remain in browser profiles for a reviewed import. Browser export, stable-ID reconciliation, end-to-end provider staging, the private Render cutover, and the older broad Playwright suite remain open.

### Phase 3e — account access operations

- Staged a restricted account directory and administrator-only activation, deactivation and application session cutoff. The current administrator cannot deactivate their own account. Reactivation requires fresh authentication; older sessions cannot regain Rassan access. The portal Settings panel requires confirmation before access changes.
- TypeScript, current Pages build, 98 unit/backend tests, local PostgreSQL lifecycle assertions, and eight focused Playwright tests passed. PostgreSQL covered Viewer operation denial, existing administrator protection, reactivation without restoring stale sessions, and an explicit session cutoff. Confirmed the referenced Auth session timestamp through a read-only hosted catalog query.
- [Staged provisioning procedure](rassan-v1.0.2-account-provisioning.md). Actual account creation, password changes and reset, provider-side revocation, staging administrator verification and production provisioning remain open.

### Phase 4b2 — protected Power BI and KPI monitoring reads

- Pages uses authorized relational reports and KPI measurements. Viewers receive the scoped report list and cannot modify it. Employees without an explicit report grant cannot fetch descriptors or enter a direct report route. Protected Pages does not read or write the legacy KPI monitoring key. Measurements already in the database can drive charts. Report administration uses protected writes and authenticated Power BI embed URLs.
- TypeScript, Pages build, 98 unit/backend tests, and nine focused Playwright tests passed. The report test used synthetic metadata, checked that a legacy locally stored link did not reappear, and verified no report request for an employee without access.
- Legacy KPI values, report links and chart cards remain untouched in authorized browser profiles. Preserve them using the [export procedure](rassan-v1.0.2-inventory.md). The candidate needs stable-ID reconciliation, secure measurement administration, persisted dashboard-card configuration, and provider-side access verification.

### Phase 4b3 — durable KPI registration and dashboard cards

- `presentation/supabase/migrations/20261209071305_rassan_kpi_persistence.sql` keeps the existing KPI measurement table and legacy author references, adds a scoped revision ledger and protected dashboard-card configuration, and supports idempotent measurement registration by an active administrator. Histories remain distinct by measurement identity and reporting period.
- Local PostgreSQL verified that revising an old measurement retains its ID, original value, and author reference, exact request replay creates no extra revision, mismatched replay is denied, and Viewer can read history without mutating it.
- TypeScript, protected Pages build, 98 unit/backend tests and ten focused Playwright tests passed. KPI registration and reload used a synthetic API with no write to the old browser key. Manual KPI definition editing, real profile reconciliation, provider checks and broad regression remain open.

### Phase 2e — private browser export preflight

- `node --test presentation/tests/rassan-browser-export-preflight.test.mjs` passed three synthetic tests. The read-only preflight accepts only Rassan business-data keys, counts exact copies and divergent records by stable identity, and excludes private content from its output. TypeScript passed after bypassing the legacy process relationship overlay in protected Pages.
- [Export and preflight instructions](rassan-v1.0.2-inventory.md). Migration operators still need authorized browser profiles and a private destination. No browser exports were collected or committed.

### Phase 4b4 — manual KPI profile editing

- Added an Admin form for the existing relational KPI profile. Updates are scoped to the organization and current revision and preserve the record ID, links and measurement history.
- TypeScript, protected Pages build, 101 unit/backend tests and 11 focused Playwright tests passed. The browser check verified that an Admin edits a KPI by its original ID and reloads the saved profile. The currently approved position and department links were left intact. A dedicated relationship editor remains outside this phase.

### Phase 5a — scoped Namayar and Groq privacy boundary

- Updated the staged `namayar-groq-test` function while preserving Groq and the shared usage ledger. Membership is checked per request. The outbound provider payload is built from a fixed allowlist of educational prompts. Raw questions, identity, organization records, route context and conversation history are excluded.
- Personal replies use the trusted person link, assigned positions and departments, authoritative responsibilities, KPI readings and targets, and authorized current objectives. Dedicated Admin and Viewer roles receive no invented position. Account or scope changes invalidate portal conversation context. Updated product help to match the protected OKR and KPI paths.
- TypeScript, protected build, 107 unit/backend and 12 focused Playwright tests passed. A mocked Edge/Groq test inspected actual outbound payloads, and an employee browser test verified local identity answers without a model request. Real Groq, external provider deployment and SMTP remain open. Future staging must configure the approved portal origins and private Rassan organization setting.

### Phase 3f1 — protected Render entry point

- The built Render application serves the same verified-session portal as Pages. Existing direct routes resolve on the same origin. Legacy shared keys and the data gateway are not accepted on this entry point. The GitHub Actions publication step is scoped to `main`, including manual runs.
- The local Render suite verified protected boot configuration, anonymous API denial, refusal of legacy artifacts, safe asset handling and same-origin route redirects. All 106 unit/backend tests passed. A local Chromium smoke check reached the sign-in form through the old chart URL without requesting organization data.
- The current public Render document contains only generic build and cutover guidance. Verify the real origin, authentication redirects and provider access in a restricted staging session. No hosted configuration or deployment was changed.

### Phase 3f2 — self-service password change and shared account menu

- The same account actions appear on desktop and mobile. Documents are available through the account menu. Signed-in users change their own password by verifying the current one through Supabase Auth. The staged Auth trigger cuts off Rassan sessions for the changed identity while leaving other accounts unaffected.
- TypeScript, protected build, 106 unit/backend tests, local PostgreSQL password session assertions, and 14 focused Playwright tests passed. Browser mocks covered Viewer self-service password change and sign-out and the mobile account menu. Admin reset, recovery, real provider validation and secure provisioning are pending.

### Phase 5b1 — protected SMTP configuration

- Staged an Admin-only Settings subsection, encrypted secret storage, pinned relay endpoints, implicit TLS and STARTTLS, and an explicitly permitted unauthenticated plaintext relay mode. Changes disable the profile until a test to an approved recipient is accepted. No SMTP settings, test recipients or secrets were added to Git.
- Deno checked the three staged Edge Functions. The PostgreSQL suite verified raw credential-table isolation and activation constraints. TypeScript, protected Pages build, 108 unit/backend tests, and 15 focused Playwright tests passed. SMTP connection and delivery tests used a fake transport and synthetic settings.
- Actual Rassan SMTP settings, provider reachability, and delivery receipt remain pending in a restricted staging environment. Recovery remains disabled.

### Phase 2f — candidate database backup and restore

- `bash presentation/scripts/rehearse-rassan-authorization.sh --restore` passed in a disposable PostgreSQL 17 container. After all staged migrations and authorization assertions, a synthetic Rassan-shaped fixture was dumped and restored into a second database. Table counts, complete row digests and policy definitions matched. Restored Viewer could read the historical KPI revisions and OKR check-in and could not update KPIs.
- Actual Supabase backup/PITR, external document/Power BI restore and live browser export reconciliation remain separate evidence gates.

### Phase 4b5 — adaptive workspace

- Adapted the approved viewport, dialog, and responsive workspace rules to the Rassan shell. TypeScript, build, 108 unit/backend tests and a focused Playwright viewport check passed. Visually reviewed synthetic dashboard captures at 1440 px and 390 px. The mobile launcher cleared the navigation and carousel artwork loaded after correcting JPEG handling in the local preview.
- The full browser regression at the preceding SMTP candidate completed with 19 passed, 86 failed and 1 skipped. Many legacy cases expected anonymous pages or used the old login fixture. The complete suite remains a release gate. Migrate those fixtures to the protected entry point before treating browser results as comprehensive.

### Phase 3f3a — position scope and personal delegation

- Admin can manage the five supplemental position permissions and explicit process visibility from Settings. The write is transactional and checks the previous scope before changing grants. Dedicated Viewer cannot be promoted. Personal promotion retains the person reference and requires a fresh session.
- Local PostgreSQL verified Viewer denial, stale-write rejection, atomic updates, effective employee permissions, and personal identity preservation. The candidate backup/restore rehearsal also passed with these changes. TypeScript, Pages build, 108 unit/backend tests and 17 protected Playwright cases passed.

### Phase 4b6 — relational process governance

- Protected Pages reads existing RACI and DOA rows through database policies and exposes row-scoped administrator edits. Legacy textual role labels are retained; no sample records are inserted. The additive APQC table supplies approved classifications without overwriting process identities or profiles.
- TypeScript, Pages build and 108 unit/backend tests passed. PostgreSQL verified protected Viewer reads and mutation denial and Admin classification of processes, followed by the synthetic restore rehearsal. The focused affected Playwright cases verified Viewer read access and an Admin RACI insertion without replacing the existing record.
- The authorized Rassan APQC mapping and any documented governance imports still require customer-side reconciliation.

### Phase 3f3b — verified identity enrollment

- The existing dedicated administrator can claim the Admin username while signed in to their original Auth identity. Admin can enroll verified Viewer and employee Auth user IDs as inactive memberships. Employees must reference an actual person; enrollment cannot overwrite an existing membership. An independent activation step is required.
- PostgreSQL verified identity preservation, separate inactive Viewer membership, and unverified identity rejection. TypeScript, Pages build and 108 unit/backend tests passed. Nineteen protected browser cases passed together; the new enrollment case passed on focused rerun after tightening its field locator.
- No real accounts were enrolled. Validate the approved mailbox alias, the existing administrator, and provider password-reset and recovery workflows in restricted staging.

### Resume from 15712c2 — local operator preparation (in progress)

- The selected execution host is Linux Cloud; no Windows shell/device connector is available. PostgreSQL, pg_dump and Supabase executables are absent on this host. This says nothing about the operator's Windows installations; none were remotely inspected. No Docker, paid resource, hosted migration, customer backup or production deployment was created.
- Added a Windows-local presence inventory and opt-in preparation script. It refuses existing destinations, Git/sync/reparse locations and unverified disk encryption; a new directory receives a protected current-user/SYSTEM ACL and a synthetic read/write probe. Windows execution, BitLocker and ACL evidence remain operator gates, not claimed test results.
- The [short Persian operator procedure](rassan-v1.0.2-local-operator.fa.md) reuses the existing browser exporter/preflight and records the configured organization and repository-documented historical origin. Live origin access and all historical profile coverage remain to be confirmed locally.
- Shared browser fixture work is in progress: distinct synthetic Admin, Viewer and employee identities, protected API sessions, relational OKR/KPI fixtures and conditional row filters. An intermediate full run reached 49 passed, 72 failed and one skipped. This is diagnostic evidence only; remaining shared normalization and obsolete login/UI assumptions are being resolved. No acceptance box is closed from this intermediate run.

### Step 1 / 4b7h — protected conversational revisions and row undo

- Continued from `e6f64bc`; repository completion is now independent of customer backup/export, staging provisioning and hosted-provider gates. The approved NamaPlatform SHA is unchanged. No production credentials or customer files are required for Step 1.
- Namasaz displays its answer history, supports explicit field-selection and Persian revision requests, and validates all required answers and authorized options again before preview. Ambiguous requests are rejected rather than editing an arbitrary field.
- Process, profile, architecture-group, position and department writes return a session-bound undo receipt in memory. Undo uses an organization-bound conditional database statement matching the entire returned row. A subsequent edit or revoked access prevents undo; foreign-key dependencies remain enforced. Authoritative records are never written to browser storage. KPI/OKR/card undo remains a separate outstanding parity item.
- TypeScript and the protected Pages/Worker build passed. Both new synthetic Playwright cases passed in the comprehensive diagnostic run: revision preserves the other answers and successful creation can be undone; an intervening independent edit is retained and undo rejected. The complete unit/backend suite passed 117 tests; the isolated PostgreSQL authorization/candidate restore passed with full synthetic row fingerprints and policy comparison.
- Shared fixture repair and broader visual parity are still in progress. The most recent diagnostic full run reported 81 passed, 42 failed and one existing conditional private-package test skipped. Do not infer repository readiness from these partial results. The exact next work is the remaining Namasaz performance undo, baseline UI alignment and regression classification, followed by final complete validation.

### Step 1 / 4b7i — transactional performance receipts and hierarchy integrity

- Completed supported KPI create/profile-and-ownership edit, dashboard-card, objective and Key Result capture/undo through authorized relational APIs. Multiple organizational links retain their identifiers; editing one association preserves the others. Receipts stay in memory and bind to the verified actor. Concurrent changes reject undo; measurements, check-ins and dependent records cannot be removed by an inverse.
- Added CLI-generated additive migrations `20261209200153` (performance transaction functions), `20261209201458` (organization/position/process cycle guards), and `20261209202238` (RLS-scoped session authorization snapshot). Corresponding rollback files remove only the new functions/triggers. No customer data, identifiers or tables are replaced, and no hosted migration was applied.
- Isolated PostgreSQL 17 rehearsal passed all existing identity, organization, grants, recovery, governance, KPI/OKR and SMTP assertions plus the new receipt, invalid-owner rollback, multiple-link preservation, stale inverse, immutable zero check-in, hierarchy cycle and revoked-session snapshot assertions. Receipt down/up and hierarchy repeat application passed. Synthetic candidate dump/isolated restore matched every table fingerprint and policy, including restored Viewer read/write denial.
- Unit/backend validation: 121 passed, zero failed/skipped. TypeScript, protected Pages/Worker build and artifact validation passed. Focused browser evidence includes process revision/conditional undo, KPI/card creation/undo, objective/KR history preservation and inline process profile editing/undo. The comprehensive browser and visual gates remain OPEN; intermediate runs are diagnostic, not release acceptance.
- Next: finish shared regression fixture/UI corrections, validate live-session UI clearing and complete seven-viewport visual review; then run the stable complete browser suite without rebuilding artifacts during the run. Customer/provider work remains Step 2+.

### Step 1 / 4b7j — personalized authorization lifetime and approved interface parity

- Namayar now resolves identity, owned positions/departments, RACI duties, DOA authorities, personal versus departmental KPIs, latest measurements/current targets and current objectives/KRs from authorized application data. Zero measurements remain zero; missing measurements remain missing. KPI/OKR answers reuse application calculations. Specific Persian personal topics take precedence over generic identity fragments, with contextual follow-ups.
- Added compact RLS-scoped authorization revalidation on focus/visibility and at 30-second intervals. Invalid sessions clear protected UI/chat; changed scope reloads authorized records and discards old conversation context. The snapshot also tracks organizational KPI associations and personal governance associations; broader visibility is not personal ownership. Unchanged scope does not interrupt an unsent form. Database access denial remains immediate.
- Restored the approved mobile-header Namayar placement, omitted standalone mobile-header Tour, preserved Tour access from Namayar/account menu, and restored accessible chart toggle icons and horizontal handle anchors. Scoped fixes cover login branding, self-profile avatars, collapsed version visibility, dark management buttons, settings subsections, mobile focus and chart camera restoration. Rassan branding/Groq/BI/process behavior remain separate from demo persistence. Draft process status remains explicit.
- Validation: 122 unit/backend tests passed; TypeScript, protected Pages/Worker build, Render/Worker syntax and three Deno Edge entry points passed. The full isolated PostgreSQL/candidate restore passed again, including restored session-scope execution. Three synthetic browser cases passed for revocation, stable unsent input and changed organizational relevance. Latest focused browser run: nine passed and one obsolete imported-package assertion remaining; the replacement uses 44 synthetic processes and 90 synthetic documents, not customer data. No test is skipped for this dependency.
- Complete regression and final screenshot review are in progress. Do not mark READY FOR STAGING yet. The candidate still has no hosted migration, provider deployment or production change. See `rassan-v1.0.2-repository-security.md` for local boundaries and Step 2 limitations.

### Step 1 / protected browser fixture checkpoint

- Resumed from the verified remote tip `edd784f4b3e7946d168aa69c43afe0f12eb9d926`. The previous temporary browser work was absent from Git. Recovered a shared authenticated fixture with distinct synthetic Admin, Viewer and employee identities, session verification, role-scoped reads and revision-checked relational OKR writes. No real accounts, secrets or customer exports were added.
- Validated the fixture with four architecture cases, the existing process-map case, the two Namasaz process revision and concurrency cases, and the relational OKR check-in reload case. The unchanged candidate passed all 122 unit/backend cases, TypeScript and protected Pages/Worker artifact validation.
- The complete browser acceptance gate is still open. Next, complete the synthetic import coverage and remaining legacy cases against the authenticated shell. Use the existing migrations and prior isolated PostgreSQL evidence while their inputs stay unchanged. Keep provider and production activity outside Step 1.

### Step 1 / synthetic catalogue and shared chart navigation

- The protected Viewer case now runs unconditionally with 44 generated processes and 90 generated documents. It verified catalogue counts, three detailed process records, draft status and owners, source steps, exact document destinations, KPI data requirements and the absence of the Viewer edit action. The KPI evaluation-level browser case also passed after navigating through the approved profile tab.
- Desktop sidebar and mobile account-drawer navigation passed, including focus recovery, Documents and Back. The desktop chart Tour shares its header row with Back and remains keyboard-dismissible. The complete 124-case run is still in progress against the unchanged protected build. Individual passing cases are recorded before its completion to preserve the restart point.

### Step 1 / relational OKR and organization-filter regression checkpoint

- Nine focused cases passed in the full run: all seven OKR workspace cases plus both organization-filter cases. They verify full read-only Viewer monitoring, Admin-only edits, revision-checked check-in persistence after reload, cycles and pillars, and process/KPI filtering against actual stored associations with Back restoring the filter state. Test setup uses separate synthetic identities and relational records.

### Step 1 / sticky desktop catalogue headers

- Recreated and inspected synthetic screenshots at 1280×800, 1366×768, 1440×900, 1920×1080, 360×800, 390×844 and 430×932. The screenshots cover Rassan login branding and RTL, chart labels, avatars and direction controls, orthogonal routes, the mobile account and Namayar locations, Documents, desktop settings and catalogues, and mobile filters. The expanded sidebar version label and desktop management controls were inspected.
- Found a reproduced visual regression: scrolling the desktop process catalogue moved its headings off screen. Restored a catalogue-specific keyboard-scrollable region and opaque sticky headers for process and KPI profiles; mobile still uses card rows. Inspected the rendered corrected desktop and mobile layouts. The browser case passed using keyboard scrolling at 1280×800, and the 1440×900 screenshot confirmed the header remained above scrolled rows. TypeScript, artifact validation, and all 122 unit/backend cases passed on the updated candidate.

### Step 1 / chart state, contact access and test-only feedback

- Desktop/mobile chart shell, ancestor navigation and authenticated direct links passed on the updated protected build. Branch focus and reset, viewport restoration, real horizontal/vertical edges and graph control semantics were tested against the current shared chart, whose approved UI uses ancestor navigation and branch focus.
- Four contact cases passed, including anonymous withholding before login, Viewer read access to assigned colleague details, phone/extension links and viewport-dependent privacy. Five feedback cases passed across the complete and focused runs with feedback enabled only in the authenticated test fixture. They cover saved/done/reopened notes, download scope, typed-value exclusion and exclusion of authentication fragments.

### Step 1 / Admin settings, Namasaz transactions and process navigation

- Updated Admin browser cases to use the current account, position and SMTP tabs and the transactional Namasaz receipts endpoint. Verified independent Viewer deactivation, enrollment remaining inactive, position grants surviving reload, disabled SMTP and the per-tab Settings tour. The mobile KPI preview still verifies zero writes before confirmation and exactly one scoped receipt request after confirmation. The objective test verifies the exact revision and patch with no unrelated writes.
- Authenticated process feedback cases passed for both records and mobile. The unified process-workspace cases passed for four sections including APQC, linked and independent process counts, read-only relationship exploration, dashboard module navigation and mobile layout. Desktop/mobile Namayar placement and equal-sized catalogue dropdown surfaces passed.
- The first complete run this session on the pre-sticky build reported 88 passed, 36 failed and zero skipped across 124 tests. It was diagnostic because it preceded the validated chart/test fixes and the catalogue regression fix. A complete run on the updated stable build is still required.

### Step 1 / protected mobile navigation and Namayar fixtures

- Verified mobile route fit, authenticated account navigation, Documents, login and sign-out, touch access to the chart list and its ancestry, related records and chart state restored by Back. The protected portal cases use the supported sign-in flow and still exercise chart/architecture branch expansion, branding and Viewer settings denial.
- Authenticated Namayar tests verified idle prompts, reduced motion, route context and contextual follow-up, exact internal and external references, process and chart navigation, literal rendering of malicious-looking record text without execution, and the absence of an AI request in data mode. Awaiting the rendered links avoids animation-dependent timing in these assertions.

### Step 1 / collapsed sidebar version spacing

- Reproduced an overlap between the version label and Namayar while the desktop sidebar was collapsed. Applied the existing desktop footer spacing to the collapsed state. Reviewed the corrected rendered footer at 1280×800, 1366×768, 1440×900 and 1920×1080; the measured gap was 16 px in each view. Added the separation assertion to the existing desktop chart navigation case and verified that assertion locally.

### Step 1 / final fixture synchronization

- Verified chart and workspace tours against the current protected routes. The chart test waits for the asynchronously loaded tour before inspecting each visible spotlight and confirms focus cleanup. The process tour tests temporary expansion and restoration. The chart detail case checks exact KPI and process links against independently derived organizational associations.
- Visual regression cases cover the current chart panel, compact 44 px catalogue filters, dark and readable dashboard actions, sign-in input sizes, mobile Namayar placement, and Admin forms and validation. The final targeted preflight on the version-spacing build passed all four cases. The next entry records the complete acceptance run.

### Step 1 / repository acceptance decision

- Stable candidate `9e8207209f6d4eb83e52162c35ed5cbf80302320`. Ran `PAGES_BASE_PATH=/OrgDocsManagementSystem-demo/ CHROMIUM_PATH=<isolated-wrapper> npm run test:e2e -- --workers=4` without filtering cases or replacing the build. Result: 125 passed, 0 failed, 0 skipped. Chromium browser traffic stayed isolated from hosted providers and used the synthetic authentication/data fixtures. Earlier full runs were diagnostic: 88/36/0 before the catalogue fix, and 124/1/0 before the sidebar version fix and chart-tour synchronization. The latter case raced with lazy tour mounting and passed after the fixture waited for the visible dialog.
- TypeScript, all 122 unit/backend cases, protected Pages/Worker builds, Render/Worker syntax and three Deno Edge checks passed. The normal Pages build keeps authentication enabled and recovery disabled. Public assets were checked for organizational fixture markers and credential patterns. No customer export, production credential or real account data was added by Step 1.
- Inspected seven rendered viewport sizes, including login branding and RTL, chart direction, avatar and name visibility, responsive menus, Documents, desktop management and dropdowns, sticky headers, focus and internal scrolling. The collapsed desktop version label stayed 16 px above Namayar at all four desktop sizes.
- Reused the isolated PostgreSQL authorization, rollback/reapplication and synthetic restore evidence for `20261209200153`, `20261209201458` and `20261209202238`. The migration, function, identity and authorization source inputs are unchanged from `edd784f`. Code and local evidence preserve the existing administrator identity, deny anonymous and inactive organizational access, keep personalized organization data outside Groq, and reject concurrent or destructive undo.
- Repository status: **READY FOR STAGING**. Real database restoration and reconciliation, actual administrator and employee sign-ins, Documents/Power BI access, real Groq delivery, hosted provider advisories, and SMTP/recovery validation belong to authorized staging. Production remains a separately approved release. `main`, `gh-pages`, NamaPlatform and the hosted services were unchanged by Step 1.

### Login introduction follow-up

- Restored the approved four-slide introduction from NamaPlatform `de3de0e` in the protected Rassan sign-in layout. The sign-in slideshow uses the shared artwork and controls with generic copy, no organization data and no module links. Dashboard navigation and the sign-in flow retain their existing behavior.
- The protected Pages/Worker build, TypeScript, 122 unit/backend cases and nine targeted browser cases passed. Synthetic Viewer sign-in, slide selection, play/pause, no horizontal overflow and zero backend requests before sign-in were verified. The mobile check includes 320 px width and visible slideshow controls at 390 × 844. [Desktop screenshot](evidence/rassan-v1.0.2-login/desktop.png) · [Mobile screenshot](evidence/rassan-v1.0.2-login/mobile.png)
