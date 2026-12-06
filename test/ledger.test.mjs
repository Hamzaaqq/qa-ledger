import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { compare, markdown, summarize, validate } from '../src/ledger.mjs';

const run = (...cases) => validate({ name: 'Test run', cases });
const item = (id, status, other = {}) => ({ id, status, title: id, ...other });
const failure = { expected: 'Saved', actual: 'Lost' };

test('validates and normalizes case IDs', () => {
  assert.equal(run(item(' A ', 'pass')).cases[0].id, 'A');
  assert.throws(() => run(item(' A ', 'pass'), item('A', 'skip')), /Duplicate/);
  assert.throws(() => run(item('A', 'unknown')), /unknown status/);
  assert.throws(() => run(item('A', 'fail')), /expected and actual/);
  assert.throws(() => validate(null), /cases array/);
});

test('separates coverage and pass rate', () => {
  const result = summarize(run(item('A', 'pass'), item('B', 'fail', failure), item('C', 'skip')));
  assert.equal(result.coverage, 2 / 3);
  assert.equal(result.passRate, 0.5);
  assert.equal(summarize(run()).coverage, null);
  assert.equal(summarize(run(item('A', 'blocked'))).passRate, null);
});

test('compares runs by ID even when cases are reordered', () => {
  const before = run(item('A', 'pass'), item('B', 'skip'), item('C', 'pass'));
  const after = run(item('B', 'pass'), item('D', 'pass'), item('A', 'blocked'));
  const delta = compare(before, after);
  assert.deepEqual(delta.added, ['D']);
  assert.deepEqual(delta.removed, ['C']);
  assert.deepEqual(delta.regressions, [{ id: 'A', from: 'pass', to: 'blocked' }]);
  assert.deepEqual(delta.recovered, [{ id: 'B', from: 'skip', to: 'pass' }]);
});

test('escapes Markdown table delimiters, HTML, and line breaks', () => {
  const report = markdown(run(item('A|B', 'pass', { actual: '<b>\n**text**' })));
  assert.match(report, /A&#124;B/);
  assert.match(report, /&lt;b&gt;<br>&#42;&#42;text&#42;&#42;/);
});

function cli(...args) {
  return spawnSync(process.execPath, ['bin/qa-ledger.mjs', ...args], {
    cwd: fileURLToPath(new URL('../', import.meta.url)),
    encoding: 'utf8'
  });
}

test('CLI generates JSON reports from the example', () => {
  const result = cli('report', 'examples/current.json', '--json');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).summary.fail, 1);
});

test('CLI provides distinct exit codes for a passing gate, failing gate and bad input', () => {
  assert.equal(cli('gate', 'examples/baseline.json').status, 0);
  const result = cli('gate', 'examples/current.json', 'examples/baseline.json');
  assert.equal(result.status, 2, result.stderr);
  assert.equal(JSON.parse(result.stdout).delta.regressions[0].id, 'CART-01');
  assert.equal(cli('gate', 'absent.json').status, 1);
});
