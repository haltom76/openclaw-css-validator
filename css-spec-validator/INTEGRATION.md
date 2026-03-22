# CSS Spec Validator — Integration Guide

## mcporter Configuration

The server is registered in `/home/ehaltom/.openclaw/workspace-flynn/config/mcporter.json`:

```json
{
  "servers": {
    "css-validator": {
      "command": "node",
      "args": ["/home/ehaltom/.openclaw/workspace-flynn/css-spec-validator/server.js"]
    }
  }
}
```

## Quick Usage

From any directory, call with config flag:

```bash
mcporter call css-validator.validate-css-specs \
  --config /home/ehaltom/.openclaw/workspace-flynn/config/mcporter.json \
  --args '{
    "html": "<div class=\"card\">Content</div>",
    "spec": {
      ".card": {"display": "block", "font-size": "16px"}
    }
  }' \
  --output json
```

Or set a global alias in ~/.mcporter/mcporter.json to avoid repeating the config path.

## Tools

### 1. validate-css-specs
Validate HTML render against a JSON spec with property-by-property comparison.

**Arguments:**
- `html` (string, required) — HTML to validate
- `spec` (object, required) — CSS selector → properties map
- `tolerance` (object, optional) — Tolerance thresholds per property

**Response:**
```json
{
  "timestamp": "2026-03-22T22:05:53.479Z",
  "totalChecks": 5,
  "passed": 4,
  "failed": 1,
  "violations": [
    {
      "selector": ".button",
      "property": "font-size",
      "expected": "16px",
      "actual": "14px",
      "elementOuterHTML": "..."
    }
  ],
  "summary": {
    "passRate": "80.0%",
    "status": "FAIL"
  }
}
```

### 2. compare-elements
Compare CSS properties between two HTML renders side-by-side.

**Arguments:**
- `html1` (string, required) — First render
- `html2` (string, required) — Second render
- `selectors` (array, optional) — CSS selectors to compare

**Response:**
```json
{
  "comparisons": [
    {
      "selector": ".button",
      "elementIndex": 0,
      "differences": {
        "color": {
          "html1": "rgb(0, 0, 0)",
          "html2": "rgb(255, 0, 0)"
        }
      }
    }
  ]
}
```

## Usage in Flynn Workflow

1. Build React component → render to HTML
2. Take screenshot for visual verification
3. Call `validate-css-specs` with spec JSON
4. Check `violations` array
5. If failed: fix component, iterate
6. If passed: proceed to next component

## Tolerance Example

Allow font-size drift of ±2px:

```bash
mcporter call css-validator.validate-css-specs \
  --args '{
    "html": "<h1>Heading</h1>",
    "spec": {"h1": {"font-size": "32px"}},
    "tolerance": {"font-size": {"pixels": 2}}
  }'
```

If actual is 30-34px, will pass. Outside that range, fails.

## Limitations

- JSDOM computes CSS without full browser rendering (no Chromium overhead)
- Complex CSS (animations, media queries, custom properties) may not compute correctly
- For pixel-perfect validation, use Playwright screenshots + visual diff tools
- Color tolerance uses Euclidean distance in RGB space (not perceptual)

## Future Enhancements

- [ ] Screenshot diff integration (highlight mismatched elements)
- [ ] CSS selector expansion (e.g., auto-check all elements matching pattern)
- [ ] Batch validation (validate multiple specs in one call)
- [ ] Visual report generation (HTML report with violations highlighted)
