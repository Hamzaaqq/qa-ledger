#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { compare, markdown, summarize, validate } from '../src/ledger.mjs';
import { evaluateGate, junit, record, startRun } from '../src/workflow.mjs';

const usage = `Usage:
  qa-ledger start PLAN.json
  qa-ledger record RUN.json CASE_ID STATUS [--expected TEXT] [--actual TEXT] [--evidence TEXT]
  qa-ledger validate RUN.json
  qa-ledger report RUN.json [--json | --junit]
  qa-ledger compare BASELINE.json CURRENT.json
  qa-ledger gate CURRENT.json [BASELINE.json] [--policy POLICY.json]
`;

async function load(path, transform = value => value) {
  try {
    const content = await readFile(path, 'utf8');
    return transform(JSON.parse(content.replace(/^\uFEFF/, '')));
  } catch (error) {
    throw new Error(`${path}: ${error.message}`);
  }
}

function json(data) {
  console.log(JSON.stringify(data, null, 2));
}

const commandOptions = {
  record: { expected: { type: 'string' }, actual: { type: 'string' }, evidence: { type: 'string' } },
  report: { json: { type: 'boolean' }, junit: { type: 'boolean' } },
  gate: { policy: { type: 'string' } }
};

const arities = { start: [1], record: [3], validate: [1], report: [1], compare: [2], gate: [1, 2] };

async function main([command, ...args]) {
  if ((!command || command === '--help') && !args.length) {
    process.stdout.write(usage);
    return 0;
  }
  if (!Object.hasOwn(arities, command)) throw new Error(usage.trim());
  const { values, positionals } = parseArgs({
    args, options: Object.hasOwn(commandOptions, command) ? commandOptions[command] : {},
    allowPositionals: true
  });
  if (!arities[command].includes(positionals.length)) throw new Error(usage.trim());
  const [first, second, third] = positionals;

  switch (command) {
    case 'start':
      json(await load(first, startRun));
      break;
    case 'record':
      json(record(await load(first, validate), second, { ...values, status: third }));
      break;
    case 'validate': {
      const run = await load(first, validate);
      console.log(`Validated ${run.cases.length} cases`);
      break;
    }
    case 'report': {
      if (values.json && values.junit) throw new Error('Choose one report format');
      const run = await load(first, validate);
      if (values.json) json({ summary: summarize(run), ...run });
      else process.stdout.write(values.junit ? junit(run) : markdown(run));
      break;
    }
    case 'compare':
      json(compare(await load(first, validate), await load(second, validate)));
      break;
    case 'gate': {
      const current = await load(first, validate);
      const baseline = second ? await load(second, validate) : null;
      const policy = values.policy !== undefined ? await load(values.policy) : undefined;
      const result = evaluateGate(current, baseline, policy);
      json(result);
      return result.passed ? 0 : 2;
    }
  }
  return 0;
}

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
