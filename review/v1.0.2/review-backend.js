// ../rassan-step1/presentation/portal/authorization-scope.ts
function authorizationScope(data) {
  return { role: data.user.role, person: data.user.personId ?? null, positions: [...new Set(data.assignments.filter((a) => a.person_id === data.user.personId).map((a) => a.position_id))].sort(), nodes: data.nodes.map((n) => n.id).sort(), kpis: data.kpis.map((k) => k.id).sort(), links: [...new Set((data.kpiOrgLinks ?? []).map((l) => [l.kpi_id, l.org_unit_id ?? "", l.position_id ?? ""].join("/")))].sort(), duties: [...new Set((data.responsibilities ?? []).filter((r) => r.role_label_or_position_id && data.assignments.some((a) => a.person_id === data.user.personId && a.position_id === r.role_label_or_position_id)).map((r) => [r.process_id, r.role_label_or_position_id].join("/")))].sort(), access: data.authorization };
}

// source/review-backend.mjs
var fakeOrigin = "https://rassan-review.invalid";
var prefix = "rassan-review-v1.0.2/";
var browserSession = window.sessionStorage;
var id = (kind, sequence) => `f${kind}000000-0000-4000-8000-${String(sequence).padStart(12, "0")}`;
var org = id("1", 1);
var units = ["\u0645\u062F\u06CC\u0631\u06CC\u062A \u0622\u0632\u0645\u0627\u06CC\u0634\u06CC", "\u062E\u062F\u0645\u0627\u062A \u0622\u0632\u0645\u0627\u06CC\u0634\u06CC", "\u0641\u0631\u0648\u0634 \u0622\u0632\u0645\u0627\u06CC\u0634\u06CC", "\u0645\u0627\u0644\u06CC \u0622\u0632\u0645\u0627\u06CC\u0634\u06CC"].map((name, i) => ({
  id: id("2", i + 1),
  name,
  code: `DEMO-U${i + 1}`,
  sort_order: i,
  parent_id: i ? id("2", 1) : null
}));
var positions = units.map((unit, i) => ({
  id: id("9", i + 1),
  title: ["\u0645\u062F\u06CC\u0631 \u0622\u0632\u0645\u0627\u06CC\u0634\u06CC", "\u06A9\u0627\u0631\u0634\u0646\u0627\u0633 \u062E\u062F\u0645\u0627\u062A", "\u06A9\u0627\u0631\u0634\u0646\u0627\u0633 \u0641\u0631\u0648\u0634", "\u06A9\u0627\u0631\u0634\u0646\u0627\u0633 \u0645\u0627\u0644\u06CC"][i],
  org_unit_id: unit.id,
  reports_to_position_id: i ? id("9", 1) : null
}));
var persons = positions.map((_, i) => ({ id: id("8", i + 1), display_name: `\u0647\u0645\u06A9\u0627\u0631 \u0622\u0632\u0645\u0627\u06CC\u0634\u06CC ${i + 1}`, email: null, phone: null }));
var assignments = positions.map((position, i) => ({ id: id("a", i + 1), person_id: persons[i].id, position_id: position.id }));
var groups = units.slice(1).map((unit, i) => ({ id: id("b", i + 1), name: `\u06AF\u0631\u0648\u0647 ${unit.name}`, code: `DEMO-G${i + 1}`, kind: "GROUP", parent_id: null }));
var processes = Array.from({ length: 44 }, (_, i) => ({
  id: id("3", i + 1),
  name: `\u0641\u0631\u0622\u06CC\u0646\u062F \u0622\u0632\u0645\u0627\u06CC\u0634\u06CC ${i + 1}`,
  code: `DEMO-P${String(i + 1).padStart(2, "0")}`,
  kind: "PROCESS",
  parent_id: groups[i % 3].id,
  content_status: "DRAFT",
  owner_org_unit_id: units[i % 3 + 1].id
}));
var documents = processes.flatMap((process, i) => ["BPMN2_PDF", "EDUCATIONAL_PDF"].map((doc_type, j) => ({
  id: id("4", i * 2 + j + 1),
  process_id: process.id,
  doc_type,
  title: `${j ? "\u0631\u0627\u0647\u0646\u0645\u0627\u06CC" : "\u0645\u062F\u0644"} \u0641\u0631\u0622\u06CC\u0646\u062F \u0622\u0632\u0645\u0627\u06CC\u0634\u06CC ${i + 1}`,
  external_url: new URL(`sample-document.html#${i + 1}`, location.href).href
}))).concat(["\u0645\u0631\u062C\u0639 \u0622\u0632\u0645\u0627\u06CC\u0634\u06CC \u0627\u0648\u0644", "\u0645\u0631\u062C\u0639 \u0622\u0632\u0645\u0627\u06CC\u0634\u06CC \u062F\u0648\u0645"].map((title, i) => ({ id: id("4", 89 + i), process_id: processes[0].id, title })));
var kpis = ["\u0632\u0645\u0627\u0646 \u0631\u0633\u06CC\u062F\u06AF\u06CC \u0622\u0632\u0645\u0627\u06CC\u0634\u06CC", "\u062A\u0639\u062F\u0627\u062F \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0622\u0632\u0645\u0627\u06CC\u0634\u06CC", "\u0646\u0631\u062E \u062A\u06A9\u0645\u06CC\u0644 \u0622\u0632\u0645\u0627\u06CC\u0634\u06CC"].map((name, i) => ({
  id: id("5", i + 1),
  name,
  code: `DEMO-K${i + 1}`,
  description: "\u062A\u0639\u0631\u06CC\u0641 \u0646\u0645\u0648\u0646\u0647 \u0628\u0631\u0627\u06CC \u0628\u0627\u0632\u0628\u06CC\u0646\u06CC \u0631\u0627\u0628\u0637",
  formula_text: "\u0645\u06CC\u0627\u0646\u06AF\u06CC\u0646 \u0645\u0642\u0627\u062F\u06CC\u0631 \u062B\u0628\u062A\u200C\u0634\u062F\u0647",
  unit: ["\u0631\u0648\u0632", "\u062A\u0639\u062F\u0627\u062F", "\u062F\u0631\u0635\u062F"][i],
  frequency: "\u0645\u0627\u0647\u0627\u0646\u0647",
  readiness_status: "DEFINED",
  target_value: [3, 25, 82][i],
  data_source: "\u062F\u0627\u062F\u0647\u0654 \u0633\u0627\u062E\u062A\u06AF\u06CC",
  updated_at: "2026-12-01T10:00:00Z"
}));
var accounts = ["ADMIN", "VIEWER", "EMPLOYEE"].map((role, i) => ({
  user_id: id("7", i + 1),
  role,
  username: ["review-admin", "review-viewer", "review-employee"][i],
  person_id: i === 2 ? persons[1].id : null,
  active: true
}));
var portfolio = {
  cycles: [{ id: id("c", 1), title: "\u062F\u0648\u0631\u0647\u0654 \u0646\u0645\u0648\u0646\u0647", status: "ACTIVE", start_date: "2025-01-01", end_date: "2035-12-31" }],
  objectives: [{
    id: id("d", 1),
    code: "DEMO-O1",
    title: "\u0628\u0647\u0628\u0648\u062F \u0631\u0633\u06CC\u062F\u06AF\u06CC \u0622\u0632\u0645\u0627\u06CC\u0634\u06CC",
    description: "\u0647\u062F\u0641 \u0641\u0631\u0636\u06CC \u062E\u062F\u0645\u0627\u062A",
    cycle_id: id("c", 1),
    parent_id: null,
    level: "DEPARTMENT",
    owner_unit_id: units[1].id,
    pillar: "\u062E\u062F\u0645\u0627\u062A \u0622\u0632\u0645\u0627\u06CC\u0634\u06CC",
    confidence: "ON_TRACK"
  }],
  keyResults: [{ id: id("e", 1), objective_id: id("d", 1), title: "\u06A9\u0627\u0647\u0634 \u0632\u0645\u0627\u0646 \u0631\u0633\u06CC\u062F\u06AF\u06CC \u0646\u0645\u0648\u0646\u0647", baseline: 5, target: 3, current: 4, unit: "\u0631\u0648\u0632", kpi_id: kpis[0].id, weight: 1 }],
  checkins: [],
  pillars: [{ name: "\u062E\u062F\u0645\u0627\u062A \u0622\u0632\u0645\u0627\u06CC\u0634\u06CC", active: true }]
};
var initial = {
  accounts,
  sessions: [],
  revision: 1,
  portfolio,
  measurements: [0, 4.2, 3.8].map((actual_value, i) => ({
    measurement_id: id("6", i + 1),
    kpi_id: kpis[0].id,
    period_start: `2026-${10 + i}-01`,
    period_end: `2026-${10 + i}-01`,
    actual_value,
    note: "\u0627\u0646\u062F\u0627\u0632\u0647\u200C\u06AF\u06CC\u0631\u06CC \u0633\u0627\u062E\u062A\u06AF\u06CC",
    created_at: `2026-${10 + i}-01T10:00:00Z`
  })),
  tables: {
    organizations: [{ id: org, name: "\u0631\u0627\u0633\u0627\u0646 \xB7 \u0628\u0627\u0632\u0628\u06CC\u0646\u06CC \u0645\u0635\u0646\u0648\u0639\u06CC", display_name: "\u0646\u0645\u0627", primary_color: "#bd2739", logo_data_url: null }],
    org_units: units,
    positions,
    persons,
    assignments,
    process_nodes: [...groups, ...processes],
    kpis,
    documents,
    process_profiles: processes.map((process, i) => ({ id: id("0", i + 1), process_id: process.id, objective: `\u0631\u0633\u06CC\u062F\u06AF\u06CC \u0622\u0632\u0645\u0627\u06CC\u0634\u06CC \u0628\u0647 \u062F\u0631\u062E\u0648\u0627\u0633\u062A ${i + 1}`, start_event: "\u062F\u0631\u06CC\u0627\u0641\u062A \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0646\u0645\u0648\u0646\u0647", end_event: "\u062B\u0628\u062A \u0646\u062A\u06CC\u062C\u0647\u0654 \u0646\u0645\u0648\u0646\u0647", inputs: "\u0641\u0631\u0645 \u0633\u0627\u062E\u062A\u06AF\u06CC", outputs: "\u067E\u0627\u0633\u062E \u0633\u0627\u062E\u062A\u06AF\u06CC" })),
    process_kpis: kpis.map((kpi, i) => ({ process_id: processes[i].id, kpi_id: kpi.id })),
    kpi_org_links: kpis.map((kpi, i) => ({ id: id("0", 100 + i), kpi_id: kpi.id, org_unit_id: units[i + 1].id, position_id: positions[i + 1].id })),
    bpms_references: processes.map((process) => ({ process_id: process.id, main_steps: "\u06AF\u0627\u0645 \u0627\u0648\u0644: \u062B\u0628\u062A \u0646\u0645\u0648\u0646\u0647\n\u06AF\u0627\u0645 \u062F\u0648\u0645: \u0628\u0631\u0631\u0633\u06CC \u0646\u0645\u0648\u0646\u0647" })),
    process_relations: [0, 1, 2, 3].map((i) => ({ id: id("0", 200 + i), source_process_id: processes[i].id, target_process_id: processes[i + 1].id, relation_type: "OUTPUT_TO", note: "\u067E\u06CC\u0648\u0646\u062F \u0645\u0635\u0646\u0648\u0639\u06CC" })),
    kpi_data_requirements: [],
    process_training_videos: [],
    authority_rows: [],
    process_apqc_classifications: [],
    raci_rows: [{ id: id("0", 310), process_id: processes[0].id, activity_label: "\u062B\u0628\u062A \u0646\u0645\u0648\u0646\u0647", role_label_or_position_id: positions[1].id, raci_type: "R", note: "\u0622\u0632\u0645\u0627\u06CC\u0634\u06CC" }],
    kpi_dashboard_cards: [{ id: id("0", 320), kpi_id: kpis[0].id, kind: "line", theme: "ocean", labels: true }],
    power_bi_reports: [{ id: id("0", 330), name: "\u06AF\u0632\u0627\u0631\u0634 \u0646\u0645\u0648\u0646\u0647\u0654 Power BI", embed: "", guide: "", description: "\u06A9\u0627\u0631\u062A \u0646\u0645\u0627\u06CC\u0634\u06CC \u0628\u062F\u0648\u0646 \u0627\u062A\u0635\u0627\u0644 \u0628\u0647 \u0633\u0631\u0648\u06CC\u0633 \u0628\u06CC\u0631\u0648\u0646\u06CC" }]
  }
};
for (const name of ["sessionStorage", "localStorage"]) {
  const scopedPrefix = `${prefix}${name}/`;
  Object.defineProperty(window, name, { value: Object.freeze({
    getItem: (key) => browserSession.getItem(scopedPrefix + key),
    setItem: (key, value) => browserSession.setItem(scopedPrefix + key, value),
    removeItem: (key) => browserSession.removeItem(scopedPrefix + key)
  }) });
}
var stateKey = prefix + "fixture";
var state;
try {
  state = JSON.parse(browserSession.getItem(stateKey));
} catch {
}
state ??= structuredClone(initial);
var persist = () => browserSession.setItem(stateKey, JSON.stringify(state));
var json = (body, status = 200) => Response.json(body, { status });
var fail = (status, code) => json({ code, error_code: code, message: code }, status);
var namespacedRows = /* @__PURE__ */ new Set(["process_profiles", "process_kpis", "documents", "bpms_references", "kpi_data_requirements", "process_training_videos", "raci_rows", "authority_rows", "process_apqc_classifications"]);
var keyRows = /* @__PURE__ */ new Set(["process_kpis", "kpi_org_links", "kpi_data_requirements", "kpi_dashboard_cards"]);
var writableTables = /* @__PURE__ */ new Set(["organizations", "org_units", "positions", "persons", "assignments", "process_nodes", "process_profiles", "process_relations", "process_training_videos", "kpis", "kpi_org_links", "kpi_dashboard_cards", "raci_rows", "authority_rows", "process_apqc_classifications"]);
var encode = (value) => btoa(JSON.stringify(value)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
function issue(account) {
  const user = { id: account.user_id, email: `${account.username}@example.invalid`, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {} };
  const exp = Math.floor(Date.now() / 1e3) + 3600;
  const token = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: user.id, exp, session_id: crypto.randomUUID() })}.sample`;
  const session = { user, expires_at: exp, expires_in: 3600, token_type: "bearer", access_token: token, refresh_token: crypto.randomUUID() };
  state.sessions = state.sessions.filter((saved) => saved.expires_at * 1e3 > Date.now());
  state.sessions.push(session);
  persist();
  return json(session);
}
function visible(table, personal) {
  const rows = state.tables[table];
  if (!personal) return rows;
  if (table === "process_nodes") return rows.filter((row) => row.kind === "GROUP" || row.id === processes[0].id);
  if (table === "kpis") return rows.filter((row) => row.id === kpis[0].id);
  if (table === "process_relations" || table === "power_bi_reports") return [];
  return rows.filter((row) => (!namespacedRows.has(table) || row.process_id === processes[0].id) && (!keyRows.has(table) || row.kpi_id === kpis[0].id));
}
function filtered(rows, url) {
  return rows.filter((row) => [...url.searchParams].every(([key, filter]) => {
    if (["select", "on_conflict", "order", "limit"].includes(key)) return true;
    if (key === "organization_id") return filter === "eq." + org;
    if (filter === "is.null") return row[key] == null;
    if (filter.startsWith("eq.")) return String(row[key]) === filter.slice(3);
    if (filter.startsWith("in.(")) return filter.slice(4, -1).split(",").includes(String(row[key]));
    return false;
  }));
}
function updatePortfolio(body) {
  if (body.p_revision !== String(state.revision)) return fail(409, "40001");
  const next = structuredClone(state.portfolio);
  for (const [table, rows] of Object.entries(body.p_patch ?? {})) {
    if (!Object.hasOwn(next, table) || !Array.isArray(rows)) return fail(400, "22023");
    const field = table === "pillars" ? "name" : "id";
    const merged = new Map(next[table].map((row) => [row[field], row]));
    for (const row of rows) merged.set(row[field], row);
    next[table] = [...merged.values()];
  }
  state.portfolio = next;
  state.revision++;
  persist();
  return json({ revision: String(state.revision), portfolio: next });
}
window.fetch = async (input, options) => {
  const req = new Request(input, options);
  const url = new URL(req.url);
  if (url.origin !== fakeOrigin) throw new TypeError("Network is disabled in this review");
  const { pathname: path } = url;
  const name = path.split("/").at(-1);
  const body = req.method === "GET" || req.method === "HEAD" || !req.body ? {} : await req.json();
  if (path === "/functions/v1/rassan-sign-in" || path === "/auth/v1/token") {
    if (url.searchParams.get("grant_type") === "refresh_token") {
      const previous = state.sessions.find((s) => s.refresh_token === body.refresh_token);
      const account3 = state.accounts.find((a) => a.active && a.user_id === previous?.user.id);
      return account3 ? issue(account3) : fail(400, "invalid_credentials");
    }
    const account2 = state.accounts.find((a) => a.active && (a.username === body.username?.toLowerCase() || `${a.username}@example.invalid` === body.email));
    return account2 && body.password === "review-only-102" ? issue(account2) : fail(400, "invalid_credentials");
  }
  const session = state.sessions.find((s) => "Bearer " + s.access_token === req.headers.get("authorization") && s.expires_at * 1e3 > Date.now());
  const account = state.accounts.find((a) => a.active && a.user_id === session?.user.id);
  if (!account) return fail(401, "not_authenticated");
  if (path === "/auth/v1/user") return json(session.user);
  if (path === "/auth/v1/logout") {
    state.sessions = state.sessions.filter((s) => s !== session);
    persist();
    return new Response(null, { status: 204 });
  }
  const admin = account.role === "ADMIN";
  const personal = account.role === "EMPLOYEE";
  const access = { fullOkr: !personal, powerBi: !personal, orgCurrentObjectives: !personal, departmentIds: personal ? [units[1].id] : [] };
  if (name === "portal_memberships") {
    if (url.searchParams.get("organization_id") !== "eq." + org || url.searchParams.get("user_id") !== "eq." + account.user_id) return fail(403, "42501");
    return json({ role: account.role, person_id: account.person_id });
  }
  if (path === "/functions/v1/rassan-mail-settings" && admin && body.action === "read") return json({ settings: null, passwordConfigured: false, revision: null, verifiedAt: null, enabled: false });
  if (path.startsWith("/functions/")) return fail(503, "provider_disabled_for_review");
  if (path.startsWith("/rest/v1/rpc/")) {
    if (body.p_org !== org) return fail(403, "42501");
    if (name === "rassan_access_context") return json(access);
    if (name === "rassan_session_scope") return json(authorizationScope({
      user: { role: account.role, personId: account.person_id ?? void 0 },
      authorization: access,
      assignments: state.tables.assignments,
      nodes: visible("process_nodes", personal),
      kpis: visible("kpis", personal),
      kpiOrgLinks: visible("kpi_org_links", personal),
      responsibilities: [...visible("raci_rows", personal), ...visible("authority_rows", personal)]
    }));
    if (name === "rassan_okr_portfolio") return json({ revision: String(state.revision), portfolio: state.portfolio });
    if (name === "rassan_kpi_series") return json(state.measurements.filter((row) => !personal || row.kpi_id === kpis[0].id));
    if (!admin) return fail(403, "42501");
    if (name === "rassan_account_directory") return json(state.accounts);
    if (name === "rassan_change_account_access") {
      const target = state.accounts.find((a) => a.user_id === body.p_user);
      if (!target || target.role === "ADMIN" || !["activate", "deactivate", "revoke"].includes(body.p_action)) return fail(403, "42501");
      if (body.p_action !== "revoke") target.active = body.p_action === "activate";
      if (body.p_action !== "activate") state.sessions = state.sessions.filter((s) => s.user.id !== target.user_id);
      persist();
      return json(null);
    }
    if (name === "rassan_save_okr") return updatePortfolio(body);
    if (name === "rassan_register_kpi_value") {
      if (!state.tables.kpis.some((kpi) => kpi.id === body.p_kpi) || !Number.isFinite(body.p_value) || !/^\d{4}-\d{2}-\d{2}$/.test(body.p_date)) return fail(400, "22023");
      if (!state.measurements.some((row) => row.measurement_id === body.p_request)) state.measurements.push({
        measurement_id: body.p_request,
        kpi_id: body.p_kpi,
        period_start: body.p_date,
        period_end: body.p_date,
        actual_value: body.p_value,
        note: body.p_note,
        created_at: (/* @__PURE__ */ new Date()).toISOString()
      });
      persist();
      return json(body.p_request);
    }
    return fail(501, "operation_not_simulated");
  }
  if (!path.startsWith("/rest/v1/") || !Object.hasOwn(state.tables, name)) return fail(404, "unknown_review_endpoint");
  const rows = state.tables[name];
  let result = filtered(visible(name, personal), url);
  if (req.method !== "GET") {
    if (!admin || !writableTables.has(name)) return fail(403, "42501");
    if (req.method === "POST" && body.organization_id === org) {
      const unique = url.searchParams.get("on_conflict")?.split(",").filter((key) => key !== "organization_id");
      const current = unique?.length && rows.find((row2) => unique.every((key) => row2[key] === body[key]));
      const row = current ? Object.assign(current, body) : { id: crypto.randomUUID(), ...body };
      if (!current) rows.push(row);
      result = [row];
    } else if (["PATCH", "DELETE"].includes(req.method) && (name === "organizations" && url.searchParams.get("id") === "eq." + org || url.searchParams.get("organization_id") === "eq." + org && (url.searchParams.has("id") || url.searchParams.has("process_id")))) {
      if (req.method === "PATCH") result.forEach((row) => Object.assign(row, body));
      else state.tables[name] = rows.filter((row) => !result.includes(row));
    } else return fail(400, "unscoped_review_write");
    persist();
  }
  return json(req.headers.get("accept")?.includes("vnd.pgrst.object") ? result[0] ?? null : result);
};
window.__ORGDEMO_HASH_ROUTING__ = true;
window.__PORTAL_CONFIG__ = {
  mode: "public",
  authEnabled: true,
  feedbackEnabled: false,
  passwordRecoveryEnabled: false,
  adminUrl: "#/login",
  url: fakeOrigin,
  organizationId: org,
  publishableKey: "review-local-fixture"
};
var loginNotice = new MutationObserver(() => {
  const login = document.querySelector(".login-page");
  if (!login || login.querySelector("[data-review-notice]")) return;
  const notice = document.createElement("p");
  notice.dataset.reviewNotice = "";
  notice.className = "draft-note";
  notice.textContent = "\u0628\u0627\u0632\u0628\u06CC\u0646\u06CC \u0628\u0627 \u062F\u0627\u062F\u0647\u0654 \u0633\u0627\u062E\u062A\u06AF\u06CC. \u0641\u0642\u0637 \u0627\u0632 \u062D\u0633\u0627\u0628\u200C\u0647\u0627\u06CC \u0622\u0632\u0645\u0627\u06CC\u0634\u06CC \u0627\u0633\u062A\u0641\u0627\u062F\u0647 \u06A9\u0646\u06CC\u062F.";
  login.querySelector(".settings-panel")?.prepend(notice);
  login.querySelector("form")?.setAttribute("autocomplete", "off");
});
loginNotice.observe(document.getElementById("app"), { childList: true, subtree: true });
var entry = document.querySelector("meta[name=review-entry]").content;
void import(new URL(entry, location.href));
