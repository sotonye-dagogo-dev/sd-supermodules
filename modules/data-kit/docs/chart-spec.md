# Chart Spec Reference

The data kit uses its own JSON format `sd-chart-spec/1`. Each spec is UI-agnostic. A host renderer can draw it with SVG, canvas, or a component library. The spec carries an accessible flag and a text summary for screen readers.

## Shape

```json
{
  "format": "sd-chart-spec/1",
  "type": "bar",
  "title": "Count by region",
  "data": [
    { "label": "Lagos", "value": 2 },
    { "label": "Abuja", "value": 1 }
  ],
  "encoding": { "x": "label", "y": "value" },
  "accessible": true,
  "text_summary": "Count by region: bar chart with 2 points. Highest is Lagos at 2.0."
}
```

## Types

| Type        | Data item              | Encoding                           | Use                           |
| ----------- | ---------------------- | ---------------------------------- | ----------------------------- |
| `bar`       | `{ "label", "value" }` | `x`: `label`, `y`: `value`         | Counts or totals by category. |
| `histogram` | `{ "label", "value" }` | `x`: `label`, `y`: `value`         | Numeric distribution bins.    |
| `line`      | `{ "label", "value" }` | `x`: `label`, `y`: `value`         | Values over time.             |
| `scatter`   | `{ "x", "y" }`         | `x`: column name, `y`: column name | Correlated numeric pairs.     |

Rules:

- `format` must be `sd-chart-spec/1`.
- `title` must be a non-empty string.
- `data` must be a non-empty list.
- `accessible` must be `true`.
- `text_summary` must be a clear text description of at least 8 characters.
- `validate_chart_spec` returns a list of readable errors. It returns an empty list for a valid spec.

## Auto-suggest

`suggest_charts(profile, rows)` makes deterministic choices:

- Histogram for each numeric column with at least two values. It uses 5 bins.
- Bar by category for text and boolean columns with 2 to 25 distinct values, and for other fields that look categorical. It keeps the top 15 values sorted by count and label.
- Line over time for each numeric and date or datetime pair that has at least two date groups.
- Scatter for numeric pairs with at least 3 complete pairs and absolute Pearson correlation of 0.5 or more.

The helper builders raise `ValueError` for empty data or mismatched label and value lengths. The report renderer draws inline SVG with `role="img"` and a `<title>` for each chart. It also shows the text summary above the chart.
