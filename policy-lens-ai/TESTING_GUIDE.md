# PolicyLens AI - Comprehensive Testing Guide

## Overview

This guide provides a structured testing plan to validate all 7 agents and the complete multi-agent workflow with your real policy PDF.

## Test Structure

**Total Queries: 12** (organized by agent and workflow)

---

## Phase 1: Individual Agent Testing (6 queries)

### Query 1: Policy Explanation Agent
**Purpose:** Test term explanation functionality

**Query:**
```
"What does 'deductible' mean in my policy?"
```

**Expected Behavior:**
- Runs: PolicyExplanationAgent only
- Output: SUMMARY (≤100 words) + DETAILED EXPLANATION
- Should define the term clearly using policy context

---

### Query 2: Coverage Analysis Agent (Simple)
** purpose:** Test basic coverage analysis

**Query:**
```
"What is covered under my policy?"
```

**Expected Behavior:**
- Runs: CoverageAnalysisAgent only
- Output: "What Is Covered" + "What Is Not Covered" sections
- Lists covered items with conditions

---

### Query 3: Coverage Analysis Agent (With Terms)
**Purpose:** Test intelligent chaining (PolicyExplanation → CoverageAnalysis)

**Query:**
```
"What does 'third party liability' mean and is it covered?"
```

**Expected Behavior:**
- Runs: PolicyExplanationAgent → CoverageAnalysisAgent
- Output: Term definition + Coverage analysis
- Should show both sections with headers

---

### Query 4: Claim Eligibility Agent
**Purpose:** Test eligibility determination

**Query:**
```
"My car was stolen from my driveway. Can I claim?"
```

**Expected Behavior:**
- Runs: CoverageAnalysisAgent → ClaimEligibilityAgent
- Output: Coverage context + Eligibility verdict
- Verdict should be ELIGIBLE, NOT ELIGIBLE, or REQUIRES_FURTHER_INFORMATION

---

### Query 5: Claim Guidance Agent
**Purpose:** Test claim process guidance

**Query:**
```
"How do I file a claim for my stolen car?"
```

**Expected Behavior:**
- Runs: Full claim workflow (Coverage → Eligibility → Document Verification → Risk Assessment → Guidance)
- Output: Multiple sections with agent responses
- Should include numbered steps, required documents, contact reminder

---

### Query 6: Document Verification Agent (via Claim Workflow)
**Purpose:** Test document verification

**Query:**
```
"I want to file a claim. I have uploaded my insurance policy and RC book."
```

**Expected Behavior:**
- Runs: Full claim workflow
- Output: Should include "Document Verification" section
- Shows uploaded vs required documents, missing documents

---

## Phase 2: Intelligent Workflow Testing (3 queries)

### Query 7: Full Claim Workflow (Flood Damage)
**Purpose:** Test complete claim processing chain

**Query:**
```
"My truck was damaged in a flood. Can I claim and what do I need to do?"
```

**Expected Behavior:**
- Runs: CoverageAnalysis → ClaimEligibility → DocumentVerification → RiskAssessment → ClaimGuidance
- Output: 5 sections with headers
- Execution plan should show all 5 agents

---

### Query 8: Partial Workflow (Already Eligible)
**Purpose:** Test workflow optimization when eligibility is known

**Steps:**
1. First query: "My car was stolen. Can I claim?" (Note the session ID)
2. Second query: "How do I file the claim?" (Use the session ID)

**Expected Behavior:**
- First query: Runs full workflow
- Second query: Skips eligibility check, runs verification + risk + guidance
- Shows memory continuity (references previous context)

---

### Query 9: Edge Case - Unrecognised Query
**Purpose:** Test fallback behavior

**Query:**
```
"What's the weather today?"
```

**Expected Behavior:**
- Runs: Falls back to PolicyExplanationAgent
- Output: Clarification message asking to rephrase
- Should not crash or show stack trace

---

## Phase 3: Memory Continuity Testing (2 queries)

### Query 10: Session-Based Follow-Up
**Purpose:** Test conversation memory

**Steps:**
1. First query: "What is my deductible?" (Note session ID)
2. Second query: "What about voluntary deductible?" (Use session ID)

**Expected Behavior:**
- Second query should reference previous conversation
- Response should be contextually aware
- Session ID should remain the same

---

### Query 11: Multi-Turn Conversation
**Purpose:** Test complex multi-turn scenario

**Steps:**
1. Query 1: "Is flood damage covered?" (Note session ID)
2. Query 2: "What documents do I need?" (Use session ID)
3. Query 3: "How long will it take to process?" (Use session ID)

**Expected Behavior:**
- Each query should build on previous context
- System should remember coverage analysis from query 1
- Should provide increasingly specific guidance

---

## Phase 4: Real-World Scenario Testing (1 query)

### Query 12: Complete Real-World Scenario
**Purpose:** Test end-to-end real-world use case

**Query:**
```
"I was driving my truck when it hit a pothole and the axle broke. The truck is now at the garage. Can I claim this under my policy, what documents do I need, and what's the process?"
```

**Expected Behavior:**
- Runs: Full claim workflow
- Output: Comprehensive response covering:
  - Coverage analysis (axle damage)
  - Eligibility determination
  - Document verification
  - Risk assessment
  - Step-by-step guidance
- Should be actionable and clear

---

## Expected Output Format

Each query should produce:

```
============================================================
              PolicyLens AI — Query
============================================================

📝 Question: [your question]

────────────────────────────────────────────────────────────
🔑 Session ID: [UUID]
   Follow-up: python main.py query "<question>" [UUID]
────────────────────────────────────────────────────────────

📚 Policy excerpts used:
Chunk 0 | Page X | Similarity: 0.XX
[text excerpt...]

────────────────────────────────────────────────────────────

✨ Answer:
────────────────────────────────────────────────────────────
[Agent response with sections if multiple agents]
────────────────────────────────────────────────────────────
```

---

## Testing Checklist

Use this checklist to track your testing:

- [ ] Query 1: Policy Explanation (deductible)
- [ ] Query 2: Coverage Analysis (what's covered)
- [ ] Query 3: Coverage with Terms (third party liability)
- [ ] Query 4: Claim Eligibility (stolen car)
- [ ] Query 5: Claim Guidance (how to file)
- [ ] Query 6: Document Verification (uploaded docs)
- [ ] Query 7: Full Workflow (flood damage)
- [ ] Query 8: Partial Workflow (session continuity)
- [ ] Query 9: Edge Case (unrecognised query)
- [ ] Query 10: Memory Continuity (follow-up)
- [ ] Query 11: Multi-Turn Conversation (3-step)
- [ ] Query 12: Real-World Scenario (axle damage)

---

## What to Look For

### ✅ Success Indicators
- All agents produce non-empty responses
- Execution plan shows correct agent chaining
- Session IDs are consistent across follow-up queries
- No stack traces or exceptions
- Responses are clear and actionable
- Multi-agent responses have proper section headers

### ❌ Failure Indicators
- Empty responses
- Stack traces in output
- Incorrect agent execution plan
- Session ID changes unexpectedly
- Responses don't match query type
- Missing section headers in multi-agent responses

---

## After Testing

Once you complete all 12 queries, you will have validated:

1. **All 7 agents** work correctly
2. **Intelligent workflow** chains agents properly
3. **Memory continuity** works across sessions
4. **Error handling** works for edge cases
5. **Real-world scenarios** produce actionable results

This comprehensive testing ensures your PolicyLens AI system is production-ready for your hackathon presentation.
