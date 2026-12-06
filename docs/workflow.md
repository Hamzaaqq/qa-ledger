# A manual QA workflow

## Prepare your run

A plan is a JSON file with a name and a list of cases. Each case has a unique ID, a title, and optional expected results. See [the checkout plan](../examples/checkout-plan.json).

```sh
node bin/qa-ledger.mjs start examples/checkout-plan.json > run.json
```

Each case starts as skipped. Record your results into a new file. Repeat with the newest file as input. Once reviewed, you can rename your latest file to `run.json`.

```sh
node bin/qa-ledger.mjs record run.json NAV-01 pass > run-next.json
node bin/qa-ledger.mjs record run-next.json CART-01 fail --actual "Cart is empty" --evidence cart.webm > run-final.json
```

Recording retains the expected result unless you provide a replacement with `--expected`. It replaces prior actual and evidence values with the values supplied for the new result. Choose a different destination file to avoid shell redirection truncating your source. In PowerShell, use version 7 with UTF-8 output.

## Report and gate

```sh
node bin/qa-ledger.mjs report run-final.json --junit > junit.xml
node bin/qa-ledger.mjs gate run-final.json examples/baseline.json --policy examples/release-policy.json
```

JUnit represents blocked and skipped checks as skipped, with the original status shown in the skip message. The JSON and Markdown reports keep those statuses distinct.

| Policy field | Default | Meaning |
| --- | --- | --- |
| `minCoverage` | 0 | Minimum share of planned cases executed, from 0 to 1 |
| `maxFailures` | 0 | Maximum failed cases |
| `maxBlocked` | 0 | Maximum blocked cases |
| `maxRegressions` | 0 | Maximum previously passing cases that no longer pass |
| `maxRemoved` | 0 | Maximum baseline IDs absent from the current run |

Maximums must be non-negative integers. The gate always requires at least one executed case. Baseline rules apply when a baseline file is supplied.

## GitHub Actions

Store your test results in your repository and create a caller workflow such as `.github/workflows/qa.yml`.

```yaml
name: Manual QA
on:
  pull_request:
permissions:
  contents: read
jobs:
  gate:
    uses: Hamzaaqq/qa-ledger/.github/workflows/release-gate.yml@v1.1.0
    with:
      run-file: qa/current.json
      baseline-file: qa/baseline.json
      policy-file: qa/policy.json
```

Only `run-file` is required. Paths are relative to the root of the calling repository.
