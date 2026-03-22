#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import {
  ListToolsRequestSchema,
  CallToolRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { JSDOM } from "jsdom";
import { chromium } from "playwright";
import { spawn } from "child_process";
import { promises as fs } from "fs";
import path from "path";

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

// Tool: screenshot-element
// Screenshot a specific element from a URL using Playwright
const screenshotElement = async (args) => {
  const { url, selector, outputPath, fullPage = false } = args;

  if (!url || !selector) {
    throw new Error("Missing required fields: url, selector");
  }

  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(url, { waitUntil: "networkidle" });

    const element = await page.locator(selector).first();
    if (!element) {
      throw new Error(`Element not found: ${selector}`);
    }

    const screenshotPath = outputPath || `/tmp/screenshot-${Date.now()}.png`;
    await element.screenshot({ path: screenshotPath });

    return {
      success: true,
      path: screenshotPath,
      selector,
      timestamp: new Date().toISOString(),
    };
  } finally {
    await browser.close();
  }
};

// Tool: dev-server-launcher
// Launch a dev server (Next.js or other) and return the URL
const devServerLauncher = async (args) => {
  const { 
    projectPath, 
    command = "npm run dev", 
    port = 3000,
    timeout = 30000 
  } = args;

  if (!projectPath) {
    throw new Error("Missing required field: projectPath");
  }

  return new Promise((resolve, reject) => {
    const proc = spawn(command, [], {
      cwd: projectPath,
      shell: true,
      stdio: "pipe",
    });

    let output = "";
    const timeoutHandle = setTimeout(() => {
      proc.kill();
      reject(new Error(`Dev server timeout after ${timeout}ms`));
    }, timeout);

    proc.stdout.on("data", (data) => {
      output += data.toString();
      // Look for common "ready" signals
      if (
        output.includes("started server on") ||
        output.includes("compiled client and server successfully") ||
        output.includes("Local:") ||
        output.includes("ready - started server")
      ) {
        clearTimeout(timeoutHandle);
        resolve({
          success: true,
          url: `http://localhost:${port}`,
          pid: proc.pid,
          message: "Dev server started",
          timestamp: new Date().toISOString(),
        });
      }
    });

    proc.stderr.on("data", (data) => {
      output += data.toString();
    });

    proc.on("error", (err) => {
      clearTimeout(timeoutHandle);
      reject(err);
    });
  });
};

// Tool: extract-dom-info
// Extract DOM structure, computed styles, and element info
const extractDomInfo = async (args) => {
  const { html, selectors = [] } = args;

  if (!html) {
    throw new Error("Missing required field: html");
  }

  const dom = new JSDOM(html);
  const doc = dom.window.document;

  const results = {
    timestamp: new Date().toISOString(),
    elements: [],
  };

  const selectorsToCheck = selectors.length > 0 ? selectors : ["*"];

  for (const selector of selectorsToCheck) {
    const elements = doc.querySelectorAll(selector);

    for (let i = 0; i < elements.length; i++) {
      const el = elements[i];
      const computed = dom.window.getComputedStyle(el);

      const info = {
        index: i,
        selector,
        tag: el.tagName,
        classes: el.className,
        id: el.id,
        innerText: el.textContent?.substring(0, 100) || "",
        computedStyles: {
          display: computed.display,
          position: computed.position,
          width: computed.width,
          height: computed.height,
          fontSize: computed.fontSize,
          fontFamily: computed.fontFamily,
          color: computed.color,
          backgroundColor: computed.backgroundColor,
          padding: computed.padding,
          margin: computed.margin,
          border: computed.border,
        },
        attributes: {},
      };

      // Include data attributes
      for (const attr of el.attributes || []) {
        if (attr.name.startsWith("data-")) {
          info.attributes[attr.name] = attr.value;
        }
      }

      results.elements.push(info);
    }
  }

  return results;
};

