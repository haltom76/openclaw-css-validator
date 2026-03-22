# CSS Spec Validator — MCP Server

Comprehensive design spec validation toolkit. Validate rendered HTML CSS, extract DOM info, screenshot elements, launch dev servers, and generate comparison reports.

## Features

### Core Tools

1. **validate-css-specs** — Validate HTML CSS against spec JSON with detailed diffs + tolerance
2. **compare-elements** — Side-by-side CSS comparison between renders
3. **extract-dom-info** — Pull computed styles, DOM structure, element metadata
4. **screenshot-element** — Playwright-based screenshots of live URLs
5. **dev-server-launcher** — Auto-launch Next.js/dev server with readiness detection
6. **generate-diff-report** — Transform validation results into actionable reports

### Capabilities

- DOM inspection via JSDOM (getComputedStyle extraction)
- Playwright integration for live page screenshots
- Tolerance support (pixel/color drift)
- Color parsing (hex, rgb, rgba)
- Diff report generation with recommendations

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
