#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import {
  ListToolsRequestSchema,
  CallToolRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { JSDOM } from "jsdom";

const server = new Server({
  name: "css-spec-validator",
  version: "1.0.0",
}, {
  capabilities: {
    tools: {},
  },
});

// Tool: validate-css-specs
// Input: HTML string + Spec JSON
// Output: Detailed validation report
const validateCssSpecs = async (args) => {
  const { html, spec, tolerance = {} } = args;

  if (!html || !spec) {
    throw new Error("Missing required fields: html, spec");
  }

  let specObj;
  try {
    specObj = typeof spec === "string" ? JSON.parse(spec) : spec;
  } catch (e) {
    throw new Error(`Invalid spec JSON: ${e.message}`);
  }

  // Parse HTML with JSDOM
  const dom = new JSDOM(html);
  const doc = dom.window.document;

  const results = {
    timestamp: new Date().toISOString(),
    totalChecks: 0,
    passed: 0,
    failed: 0,
    violations: [],
    summary: {},
  };

  // Process each spec rule
  for (const [selector, expectedStyles] of Object.entries(specObj)) {
    const elements = doc.querySelectorAll(selector);

    if (elements.length === 0) {
      results.violations.push({
        selector,
        error: `No elements matching selector: ${selector}`,
        type: "selector-not-found",
      });
      results.failed++;
      results.totalChecks++;
      continue;
    }

    for (const element of elements) {
      const computed = dom.window.getComputedStyle(element);

      for (const [prop, expectedValue] of Object.entries(expectedStyles)) {
        results.totalChecks++;
        const actualValue = computed.getPropertyValue(prop).trim();
        const match = compareValues(
          actualValue,
          expectedValue,
          tolerance[prop] || {}
        );

        if (!match) {
          results.failed++;
          results.violations.push({
            selector,
            property: prop,
            expected: expectedValue,
            actual: actualValue,
            elementOuterHTML: element.outerHTML.substring(0, 200),
          });
        } else {
          results.passed++;
        }
      }
    }
  }

  results.summary = {
    passRate: `${((results.passed / results.totalChecks) * 100).toFixed(1)}%`,
    status: results.failed === 0 ? "PASS" : "FAIL",
  };

  return results;
};

// Helper: Compare CSS values with tolerance
const compareValues = (actual, expected, tolerance = {}) => {
  // Exact match
  if (actual === expected) {
    return true;
  }

  // Pixel tolerance (e.g., "16px" vs "18px" with tolerance 2)
  if (tolerance.pixels !== undefined) {
    const actualPx = parseFloat(actual);
    const expectedPx = parseFloat(expected);
    if (!isNaN(actualPx) && !isNaN(expectedPx)) {
      return Math.abs(actualPx - expectedPx) <= tolerance.pixels;
    }
  }

  // Color tolerance (hex/rgb)
  if (tolerance.colorDelta !== undefined) {
    const actualRgb = parseColor(actual);
    const expectedRgb = parseColor(expected);
    if (actualRgb && expectedRgb) {
      return colorDistance(actualRgb, expectedRgb) <= tolerance.colorDelta;
    }
  }

  return false;
};

// Helper: Parse color strings (hex, rgb, rgba)
const parseColor = (color) => {
  color = color.trim();

  // Handle hex
  if (color.startsWith("#")) {
    const hex = color.slice(1);
    if (hex.length === 6) {
      return {
        r: parseInt(hex.slice(0, 2), 16),
        g: parseInt(hex.slice(2, 4), 16),
        b: parseInt(hex.slice(4, 6), 16),
      };
    }
  }

  // Handle rgb/rgba
  const rgbMatch = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (rgbMatch) {
    return {
      r: parseInt(rgbMatch[1]),
      g: parseInt(rgbMatch[2]),
      b: parseInt(rgbMatch[3]),
    };
  }

  return null;
};