// Tool: generate-diff-report
// Compare validation results and generate a detailed diff
const generateDiffReport = async (args) => {
  const { validationResult, focusViolations = true } = args;

  if (!validationResult) {
    throw new Error("Missing required field: validationResult");
  }

  const report = {
    timestamp: new Date().toISOString(),
    overview: {
      total: validationResult.totalChecks,
      passed: validationResult.passed,
      failed: validationResult.failed,
      passRate: validationResult.summary?.passRate || "N/A",
      status: validationResult.summary?.status || "UNKNOWN",
    },
    violations: focusViolations ? validationResult.violations : [],
    recommendations: [],
  };

  // Generate recommendations based on violations
  const violationsByProperty = {};
  for (const violation of validationResult.violations) {
    if (violation.property) {
      if (!violationsByProperty[violation.property]) {
        violationsByProperty[violation.property] = [];
      }
      violationsByProperty[violation.property].push(violation);
    }
  }

  for (const [prop, violations] of Object.entries(violationsByProperty)) {
    report.recommendations.push({
      property: prop,
      count: violations.length,
      suggestion: `Review ${prop} property across ${violations.length} element(s)`,
      examples: violations.slice(0, 2),
    });
  }

  return report;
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
      {
        name: "screenshot-element",
        description:
          "Take a screenshot of a specific element from a live URL using Playwright.",
        inputSchema: {
          type: "object",
          properties: {
            url: {
              type: "string",
              description: "Full URL of the page to screenshot",
            },
            selector: {
              type: "string",
              description: "CSS selector of the element to capture",
            },
            outputPath: {
              type: "string",
              description: "Optional path to save screenshot. Defaults to /tmp",
            },
            fullPage: {
              type: "boolean",
              description: "If true, capture entire page instead of just element",
              default: false,
            },
          },
          required: ["url", "selector"],
        },
      },
      {
        name: "dev-server-launcher",
        description:
          "Launch a dev server (Next.js, etc) and wait for it to be ready. Returns the local URL.",
        inputSchema: {
          type: "object",
          properties: {
            projectPath: {
              type: "string",
              description: "Path to project directory",
            },
            command: {
              type: "string",
              description: "Command to run (default: npm run dev)",
              default: "npm run dev",
            },
            port: {
              type: "number",
              description: "Expected port number (default: 3000)",
              default: 3000,
            },
            timeout: {
              type: "number",
              description: "Timeout in milliseconds (default: 30000)",
              default: 30000,
            },
          },
          required: ["projectPath"],
        },
      },
      {
        name: "extract-dom-info",
        description:
          "Extract DOM structure, computed styles, and element information from HTML.",
        inputSchema: {
          type: "object",
          properties: {
            html: {
              type: "string",
              description: "HTML string to analyze",
            },
            selectors: {
              type: "array",
              items: { type: "string" },
              description: "Optional CSS selectors to focus on. If empty, analyzes all elements.",
              default: [],
            },
          },
          required: ["html"],
        },
      },
      {
        name: "generate-diff-report",
        description:
          "Generate a detailed diff/comparison report from validation results.",
        inputSchema: {
          type: "object",
          properties: {
            validationResult: {
              type: "object",
              description:
                "Validation result object from validate-css-specs tool",
            },
            focusViolations: {
              type: "boolean",
              description: "Include violation details in report",
              default: true,
            },
          },
          required: ["validationResult"],
        },
      },
    ],
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const toolRequest = request.params || request;
  const { name, arguments: args } = toolRequest;

  try {
    let result;

    switch (name) {
      case "validate-css-specs":
        result = await validateCssSpecs(args);
        break;
      case "compare-elements":
        result = await compareElements(args);
        break;
      case "screenshot-element":
        result = await screenshotElement(args);
        break;
      case "dev-server-launcher":
        result = await devServerLauncher(args);
        break;
      case "extract-dom-info":
        result = await extractDomInfo(args);
        break;
      case "generate-diff-report":
        result = await generateDiffReport(args);
        break;
      default:
        return {
          content: [{ type: "text", text: `Unknown tool: ${name}` }],
          isError: true,
        };
    }

    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    };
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
