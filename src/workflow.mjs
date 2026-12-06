import { compare, summarize, validate } from './ledger.mjs';

export function startRun(plan) {
  if (!plan || !Array.isArray(plan.cases)) throw new Error('Expected a plan with a cases array');
  return validate({
    name: plan.name,
    cases: plan.cases.map(item => ({
      id: item?.id,
      title: item?.title,
      expected: item?.expected,
      status: 'skip'
    }))
  });
}

export function record(run, id, patch) {
  if (!run.cases.some(item => item.id === id)) throw new Error(`Unknown case ID: ${id}`);
  return validate({
    ...run,
    cases: run.cases.map(item => item.id === id ? {
      id: item.id,
      title: item.title,
      expected: patch.expected ?? item.expected,
      status: patch.status,
      actual: patch.actual,
      evidence: patch.evidence
    } : item)
  });
}

const defaults = {
  minCoverage: 0,
  maxFailures: 0,
  maxBlocked: 0,
  maxRegressions: 0,
  maxRemoved: 0
};

export function evaluateGate(current, baseline, options = {}) {
  if (!options || typeof options !== 'object' || Array.isArray(options)) {
    throw new Error('Policy must be a JSON object');
  }
  for (const [key, value] of Object.entries(options)) {
    if (!Object.hasOwn(defaults, key)) throw new Error(`Unknown policy field: ${key}`);
    const valid = key === 'minCoverage'
      ? Number.isFinite(value) && value >= 0 && value <= 1
      : Number.isSafeInteger(value) && value >= 0;
    if (!valid) throw new Error(`Invalid value for policy field: ${key}`);
  }

  const policy = { ...defaults, ...options };
  const summary = summarize(current);
  const delta = baseline ? compare(baseline, current) : null;
  const reasons = [];
  if (!summary.total) reasons.push('The run contains no checks');
  if (summary.fail > policy.maxFailures) reasons.push(`${summary.fail} failed checks`);
  if (summary.blocked > policy.maxBlocked) reasons.push(`${summary.blocked} blocked checks`);
  if (summary.total && !summary.coverage) reasons.push('No checks were executed');
  if (summary.coverage !== null && summary.coverage < policy.minCoverage) {
    reasons.push(`Execution coverage is below ${policy.minCoverage * 100}%`);
  }
  if (delta?.regressions.length > policy.maxRegressions) {
    reasons.push(`${delta.regressions.length} checks lost passing status`);
  }
  if (delta?.removed.length > policy.maxRemoved) {
    reasons.push(`${delta.removed.length} baseline checks are missing`);
  }
  return { passed: !reasons.length, reasons, summary, delta };
}

function escapeXml(value) {
  // Replace code points XML 1.0 cannot represent, including lone surrogates.
  return value.replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '\uFFFD')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
    .replaceAll('\r', '&#13;')
    .replaceAll('\n', '&#10;')
    .replaceAll('\t', '&#9;');
}

export function junit(run) {
  const stats = summarize(run);
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<testsuite name="${escapeXml(run.name)}" tests="${stats.total}" failures="${stats.fail}" errors="0" skipped="${stats.blocked + stats.skip}">`
  ];
  for (const item of run.cases) {
    lines.push(`  <testcase classname="${escapeXml(run.name)}" name="${escapeXml(`${item.id}: ${item.title}`)}">`);
    if (item.status === 'fail') {
      lines.push(`    <failure message="${escapeXml(item.actual)}">Expected: ${escapeXml(item.expected)}</failure>`);
    }
    if (item.status === 'blocked' || item.status === 'skip') {
      lines.push(`    <skipped message="${item.status}"/>`);
    }
    if (item.evidence) lines.push(`    <system-out>${escapeXml(item.evidence)}</system-out>`);
    lines.push('  </testcase>');
  }
  return [...lines, '</testsuite>', ''].join('\n');
}
