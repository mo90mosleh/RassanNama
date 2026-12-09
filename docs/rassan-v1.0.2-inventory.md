# RassanNama v1.0.2 migration inventory

This inventory covers the pinned source and target in the migration checkpoint. Findings about the hosted database come from catalog-only, read-only queries. The evidence needed for customer-specific sign-in, documents, reports, and browser profiles remains restricted.

## Access and persistence

| Surface | Existing behavior | Migration requirement |
| --- | --- | --- |
| Supabase identity | Pages uses Supabase email/password, PKCE, and a browser session. Existing membership links the current administrator by Auth user ID. Legacy enrollment can grant an administrator membership when a configured email is verified. | Preserve the existing Auth identity and membership. Remove email-based role enrollment before adding accounts. Use server-controlled case-insensitive usernames, independent Admin and Viewer identities, active membership and session checks, and person-linked employee accounts. |
| Relational access | The hosted public schema has RLS on all 25 reviewed tables. Its policies and grants still include public reads, legacy capabilities for private Render, and administrator policies. The inspected public security-definer function had no client execute grant. The private admin helper and enrollment trigger are separate authorization paths. | Evaluate grants and policies together. Replace permissive data policies transactionally, test revoked and stale sessions, and switch Render and Pages to verified identity before tightening the database. Preserve the branded deployment routes. |
| Chart and governance | Organization units, positions, reporting relationships, people, assignments, processes, relations, and governance live in separate tables. | Keep chart reads independent of process permissions for authorized accounts. Derive employee process scope from real assigned positions and the Rassan governance links. Keep stable IDs and cross-table relationships. |
| KPI and OKR | KPI definitions, links and measurement table are relational. KPI monitoring can also store cards, measurements and report links in a browser. OKR portfolio edits are browser-local. | Preserve relational records and reconcile authorized per-profile exports by stable record and period. Use an explicit conflict review for divergent values. Add scoped relational OKR and reporting-period storage. |
| Pages and Render | Pages can distribute and fall back to a legacy static snapshot. The private worker uses a separate session and capability path. | Build a protected candidate without protected snapshots or customer JSON. Verify Pages and the private entry point before switching; separately account for cached artifacts and historical authorized access. |
| Files and BI | Document and training records reference external locations. Power BI report links can originate in browser KPI monitoring. | Inventory the destination and access model in restricted storage. Verify viewer and employee authorization at each provider, including direct access to a known URL. Use the provider's authenticated report and document access. |
| Namayar | Rassan's Groq Edge Function and portal have a separate product guide and request path. The existing provider contract predates the approved personalized scope. | Resolve trusted identity and authorized facts inside Rassan. Restrict outbound content and revalidate chat context when session or access changes. Preserve Groq and Rassan settings. |

UI-only preferences such as chart state, layout, recent navigation and filters are separate from business records. Quick Links are personal preferences. The process relationship overlay should be reconciled with the authoritative relationship table if an authorized profile contains entries. Auth sessions, cookies and conversation history are outside the browser export.

## Approved source to target mapping

| Area | Target anchors | Adaptation |
| --- | --- | --- |
| Adaptive layout, chart and shared account menu | `Shell.tsx`, `mobile.tsx`, `Chart.tsx`, `Login.tsx` | Port approved desktop and mobile geometry, both chart modes and orientations, visible names, and account-menu actions. Keep Documents in the account menu. |
| Process architecture, APQC, catalog, profiles, RACI and DOA | `Architecture.tsx`, `ProcessGovernance.tsx`, `ProcessMapConnections.tsx`, `pages-store.ts` | Keep Rassan's links and records. Port UI and computation where applicable. Scope relationship endpoints, dependent attachments and profiles together. |
| KPI, Jalali reporting and Power BI | `KpiMonitoring.tsx`, `kpi-monitoring-storage.ts`, `PowerBiReports.tsx`, `kpi-org-links.sql` | Keep Rassan's position and unit links. Port manual profile editing, registration and reporting UX with protected measurement and report persistence. |
| OKR and My Objectives | `okr/OkrWorkspace.tsx`, `okr/portfolio-storage.ts` | Preserve existing objectives and periods from approved exports. Port workspace modes and personalize visibility from live positions and departments. |
| Quick Links, tours, Namayar and Namasaz | `QuickLinks.tsx`, `tour-steps.ts`, `portal/namayar`, `supabase/functions/namayar-groq-test` | Adapt approved behavior to actual Rassan routes and storage. Preserve Groq, ProcessMining, and the disabled feedback tool. |
| Account lifecycle, visual identity and SMTP | `auth.ts`, `Login.tsx`, `pages-auth.sql`, `worker/index.js` | Reuse existing administrator and organization IDs. Build the account and recovery flow against Rassan Auth. Keep SMTP and recovery inactive pending verified settings. |

