/* Run manually in the authorized Rassan tab after reading the inventory guide. */
(() => {
  const expectedOrigin = window.prompt('Enter the approved Rassan origin (scheme, host and port if present).')?.trim();
  if (window.top !== window || !expectedOrigin || window.location.origin !== expectedOrigin) {
    window.alert('Export stopped. Select the main tab at the approved Rassan origin.');
    return;
  }
  const organizationId = window.prompt('Enter the existing Rassan organization ID from the operator run log.')?.trim();
  if (!organizationId || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(organizationId)) {
    window.alert('Export stopped. An exact organization ID is required.');
    return;
  }
  const profileLabel = window.prompt('Enter a non-identifying profile label, such as editor-1.')?.trim();
  if (!profileLabel || !/^[a-z0-9_-]{1,32}$/i.test(profileLabel)) {
    window.alert('Export stopped. Use a short non-identifying profile label.');
    return;
  }
  const prefixes = [
    'nama-kpi-monitoring-v1:',
    'nama-okr-workspace-v1:',
    'nama-process-relations-demo-v1:',
  ];
  const entries = [];
  const missingPrefixes = [];
  try {
    for (const prefix of prefixes) {
      const key = prefix + organizationId;
      const valueJson = window.localStorage.getItem(key);
      if (valueJson === null) missingPrefixes.push(prefix);
      else entries.push({key, valueJson});
    }
  } catch {
    window.alert('Export stopped. Browser storage could not be read.');
    return;
  }
  const bundle = {
    format: 'rassan-browser-export-v1',
    organizationId,
    origin: expectedOrigin,
    profileLabel,
    exportedAt: new Date().toISOString(),
    entries,
    missingPrefixes,
  };
  const blob = new Blob([JSON.stringify(bundle, null, 2)], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'rassan-browser-' + profileLabel + '.json';
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
})();
