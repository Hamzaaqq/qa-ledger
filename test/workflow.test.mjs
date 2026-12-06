import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { evaluateGate, junit, record, startRun } from '../src/workflow.mjs';

const plan = { name: 'Checkout & delivery', cases: [
  { id: 'A', title: 'Add "item"', expected: 'Item appears' },
  { id: 'B', title: 'Select delivery' }
] };

test('starts a run and records an outcome without mutating its input', () => {
  const original = startRun(plan);
  const updated = record(original, 'A', { status: 'fail', actual: 'Item missing', evidence: 'step.png' });
  assert.equal(original.cases[0].status, 'skip');
  assert.equal(updated.cases[0].expected, 'Item appears');
  assert.equal(updated.cases[0].status, 'fail');
  assert.throws(() => record(updated, 'B', { status: 'fail' }), /expected and actual/);
  assert.throws(() => record(updated, 'missing', { status: 'pass' }), /Unknown case ID/);
});

test('clears prior results when recording a new result for a case', () => {
  const failed = record(startRun(plan), 'A', { status: 'fail', actual: 'Missing', evidence: 'old.png' });
  const rerun = record(failed, 'A', { status: 'pass' });
  assert.deepEqual(rerun.cases[0], { id: 'A', title: 'Add "item"', status: 'pass', expected: 'Item appears' });
});

test('enforces policy boundaries and rejects mistyped policy keys', () => {
  const run = record(startRun(plan), 'A', { status: 'fail', actual: 'Item missing' });
  assert.equal(evaluateGate(run, null).passed, false);
  assert.equal(evaluateGate(run, null, { minCoverage: 0.5, maxFailures: 1 }).passed, true);
  assert.equal(evaluateGate(run, null, { minCoverage: 0.51, maxFailures: 1 }).passed, false);
  assert.throws(() => evaluateGate(run, null, { maxFailure: 1 }), /Unknown policy/);
  assert.throws(() => evaluateGate(run, null, { minCoverage: '0.5' }), /Invalid value/);
  assert.throws(() => evaluateGate(run, null, null), /JSON object/);
});

test('applies regression and removal limits with a baseline', () => {
  const baseline = record(startRun(plan), 'A', { status: 'pass' });
  const current = record({ ...baseline, cases: [baseline.cases[0]] }, 'A', { status: 'fail', actual: 'Missing' });
  const rejected = evaluateGate(current, baseline, { maxFailures: 1 });
  assert.equal(rejected.reasons.length, 2);
  assert.equal(evaluateGate(current, baseline, { maxFailures: 1, maxRegressions: 1, maxRemoved: 1 }).passed, true);
});

test('exports XML-safe JUnit and identifies skipped and failed checks', () => {
  const run = record(startRun(plan), 'A', { status: 'fail', actual: '<none>\u0000', evidence: 'a&b' });
  const xml = junit(run);
  assert.match(xml, /Checkout &amp; delivery/);
  assert.match(xml, /tests="2" failures="1" errors="0" skipped="1"/);
  assert.match(xml, /Add &quot;item&quot;/);
  assert.match(xml, /&lt;none&gt;�/);
  assert.match(xml, /<skipped message="skip"\/>/);
  assert.match(xml, /<system-out>a&amp;b<\/system-out>/);
});

test('CLI exposes the plan, policy and JUnit workflows', () => {
  const cwd = fileURLToPath(new URL('../', import.meta.url));
  const cli = (...args) => spawnSync(process.execPath, ['bin/qa-ledger.mjs', ...args], { cwd, encoding: 'utf8' });
  const started = cli('start', 'examples/checkout-plan.json');
  assert.equal(started.status, 0, started.stderr);
  assert.equal(JSON.parse(started.stdout).cases[0].status, 'skip');
  const recorded = cli('record', 'examples/baseline.json', 'CART-01', 'fail', '--actual', 'Missing');
  assert.equal(recorded.status, 0, recorded.stderr);
  assert.equal(JSON.parse(recorded.stdout).cases[1].status, 'fail');
  assert.equal(cli('gate', '--policy', 'examples/release-policy.json', '--', 'examples/baseline.json').status, 0);
  assert.match(cli('report', 'examples/current.json', '--junit').stdout, /<testsuite/);
  assert.equal(cli('report', 'examples/current.json', '--json', '--junit').status, 1);
});
