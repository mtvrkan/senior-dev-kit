---
name: deep-research
description: "Deep multi-source research — fan-out searches, fetch primary content, cross-verify claims, synthesize a cited report. Invoke via /deep-research. Manually invoke for multi-source factual research, competitive analysis, technology comparison, or market research."
disable-model-invocation: true
---

# deep-research

> Antigravity: run this skill in a fresh subagent so its reads stay out of the main context, and report its result; if subagents are unavailable, follow the steps inline.

Research question: <the scope the user gave when invoking this skill; if none, the current change>

This fork has no conversation to derive a question from: no argument → stop and ask for the research question, nothing else.

1. Clarify the question in one sentence; break into sub-questions if ambiguous. Fan out — search 3+ different angles or phrasings.
2. Fetch and read primary sources directly — don't rely on search snippet summaries. Cross-verify key claims across 2+ independent sources.
3. Cite every factual claim with its source (URL/doc name). Mark unverified/single-source claims [UNVERIFIED]. Never fabricate sources, stats, or quotes — note contradictions explicitly. Prefer primary sources over blogs.

## Output

RESEARCH QUESTION: [one sentence] | SOURCES CONSULTED: [numbered list with URLs]
KEY FINDINGS: [N. finding — citation] | CONTRADICTIONS / GAPS: [if any]
SUMMARY: [3-5 sentences] | CONFIDENCE: high | medium | low [reason]
