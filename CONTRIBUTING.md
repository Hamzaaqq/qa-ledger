# Contributing

Use Node.js 22 or later and run `node --test` before submitting a change. For changes to the CLI, also run the affected command against a sample in [examples](examples/).

When reporting a bug, include the command, Node version, minimal sample JSON, and expected and actual output. Use synthetic data in public issues and pull requests.

When changing the input format or gate rules, update the [run format reference](docs/run-format.md) and include tests for both successful and rejected runs.
