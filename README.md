# 🤖 PolicyLens AI – Agent Documentation

## Overview

PolicyLens AI is powered by a **Multi-Agent Architecture** where each AI agent is responsible for a specialized insurance-related task. Instead of using one large prompt for every question, the system intelligently routes requests to the most appropriate agent, allowing accurate, modular, and scalable responses.

The **Orchestrator Agent** acts as the brain of the system, coordinating all specialist agents and managing workflow execution.

---

# Agent Architecture

```
                        User Query
                             │
                             ▼
                  ┌────────────────────┐
                  │ Orchestrator Agent │
                  └─────────┬──────────┘
                            │
        ┌───────────────────┼────────────────────┐
        │                   │                    │
        ▼                   ▼                    ▼
Policy Explanation   Coverage Analysis   Claim Eligibility
        │                   │                    │
        └──────────────┬────┴──────────────┐
                       ▼                   ▼
          Document Verification    Risk Assessment
                       │
                       ▼
               Claim Guidance
                       │
                       ▼
                 Final Response
```

---

# Core Agent

## 1. Orchestrator Agent

**File**
```
agents/orchestrator.py
```

### Purpose

The Orchestrator Agent is the central controller of PolicyLens AI. It receives every user query, retrieves policy context through the RAG pipeline, determines user intent, selects the required specialist agents, manages execution order, maintains conversation memory, updates shared state, and returns the final response.

### Responsibilities

- Receives all user requests
- Performs intent classification
- Retrieves relevant policy clauses
- Builds execution plan
- Calls specialist agents
- Chains multiple agents together
- Collects outputs
- Maintains conversation memory
- Updates shared state
- Handles failures gracefully

### Example

**User Query**

> My car was damaged in a flood. Can I claim insurance?

Execution:

```
Orchestrator
      │
      ├── Coverage Analysis
      ├── Claim Eligibility
      ├── Document Verification
      ├── Risk Assessment
      └── Claim Guidance
```

---

# Specialist Agents

---

## 2. Policy Explanation Agent

**File**

```
agents/policy_explanation.py
```

### Purpose

Explains difficult insurance terminology and policy clauses in simple language.

### Responsibilities

- Simplify legal terminology
- Explain policy conditions
- Explain deductibles
- Explain premiums
- Explain exclusions
- Generate easy-to-understand summaries

### Input

- User question
- Retrieved policy clauses
- Conversation context

### Output

```
Summary

Detailed Explanation

Important Notes
```

### Example Questions

- What is deductible?
- Explain co-payment.
- What does waiting period mean?

---

## 3. Coverage Analysis Agent

**File**

```
agents/coverage_analysis.py
```

### Purpose

Determines whether a policy covers a specific incident.

### Responsibilities

- Analyze coverage clauses
- Identify exclusions
- Compare user incident with policy
- Explain coverage limitations
- Provide clear coverage decision

### Output

```
Coverage Status

Covered

Partially Covered

Not Covered

Reason

Supporting Policy Clause
```

### Example Questions

- Is flood damage covered?
- Does insurance cover theft?
- Is engine damage included?

---

## 4. Claim Eligibility Agent

**File**

```
agents/claim_eligibility.py
```

### Purpose

Determines whether the user can successfully file a claim based on the policy.

### Responsibilities

- Evaluate claim eligibility
- Analyze policy conditions
- Check exclusions
- Verify claim requirements
- Explain reasoning

### Output

```
Eligible

Possibly Eligible

Not Eligible

Reason

Conditions
```

### Example Questions

- Can I file a claim?
- Is my accident eligible?
- Can I claim after natural disaster?

---

## 5. Claim Guidance Agent

**File**

```
agents/claim_guidance.py
```

### Purpose

Provides step-by-step claim filing guidance.

### Responsibilities

- Explain claim process
- Recommend next actions
- List required documents
- Explain timelines
- Suggest best practices
- Add legal disclaimers

### Output

```
Step 1

Step 2

Step 3

Documents Required

Important Notes
```

### Example Questions

- How do I file a claim?
- What should I do after an accident?
- How long does claim processing take?

---

