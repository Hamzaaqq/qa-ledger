const statuses = ['pass', 'fail', 'blocked', 'skip'];
const required = ['id', 'title', 'status'];

function string(value, label) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`${label} must be a non-empty string`);
  }
  return value.trim();
}

export function validate(input) {
  if (!input || typeof input !== 'object' || !Array.isArray(input.cases)) {
    throw new Error('Expected an object with a cases array');
  }
  const name = string(input.name, 'Run name');
  const ids = new Set();
  const cases = input.cases.map((item, i) => {
    const label = `Case ${i + 1}`;
    if (!item || typeof item !== 'object') throw new Error(`${label} must be an object`);
    const entry = Object.fromEntries(required.map(key => [key, string(item[key], `${label} ${key}`)]));
    if (!statuses.includes(entry.status)) throw new Error(`${label} has an unknown status`);
    if (ids.has(entry.id)) throw new Error(`Duplicate case ID: ${entry.id}`);
    ids.add(entry.id);
    for (const field of ['expected', 'actual', 'evidence']) {
      if (item[field] !== undefined) entry[field] = string(item[field], `${label} ${field}`);
    }
    if (entry.status === 'fail' && (!entry.expected || !entry.actual)) {
      throw new Error(`${label} needs expected and actual results when it fails`);
    }
    return entry;
  });
  return { name, cases };
}

export function summarize(run) {
  const counts = Object.fromEntries(statuses.map(status => [status, 0]));
  for (const item of run.cases) counts[item.status]++;
  const executed = counts.pass + counts.fail;
  return {
    total: run.cases.length,
    ...counts,
    passRate: executed ? counts.pass / executed : null,
    coverage: run.cases.length ? executed / run.cases.length : null
  };
}

export function compare(baseline, current) {
  const before = new Map(baseline.cases.map(item => [item.id, item]));
  const added = [], changed = [], regressions = [], recovered = [];
  for (const item of current.cases) {
    const prior = before.get(item.id);
    if (!prior) {
      added.push(item.id);
      continue;
    }
    before.delete(item.id);
    if (prior.status === item.status) continue;
    const change = { id: item.id, from: prior.status, to: item.status };
    changed.push(change);
    if (prior.status === 'pass') regressions.push(change);
    if (item.status === 'pass') recovered.push(change);
  }
  return { added, removed: [...before.keys()], changed, regressions, recovered };
}

function cell(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replace(/[\[\]\\|`*_~!#]/g, char => `&#${char.charCodeAt(0)};`)
    .replace(/\r\n|\r|\n/g, '<br>');
}

function percent(value) {
  return value === null ? 'N/A' : `${(value * 100).toFixed(1)}%`;
}

export function markdown(run) {
  const stats = summarize(run);
  const lines = [
    `# QA report · ${cell(run.name).replaceAll('<br>', ' ')}`, '',
    `**Execution coverage** ${percent(stats.coverage)} · **Pass rate** ${percent(stats.passRate)}`,
    '',
    `Passed: ${stats.pass} · Failed: ${stats.fail} · Blocked: ${stats.blocked} · Skipped: ${stats.skip}`,
    '',
    '| ID | Check | Status | Expected | Actual | Evidence |',
    '| --- | --- | --- | --- | --- | --- |'
  ];
  for (const item of run.cases) {
    const values = ['id', 'title', 'status', 'expected', 'actual', 'evidence'];
    lines.push(`| ${values.map(key => cell(item[key])).join(' | ')} |`);
  }
  return lines.join('\n') + '\n';
}