// Helper: Euclidean distance between two RGB colors
const colorDistance = (rgb1, rgb2) => {
  const dr = rgb1.r - rgb2.r;
  const dg = rgb1.g - rgb2.g;
  const db = rgb1.b - rgb2.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
};

// Tool: compare-elements
// Given two HTML strings, compare CSS properties element-by-element
const compareElements = async (args) => {
  const { html1, html2, selectors = [] } = args;

  if (!html1 || !html2) {
    throw new Error("Missing required fields: html1, html2");antml;
  }

  const dom1 = new JSDOM(html1);
  const dom2 = new JSDOM(html2);

  const doc1 = dom1.window.document;
  const doc2 = dom2.window.document;

  const results = {
    comparisons: [],
  };

  const selectorsToCheck = selectors.length > 0 ? selectors : ["*"];

  for (const selector of selectorsToCheck) {
    const elements1 = doc1.querySelectorAll(selector);
    const elements2 = doc2.querySelectorAll(selector);

    if (elements1.length !== elements2.length) {
      results.comparisons.push({
        selector,
        status: "element-count-mismatch",
        html1Count: elements1.length,
        html2Count: elements2.length,
      });
      continue;
    }

    for (let i = 0; i < elements1.length; i++) {
      const computed1 = dom1.window.getComputedStyle(elements1[i]);
      const computed2 = dom2.window.getComputedStyle(elements2[i]);

      const diffs = {};
      let hasDifference = false;

      const commonProps = [
        "fontSize",
        "fontFamily",
        "color",
        "backgroundColor",
        "padding",
        "margin",
        "border",
        "width",
        "height",
      ];

      for (const prop of commonProps) {
        const val1 = computed1.getPropertyValue(prop).trim();
        const val2 = computed2.getPropertyValue(prop).trim();

        if (val1 !== val2) {
          hasDifference = true;
          diffs[prop] = { html1: val1, html2: val2 };
        }
      }

      if (hasDifference) {
        results.comparisons.push({
          selector,
          elementIndex: i,
          differences: diffs,
        });
      }
    }
  }

  return results;
};

// Register tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "validate-css-specs",
        description:
          "Validate rendered HTML CSS against a JSON spec. Returns detailed pass/fail report with property-level diffs.",
        inputSchema: {
          type: "object",
          properties: {
            html: {
              type: "string",
              description: "HTML string to validate",
            },
            spec: {
              type: "object",
              description:
                'JSON spec with selectors as keys and expected CSS properties as values. Example: {"#card": {"font-size": "16px", "color": "#000"}}',
            },
            tolerance: {
              type: "object",
              description:
                'Optional tolerance settings per property. Example: {"font-size": {"pixels": 2}, "color": {"colorDelta": 10}}',
              default: {},
            },
          },
          required: ["html", "spec"],
        },
      },
      {
        name: "compare-elements",
        description:
          "Compare CSS properties between two HTML renders element-by-element.",
        inputSchema: {
          type: "object",
          properties: {
            html1: {
              type: "string",
              description: "First HTML render",
            },
            html2: {
              type: "string",
              description: "Second HTML render to compare against",
            },
            selectors: {
              type: "array",
              items: { type: "string" },
              description: "Optional CSS selectors to compare. If empty, compares all elements.",
              default: [],
            },
          },
          required: ["html1", "html2"],
        },
      },
    ],
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const toolRequest = request.params || request;
  const { name, arguments: args } = toolRequest;

  try {
    if (name === "validate-css-specs") {
      const result = await validateCssSpecs(args);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    } else if (name === "compare-elements") {
      const result = await compareElements(args);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    } else {
      return {
        content: [{ type: "text", text: `Unknown tool: ${name}` }],
        isError: true,
      };
    }
  } catch (error) {
    return {
      content: [{ type: "text", text: `Error: ${error.message}` }],
      isError: true,
    };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("CSS Spec Validator MCP Server running on stdio");
}

main().catch(console.error);