## 6. Document Verification Agent

**File**

```
agents/document_verification.py
```

### Purpose

Checks whether all required claim documents are available.

### Responsibilities

- Verify uploaded documents
- Detect missing documents
- Detect duplicate files
- Validate completeness
- Generate verification report
- Update shared state

### Output

```
Verified Documents

Missing Documents

Invalid Documents

Recommendation
```

### Example Questions

- Are my documents complete?
- What documents are missing?
- Can I submit these files?

---

## 7. Risk Assessment Agent

**File**

```
agents/risk_assessment.py
```

### Purpose

Analyzes potential risks that may delay or reject an insurance claim.

### Responsibilities

- Evaluate claim risk
- Detect missing evidence
- Detect policy conflicts
- Assess claim complexity
- Recommend mitigation strategies

### Output

```
Risk Level

Low

Medium

High

Reasons

Recommendations
```

### Example Questions

- Is my claim risky?
- Could my claim be rejected?
- What should I improve before filing?

---

# Agent Communication

All agents communicate using the **Communication Bus**.

**Files**

```
communication/message.py
communication/communication_bus.py
```

### Responsibilities

- Message routing
- Agent registration
- Request handling
- Response delivery
- Error propagation
- Message history

Message Types include:

- REQUEST
- RESPONSE
- QUERY
- STATUS_UPDATE
- NOTIFICATION
- ERROR

---

# Agent Memory

Agents maintain conversation continuity using:

```
memory/
```

Components

- Memory Manager
- Conversation State

Stored Information

- Previous questions
- Previous answers
- Incident details
- User intent
- Workflow history

This enables follow-up conversations without repeating context.

---

# Shared State

Shared state enables collaboration between multiple agents.

**Files**

```
state/shared_state.py
state/state_manager.py
```

Shared information includes:

- Retrieved policy clauses
- Coverage analysis
- Claim eligibility result
- Verified documents
- Risk assessment
- Final recommendations

Every agent can read or update the shared state.

---

# Agent Execution Flow

## Simple Query

```
User

↓

Orchestrator

↓

Policy Explanation

↓

Response
```

---

## Coverage Query

```
User

↓

Orchestrator

↓

Coverage Analysis

↓

Response
```

---

## Complex Claim Query

```
User

↓

Orchestrator

↓

Coverage Analysis

↓

Claim Eligibility

↓

Document Verification

↓

Risk Assessment

↓

Claim Guidance

↓

Final Response
```

---

# Agent Collaboration Example

### User

> My bike was stolen yesterday. Can I claim insurance?

### Execution Sequence

1. Orchestrator receives query.
2. RAG retrieves theft-related policy clauses.
3. Coverage Analysis checks theft coverage.
4. Claim Eligibility determines if the incident qualifies.
5. Document Verification checks FIR, RC, Insurance Policy, ID Proof, etc.
6. Risk Assessment evaluates claim risks.
7. Claim Guidance generates filing instructions.
8. Orchestrator combines all outputs into a final response.

---

# Agent Advantages

- Modular architecture
- Specialized AI expertise
- Easy maintenance
- Independent agent development
- Better response accuracy
- Supports complex workflows
- Conversation memory
- Shared knowledge across agents
- Fault-tolerant execution
- Scalable design for future agents

---

# Future Agent Extensions

The architecture allows adding additional specialist agents without modifying existing ones, such as:

- Fraud Detection Agent
- Premium Calculator Agent
- Renewal Reminder Agent
- OCR Document Extraction Agent
- Policy Comparison Agent
- Legal Compliance Agent
- Customer Support Agent
- Multilingual Translation Agent

---

# Summary

PolicyLens AI follows a modular multi-agent architecture where the **Orchestrator Agent** coordinates seven specialized AI agents to deliver accurate, policy-grounded insurance assistance. Each agent focuses on a distinct responsibility—policy explanation, coverage analysis, claim eligibility, document verification, risk assessment, or claim guidance—while leveraging shared state, conversation memory, and RAG-based document retrieval. This collaborative design ensures reliable, scalable, and context-aware support for users throughout the insurance claim lifecycle.
