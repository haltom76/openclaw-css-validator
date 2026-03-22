# CSS Spec Validator — MCP Server

Validate rendered HTML CSS against design specification JSON. Compare element properties, enforce constraints, and catch visual spec violations.

## Features

- **validate-css-specs** — Validate HTML against spec JSON with detailed property-by-property diffs
- **compare-elements** — Side-by-side CSS comparison between two HTML renders
- **Tolerance support** — Allow pixel/color drift (e.g., ±2px font size, ±10 color delta)
- **Color parsing** — Handles hex, rgb, rgba formats

## Quick Start

### Install

```bash
npm install
```

### Run

```bash
npm start
```

The server will start on stdio (ready for mcporter/MCP client).

### Example: Validate CSS Specs

```json
{
  "tool": "validate-css-specs",
  "arguments": {
    "html": "<div class=\"card\"><h2>Title</h2></div>",
    "spec": {
      ".card": {
        "font-size": "16px",
        "color": "#000000"
      },
      ".card h2": {
        "font-size": "24px",
        "font-weight": "bold"
      }
    },
    "tolerance": {
      "font-size": { "pixels": 2 },
      "color": { "colorDelta": 10 }
    }
  }
}
```

**Response:**

```json
{
  "timestamp": "2026-03-22T22:10:00.000Z",
  "totalChecks": 3,
  "passed": 3,
  "failed": 0,
  "violations": [],
  "summary": {
    "passRate": "100.0%",
    "status": "PASS"
  }
}
```

### Example: Compare Elements

```json
{
  "tool": "compare-elements",
  "arguments": {
    "html1": "<div class=\"button\">Click me</div>",
    "html2": "<div class=\"button\">Click me</div>",
    "selectors": [".button"]
  }
}
```

## Integration with mcporter

Register in `~/.config/mcporter/config.json`:

```json
{
  "servers": {
    "css-validator": {
      "command": "node",
      "args": ["/path/to/css-spec-validator/server.js"]
    }
  }
}
```

Then call:

```bash
mcporter call css-validator.validate-css-specs html='<div>...</div>' spec='{"div": {"font-size": "16px"}}'
```

## Development

Watch mode:

```bash
npm run dev
```

## Architecture

- **JSDOM** — Parses HTML and computes CSS properties (no browser needed)
- **MCP SDK** — Exposes tools as standard MCP resources
- **Tolerance engine** — Pixel/color comparison with configurable drift

## Limitations

- JSDOM uses a simplified CSS engine (no full browser rendering)
- Complex CSS (animations, media queries, custom properties) may not compute correctly
- For pixel-perfect validation, use Puppeteer screenshots + visual diff (TODO)