## Export from an authorized browser profile

Perform this once for each browser profile and origin actually used for Rassan editing, including an installed web app if it uses a separate profile. Use the existing Rassan URL and the profile where the edits were made. On each origin, open DevTools → **Application** → **Local Storage**, select that exact origin, and filter for these prefixes:

- `nama-kpi-monitoring-v1:`
- `nama-okr-workspace-v1:`
- `nama-process-relations-demo-v1:`

For each matching key belonging to the Rassan organization, copy its complete value into an individual local JSON file using a trusted text editor with cloud sync disabled. Preserve the full key in a private manifest next to the files, plus the origin, a non-identifying profile label, the local export time, and whether an expected key was absent. Save directly into approved encrypted storage with access restricted to migration operators. Leave the installed application and local storage untouched until the import and rollback rehearsal are verified.

Exclude every other key, including `nama-auth-v1`, and exclude cookies, IndexedDB, browser profiles and screenshots. Share only a redacted manifest or counts through ordinary support channels. Transfer the JSON and complete manifest only through an approved private data channel. An absent key applies only to the inspected profile and origin.

### دریافت یک فایل برای هر پروفایل

1. در مرورگرِ همان پروفایل، نشانی راسان را که واقعاً برای ویرایش استفاده می‌شد باز کنید. قبل از شروع، مقصد دریافت فایل در مرورگر را روی فضای رمزگذاری‌شده و بدون همگام‌سازی تنظیم کنید یا گزینهٔ پرسیدن مقصد هر دریافت را فعال کنید. شناسهٔ دقیق سازمان و مبدأ تأییدشده را از اپراتور بگیرید.
2. [اسکریپت استخراج](../presentation/scripts/export-rassan-browser-records.js) را از همین شاخه باز و متن آن را بررسی کنید. آن را در **DevTools → Sources → Snippets** در تب اصلی راسان اجرا کنید. مبدأ را به‌شکل `https://host`، شناسهٔ سازمان و یک نام غیرشخصی مانند `editor-1` وارد کنید. اسکریپت فقط `getItem` را برای سه کلید دقیق فراخوانی می‌کند و یک فایل JSON را محلی دریافت می‌کند.
3. فایل را در همان فضای خصوصی نگه دارید. فهرست کلیدهای غایب فقط وضعیت همین پروفایل و مبدأ را ثبت می‌کند. برای هر پروفایل یا مبدأ دیگری که ویرایش واقعی در آن انجام شده، این کار را جداگانه تکرار کنید. اگر اجرای Snippet در مرورگر مجاز نیست، از روش دستی بالا استفاده کنید.

### Validate private exports before reconciliation

In the private manifest, put the organization ID in `organizationId` and one object per export in `entries`. Each entry needs `key` (the full storage key) and `file` (a path relative to the manifest, or an absolute path in approved encrypted storage). Additional origin, profile and export-time fields stay private. Keep missing-key observations separately in the manifest.

Run the following from the repository checkout, substituting the private manifest path:

```sh
node presentation/scripts/preflight-rassan-browser-exports.mjs /secure-location/manifest.json
```

Pass all authorized profile bundles together to detect conflicts across profiles:

```sh
node presentation/scripts/preflight-rassan-browser-exports.mjs /secure-location/rassan-browser-editor-1.json /secure-location/rassan-browser-editor-2.json
```

The command reads files locally and reports counts only. Status 2 indicates invalid rows or divergent copies with the same stable key and requires an operator's review. Identical copies are counted as duplicates. A bundle with all three keys missing records coverage for that profile and origin only. For measurement histories, compare all revisions and confirm whether one history supersedes another. For changed OKR or relationship records, reconcile against the live stable-key inventory and preserve the operator's decision in the restricted run log. Rehearse applying the reconciled records to a restored staging copy and compare every expected identity and content digest before any production import.
