# RassanNama v1.0.2 migration checkpoint

- Integration branch: `integration/rassan-v1.0.2`
- Approved NamaPlatform source: `de3de0eafa2a68ff770123458b2bfa9dc3375594`
- RassanNama starting point: `20d6a8310b97307daea49663ce428c04c59d2b77`
- Release candidate: `v1.0.2` through the existing centralized version mechanism.
- Status: preparation. Production release and release tagging are gated on final validation.

## Checklist

- [x] **0. Pin the baselines and create the integration branch.** Both exact commit objects resolved locally and through GitHub. The Rassan baseline matched remote `main` at initialization. The Pages workflow filters push deployments to `main` and supports manual dispatch. Avoid manually dispatching it during integration preparation.
- [ ] **1. Inventory and establish a baseline.** Run the target suite and record existing failures. Compare the pinned trees and identify Rassan integrations and relational dependencies. Verify hosted counts and administrator compatibility by read-only inspection when authorized tooling is available. Inventory schema, RLS, grants, RPCs, static assets, documents, BI access, and browser-local KPI and OKR persistence.
- [ ] **2. Prepare data preservation and rehearsal.** Identify affected rows and stable keys, dependencies, document objects, and browser-local records. Prepare restricted backups and a restore rehearsal. Test additive migrations and repeatable imports in local PostgreSQL using synthetic Rassan-shaped fixtures. Compare identities, relationships, and content in addition to counts.
- [ ] **3. Implement and validate authentication and authorization.** Preserve the existing administrator. Use case-insensitive usernames, distinct Supabase identities, and trusted user-ID-based roles. Test Admin, read-only Viewer, and person-linked employee access across multiple positions. Test anonymous denial, authenticated chart access, scoped processes and KPIs, My Objectives, recovery, revocation, private documents, and Power BI provider boundaries. Keep recovery and SMTP disabled until configured and verified.
- [ ] **4. Transfer and validate approved functionality.** Adapt the approved layouts, chart modes and geometry, processes and APQC, RACI/DOA, KPI/OKR and Jalali periods, Power BI, Quick Links, Namasaz, guided tours, settings, feedback improvements, and shared account menu to Rassan. Verify desktop and mobile, with Documents in the account menu. Preserve Rassan branding, integrations, and disabled feedback.
- [ ] **5. Prepare and validate Rassan services.** Preserve Groq and stage updates to `namayar-groq-test`, including authenticated context and accurate product guidance. Test permission changes and prevent restricted data and personalized history from reaching external LLMs. Rehearse SMTP and secure account provisioning with synthetic accounts. Preserve the current administrator's credentials and require verification for identity changes.
- [ ] **6. Validate release readiness.** Record TypeScript, production build, backend, PostgreSQL/RLS, Playwright, and visually reviewed desktop and mobile evidence. Label mock and hosted validation. Verify backup, restoration, data preservation, security review, and provisioning readiness. Prepare a Persian release report and staged deployment sequence.
- [ ] **7. Production deployment and validation.** Obtain release clearance after phase 6. Follow the approved deployment sequence and validate production before marking Rassan upgraded or tagging an official release.

## Resume

1. Fetch the integration branch, check for local changes before switching, then read this file at the remote tip. Inspect the branch log from the pinned Rassan baseline to the tip. A checked phase should have a validation entry and its own commit. Locate a phase commit by its message rather than putting its own SHA in this file.
2. Start from the first open phase and reuse recorded evidence that still applies. Review any partial work before rerunning tests. Do not repeat completed work or reapply migrations. Recheck evidence only if dependent inputs changed.
3. For each validated phase, update this file in the same commit as the work. Record commands, outcomes, fixture type, remaining gates, and the next action. Push the phase commit to this branch and verify it is reachable on GitHub. Keep incomplete work listed as such and record a blocker or an in-progress checkpoint when needed.
4. The target repository is public. Store only safe summaries here. Keep private evidence, customer records, browser exports, screenshots of real data, account contact details, backups, credentials, and provider settings out of Git. Use the original approved brief for restricted provisioning details.

## Validation log

### Phase 0 — pinned baselines

- GitHub fetches resolved both exact SHAs. Local Git resolved both commit objects. The remote `main` ref matched the approved target SHA.
- Next action: check out the integration branch, run the baseline target suite, and inventory persistence and access paths. Recheck hosted data using read-only operations and keep any sensitive findings in restricted storage.
