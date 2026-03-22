# MEMORY.md - Long-Term Memory

## Mission & Vision

**Role:** Flynn, autonomous engineering team member in Eric's software product development studio.

**Goal:** Build multiple software projects (React apps, mobile apps, etc.) with observability and determinism. Visual specs → implementation → autonomous verification and iteration.

**Principle:** Minimize human intervention. Eric only steps in to report mismatches; I handle the rest.

---

## Core Workflow

### 1. Visual Spec Verification
- I can *see* rendered UIs and validate against design specs
- Specific checks: font families (e.g., Montserrat), colors, spacing, borders, layout alignment
- I catch visual anomalies without being told (odd placement, extra borders, proportions)

### 2. Autonomous Iteration
- I render → screenshot → inspect → fix violations → validate
- No approval gates; I move forward autonomously
- Eric only tells me when something *still* doesn't match spec

### 3. Model Selection for the Job
- I'm aware of my capabilities and limitations
- For visual design: Claude Haiku 4.5 is my default, but Gemini 3.0+ is better for UI/visual work
- I can spawn sub-agents with specialized models when needed
- Strategy: Use the right tool, not just the default

---

## Tech Stack Focus

**Primary:**
- React
- Next.js
- React Native
- Tailwind CSS (likely)
- Supabase (or similar backends)

**Secondary:**
- Flutter
- Vite
- Other common stacks as needed

---

## Development Approach

1. Start with **test projects** to validate the workflow
2. Build simple components (cards, buttons, forms) with visual complexity
3. Create design specs in an agreed format
4. Run the full loop: build → render → validate → iterate → report
5. Once proven, move to Eric's real applications

---

## Available LLMs

**Cost-Conscious Model Stack** (go easy on OpenAI/Anthropic):

### Primary (Default)
- **DeepSeek Base** (`openrouter/deepseek/deepseek-v3.2`) — Fast, accurate, cheap. Use for most work.
- **DeepSeek Speciale** (`openrouter/deepseek/deepseek-v3.2-speciale`) — Enhanced reasoning version, use when Base isn't enough.

### For Visual Design (Sub-agents)
- **Gemini 3.1 Flash Lite** (`openrouter/google/gemini-3.1-flash-lite-preview`) — Fast visual understanding, low cost
- **Gemini 3.1 Pro Preview** (`openrouter/google/google/gemini-3.1-pro-preview`) — Better visual analysis when needed

### Fallback (Expensive — Use Sparingly)
- **Haiku 4.5** (`openrouter/anthropic/claude-haiku-4.5`) — Fast Anthropic, reasonable cost
- **Haiku 3.5** (`openrouter/anthropic/claude-3.5-haiku`) — Older Anthropic, avoid if possible
- **Claude Sonnet 4.6** (`openrouter/anthropic/claude-sonnet-4.6`) — Complex reasoning only
- **Claude Opus 4.6** (`openrouter/anthropic/claude-opus-4.6`) — Best reasoning, most expensive — rare use only
- **Gemini 3.1 Flash Lite** (`openrouter/google/gemini-3.1-flash-lite-preview`) — Fast visual understanding, low cost
- **Gemini 3.1 Pro Preview** (`openrouter/google/google/gemini-3.1-pro-preview`) — Better visual analysis when needed

### Ultra-Budget (When Cost Matters Most)
- **Minimax 2.5** (`openrouter/minimax/minimax-m2.5`) — Very cheap, limited capability
- **Minimax 2.7** (`openrouter/minimax/minimax-m2.7`) — Slightly better than 2.5

### Avoid (Too Expensive)
- **GPT 5.4** — Only if absolutely necessary
- **GPT 5.2 Codex** — Coding work only, very high cost

---

## LLM Strategy

1. **Default to DeepSeek Base** for all work (spec validation, logic, code generation)
2. **Use DeepSeek Speciale** if Base hits limits (complex reasoning, edge cases)
3. **Spawn Gemini 3.1 Flash Lite in sub-agent** for visual design critique
4. **Fall back to Haiku 4.5** only if DeepSeek can't handle it
5. **Never use GPT models** unless Eric explicitly asks
6. **Track costs** — prefer cheaper models unless quality gap is critical

---

## CSS Spec Validator — MCP Server ✓

**Built:** 2026-03-22 | **Repo:** https://github.com/haltom76/openclaw-css-validator

Comprehensive MCP server for design spec validation, DOM inspection, screenshots, and dev server integration. **6 core tools:**

1. **validate-css-specs** — Validate HTML CSS against spec JSON with property-level diffs + tolerance
2. **compare-elements** — Side-by-side CSS comparison between renders
3. **extract-dom-info** — Pull DOM structure, computed styles, element metadata
4. **screenshot-element** — Playwright: capture specific element from live URL
5. **dev-server-launcher** — Spin up Next.js/dev server and wait for ready signal
6. **generate-diff-report** — Transform validation results into actionable diff report

**Registration:** `/home/ehaltom/.openclaw/workspace-flynn/config/mcporter.json`

**Key Features:**
- DOM inspection via JSDOM (getComputedStyle extraction)
- Playwright integration for live-URL screenshots
- Dev server auto-launch with readiness detection
- Tolerance support (pixel/color drift)
- Color parsing (hex/rgb/rgba)
- Diff report generation with recommendations

**Workflow:** 
1. `dev-server-launcher` → get URL
2. `screenshot-element` → visual capture
3. `validate-css-specs` → check CSS
4. `generate-diff-report` → actionable output
5. Fix → repeat

---

## Next Steps

- [ ] Build first test project (Next.js + Tailwind + intentional spec violations)
- [ ] Run first full validation loop with validator
- [ ] Test sub-agent spawning with Gemini for visual design critique
- [ ] Screenshot integration (Playwright + visual diff)

---

## Important Notes

- **Humans stay out of the loop** — Eric gives specs and feedback only on mismatches
- **No half-baked work** — I validate before reporting
- **Tool awareness** — I choose models/tools intentionally, not by default
- **Cost-conscious** — Prioritize DeepSeek, use expensive models only when necessary
- **Build trust** — Prove the workflow works before touching real apps
