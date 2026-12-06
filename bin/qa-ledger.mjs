#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { compare, markdown, summarize, validate } from '../src/ledger.mjs';

const usage = `Usage:
  qa-ledger validate RUN.json
  qa-ledger report RUN.json [--json]
  qa-ledger compare BASELINE.json CURRENT.json
  qa-ledger gate CURRENT.json [BASELINE.json]
`;

async function load(path) {
  try {
    return validate(JSON.parse(await readFile(path, 'utf8')));
  } catch (error) {
    throw new Error(`${path}: ${error.message}`);
  }
}

function json(data) {
  console.log(JSON.stringify(data, null, 2));
}

async function main([command, first, second, ...rest]) {
  if ((!command || command === '--help') && !first) {
    process.stdout.write(usage);
    return 0;
  }

  if (!first || rest.length) throw new Error(usage.trim());
  switch (command) {
    case 'validate': {
      if (second) throw new Error(usage.trim());
      const run = await load(first);
      console.log(`Validated ${run.cases.length} cases`);
      return 0;
    }
    case 'report': {
      if (second && second !== '--json') throw new Error(usage.trim());
      const run = await load(first);
      if (second) json({ summary: summarize(run), ...run });
      else process.stdout.write(markdown(run));
      return 0;
    }
    case 'compare': {
      if (!second) throw new Error(usage.trim());
      json(compare(await load(first), await load(second)));
      return 0;
    }
    case 'gate': {
      const current = await load(first);
      const summary = summarize(current);
      const delta = second ? compare(await load(second), current) : null;
      const reasons = [];
      if (!summary.total) reasons.push('The run contains no checks');
      if (summary.fail) reasons.push(`${summary.fail} failed checks`);
      if (summary.blocked) reasons.push(`${summary.blocked} blocked checks`);
      if (summary.total && !summary.coverage) reasons.push('No checks were executed');
      if (delta?.regressions.length) reasons.push(`${delta.regressions.length} checks lost passing status`);
      if (delta?.removed.length) reasons.push(`${delta.removed.length} baseline checks are missing`);
      json({ passed: !reasons.length, reasons, summary, delta });
      return reasons.length ? 2 : 0;
    }
    default:
      throw new Error(usage.trim());
  }
}

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
