# Run format

Each JSON document has a non-empty `name` and a `cases` array. Every case has a unique, case-sensitive `id`, a `title`, and a `status`. The four statuses are `pass`, `fail`, `blocked`, and `skip`. A failed case requires `expected` and `actual` text. Any case may have optional `evidence` text, such as a filename or a ticket reference.

```json
{
  "name": "Checkout smoke test",
  "cases": [
    {
      "id": "CART-01",
      "title": "Cart persists after refresh",
      "status": "fail",
      "expected": "Cart still contains one item",
      "actual": "Cart is empty",
      "evidence": "cart-refresh.webm"
    }
  ]
}
```

Text is trimmed and unknown fields are ignored. The CLI reads local UTF-8 JSON files and writes report output to stdout. It treats evidence as text. Keep reports and evidence references free of customer data before sharing them.

## Comparison and release gate

Comparison uses case IDs. A regression is a transition from passing to any other status. A recovery is a transition to passing. New and missing IDs are reported separately.

The gate requires at least one executed case, zero failures, and zero blockers. When you supply a baseline, the gate also requires every baseline case to remain present and every previously passing case to stay passing.

| Exit code | Meaning |
| --- | --- |
| 0 | Command completed successfully or gate passed |
| 1 | Invalid arguments, input, or unreadable file |
| 2 | Gate rejected a valid run |

Coverage is executed cases divided by all cases. Pass rate is passes divided by executed cases. A ratio with a zero denominator is emitted as null in JSON and N/A in Markdown.
