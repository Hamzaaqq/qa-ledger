# QA Ledger

QA Ledger turns manual website and app test runs into Markdown reports, compares results with a previous run, and gives CI a release decision. It runs locally with Node.js 22 or later and has no runtime dependencies.

## Try it

```sh
git clone https://github.com/Hamzaaqq/qa-ledger.git
cd qa-ledger
node bin/qa-ledger.mjs report examples/current.json
node bin/qa-ledger.mjs compare examples/baseline.json examples/current.json
node bin/qa-ledger.mjs gate examples/current.json examples/baseline.json
```

The sample compares a passing baseline with a checkout run where the cart no longer persists after refresh. The gate exits with code 2.

| Command | Output |
| --- | --- |
| `validate RUN.json` | Confirms the input follows the run format |
| `report RUN.json [--json or --junit]` | Markdown, JUnit XML, or normalized JSON and summary |
| `compare BASELINE.json CURRENT.json` | Added, removed, changed, regressed, and recovered case IDs |
| `gate CURRENT.json [BASELINE.json]` | JSON release decision and an exit code for CI |

Use the same case ID across runs. The pass rate covers executed cases. Coverage is the percentage of listed cases with a pass or fail result. Read the [run format and release policy](docs/run-format.md) for examples and edge cases.

## From test plan to release

Use the [workflow guide](docs/workflow.md) to start a run from a test plan, record individual results, publish JUnit XML, and run a configurable gate from another GitHub repository.

## Development

Run `node --test` from the repository root. The [contribution guide](CONTRIBUTING.md) covers sample data and changes to gate behavior.

MIT licensed.
