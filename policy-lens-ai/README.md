# PolicyLens AI

An AI-powered insurance lifecycle assistant built on a production-ready multi-agent architecture.

---

## Architecture Overview

```
User Query
    │
    ▼
┌─────────────────────────────────────────────────────────────────┐
│                      OrchestratorAgent                          │
│  1. Language detection  2. RAG retrieval  3. Intent classify    │
│  4. Execution plan      5. Agent chain    6. Response format    │
└──────────────────────────────┬──────────────────────────────────┘
                               │
          ┌────────────────────┼────────────────────┐
          │                    │                    │
   ┌──────▼──────┐    ┌────────▼────────┐   ┌──────▼──────┐
   │  RAGPipeline│    │  MemoryManager  │   │ StateManager│
   │  ChromaDB   │    │  ConvState      │   │ SharedState │
   └─────────────┘    └─────────────────┘   └─────────────┘
          │
          ▼
┌─────────────────────────────────────────────────────────────────┐
│                        Agent Registry                           │
│                                                                 │
│  Core Agents                  New Lifecycle Agents              │
│  ─────────────────────────    ──────────────────────────────    │
│  PolicyExplanationAgent       PolicyTrackerAgent                │
│  CoverageAnalysisAgent        ClaimTrackingAgent                │
│  ClaimEligibilityAgent        ClaimRejectionAnalysisAgent       │
│  ClaimGuidanceAgent           LegalNoticeAgent                  │
│  DocumentVerificationAgent    ReminderAgent                     │
│  RiskAssessmentAgent                                            │
└─────────────────────────────────────────────────────────────────┘
          │
          ▼
┌─────────────────────────────────────────────────────────────────┐
│                     Supporting Services                         │
│  ClaimTracker  │  ReminderService  │  NoticeParser              │
│  PolicyMetadata│  ClaimRecord      │  Reminder                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## Agent Descriptions

### Core Agents (Existing)

| Agent | Intent | Description |
|---|---|---|
| PolicyExplanationAgent | `policy_explanation` | Explains insurance terms and clauses in plain language |
| CoverageAnalysisAgent | `coverage_analysis` | Analyses what is covered and excluded under the policy |
| ClaimEligibilityAgent | `claim_eligibility` | Determines if an incident qualifies for a claim |
| ClaimGuidanceAgent | `claim_guidance` | Provides step-by-step claim filing instructions |
| DocumentVerificationAgent | `document_verification` | Checks required vs uploaded documents |
| RiskAssessmentAgent | `risk_assessment` | Assesses claim processing risk |

### New Lifecycle Agents

| Agent | Intent | Description |
|---|---|---|
| PolicyTrackerAgent | `policy_tracking` | Extracts and serves policy metadata (number, expiry, premium, etc.) |
| ClaimTrackingAgent | `claim_tracking` | Tracks claim status, pending documents, and next steps |
| ClaimRejectionAnalysisAgent | `rejection_analysis` | Analyses rejection letters, identifies reasons, suggests appeals |
| LegalNoticeAgent | `legal_notice` | Summarises court/legal notices with key dates and required actions |
| ReminderAgent | `reminder_query` | Manages deadline reminders for policy, claims, and legal dates |

---

## New Workflows

### Example 1 — Claim Rejection Analysis

```
User: "My claim was rejected. Explain why."

Orchestrator
    ↓ intent: rejection_analysis
ClaimRejectionAnalysisAgent   ← analyses rejection letter vs policy
    ↓
CoverageAnalysisAgent         ← checks what policy actually covers
    ↓
RiskAssessmentAgent           ← assesses appeal risk
    ↓
ClaimGuidanceAgent            ← suggests next steps
    ↓
Final Response
```

### Example 2 — Policy Tracking (Fast Path)

```
User: "When does my policy expire?"

Orchestrator
    ↓ intent: policy_tracking
PolicyTrackerAgent
    ↓ checks SharedState.extracted_policy_metadata
    ↓ returns cached answer (NO LLM call needed)
Final Response
```

### Example 3 — Court Notice Analysis

```
User: "Summarise this court notice."

Orchestrator
    ↓ intent: legal_notice
LegalNoticeAgent              ← summarises notice, extracts dates/parties
    ↓
RiskAssessmentAgent           ← assesses legal risk level
    ↓
Final Response (with legal disclaimer)
```

### Example 4 — Reminder Query

```
User: "What reminders do I have?"

Orchestrator
    ↓ intent: reminder_query
ReminderAgent                 ← lists all reminders, auto-populates from metadata
    ↓
PolicyTrackerAgent            ← checks policy expiry
    ↓
ClaimTrackingAgent            ← checks claim survey dates
    ↓
Final Response
```

---

## Policy Tracking

PolicyTrackerAgent extracts the following fields during PDF ingestion:

- Policy Number
- Policy Holder Name
- Insurance Company
- Policy Type
- Premium
- Coverage Amount / Sum Insured
- Policy Start Date
- Policy Expiry Date
- Nominee

**Extraction strategy:** Fast regex first → LLM fallback for missing fields.

**Query examples:**
```
"What is my policy number?"
"When does my policy expire?"
"How much is my premium?"
"What is my sum insured?"
"Which insurance company issued my policy?"
"What policy do I have?"
```

---

## Claim Tracking

ClaimTrackingAgent manages the full claim lifecycle:

**Supported statuses:** Draft → Submitted → Under Review → Documents Requested → Survey Scheduled → Approved / Rejected → Closed

**Query examples:**
```
"What is my claim status?"
"How many steps are left?"
"Which documents are still pending?"
"Has my claim been approved?"
```

**ClaimTracker service methods:**
- `create_claim()` — creates a new claim in Draft state
- `update_claim()` — updates status, pending docs, survey date
- `get_claim_status()` — retrieves a claim by ID
- `track_progress()` — returns human-readable progress summary

---

## Legal Notice Analysis

LegalNoticeAgent analyses:
- Court Notices
- Arbitration Notices
- Legal Notices
- Insurance Legal Communications

**Output sections:**
- Simple Summary
- Important Dates & Deadlines
- Key Parties
- Required Actions
- Legal References
- Risk Level (Low / Medium / High)
- Recommended Next Steps

> ⚠️ **Always includes:** "This summary is AI-generated and should not be considered legal advice."

---

## Reminder Engine

ReminderAgent tracks:

| Reminder Type | Description |
|---|---|
| Policy Expiry | Auto-created from policy metadata |
| Claim Submission Deadline | Manual or auto from claim data |
| Missing Document Deadline | From claim tracker |
| Survey Date | Auto-created from claim survey date |
| Appeal Deadline | Manual |
| Court Hearing Date | Manual |

**Reminder states:** Upcoming → Today → Overdue → Completed

**ReminderService methods:**
- `add_reminder()` — adds a new reminder
- `update_reminder()` — updates title, date, description
- `get_upcoming()` — returns all non-completed reminders sorted by date
- `mark_completed()` — marks a reminder as done

---

## Bilingual Support

PolicyLens AI supports **English** and **Tamil**.

**How it works:**
1. Orchestrator detects language from the query (`"Explain in Tamil"` → `ta`)
2. Language preference stored in `ConversationState.preferred_language`
3. All agents receive `language` parameter and generate responses accordingly
4. Original policy clauses are **never translated** — only AI-generated explanations

**Trigger phrases:**
```
"Explain in Tamil."       → switches to Tamil
"Answer in English."      → switches to English
```

---

## Project Structure

```
policy-lens-ai/
├── agents/
│   ├── base_agent.py              # Abstract base class
│   ├── orchestrator.py            # Central coordinator (13 intents)
│   ├── policy_explanation.py
│   ├── coverage_analysis.py
│   ├── claim_eligibility.py
│   ├── claim_guidance.py
│   ├── document_verification.py
│   ├── risk_assessment.py
│   ├── policy_tracker.py          # NEW: Policy metadata extraction
│   ├── claim_tracking.py          # NEW: Claim status tracking
│   ├── rejection_analysis.py      # NEW: Rejection letter analysis
│   ├── legal_notice.py            # NEW: Court/legal notice analysis
│   └── reminder_agent.py          # NEW: Deadline reminder management
├── tracking/
│   ├── claim_tracker.py           # NEW: ClaimTracker service
│   └── reminders.py               # NEW: ReminderService
├── legal/
│   └── notice_parser.py           # NEW: PDF text extraction for legal docs
├── models/
│   ├── policy_metadata.py         # NEW: PolicyMetadata dataclass
│   ├── claim_status.py            # NEW: ClaimRecord + ClaimStatusEnum
│   └── reminder.py                # NEW: Reminder + ReminderType + ReminderState
├── rag/
│   ├── rag_pipeline.py
│   ├── embedder.py
│   ├── vector_store.py
│   └── pretty_printer.py
├── memory/
│   ├── memory_manager.py
│   └── conversation_state.py      # Extended: preferred_language, claim_id, etc.
├── state/
│   ├── state_manager.py
│   └── shared_state.py            # Extended: metadata, tracker, reminders, legal
├── communication/
│   ├── communication_bus.py
│   └── message.py
├── ingestion/
│   ├── pdf_processor.py
│   ├── text_splitter.py
│   └── errors.py
├── llm/
│   └── llm_client.py              # Groq LLM (llama-3.3-70b-versatile)
├── config/
│   └── config_loader.py
├── tests/
│   ├── test_agents.py
│   ├── test_orchestrator.py
│   ├── test_policy_tracker.py     # NEW
│   ├── test_claim_tracking.py     # NEW
│   ├── test_reminder_engine.py    # NEW
│   ├── test_rejection_analysis.py # NEW
│   ├── test_legal_notice.py       # NEW
│   └── test_integration_new_features.py  # NEW
├── main.py
└── requirements.txt
```

---

## Quick Start

### 1. Install dependencies

```bash
pip install -r requirements.txt
```

### 2. Configure environment

```bash
cp .env.example .env
# Edit .env and set GROQ_API_KEY
```

### 3. Ingest a policy PDF

```bash
python main.py ingest my_policy.pdf
```

This extracts text, creates ChromaDB embeddings, and automatically extracts policy metadata.

### 4. Ask questions

```bash
# Policy information
python main.py query "What is my policy number?"
python main.py query "When does my policy expire?"

# Claim tracking
python main.py query "What is my claim status?"
python main.py query "Which documents are still pending?"

# Rejection analysis
python main.py query "My claim was rejected. Explain why."

# Legal notice
python main.py query "Summarise this court notice."

# Reminders
python main.py query "What reminders do I have?"

# Tamil
python main.py query "Explain in Tamil."
python main.py query "What is my policy number?"  # responds in Tamil
```

### 5. Run tests

```bash
pytest tests/ -v
```

---

## Shared State Extensions

`SharedState` now includes:

| Field | Type | Description |
|---|---|---|
| `extracted_policy_metadata` | `PolicyMetadata` | Extracted during PDF ingestion |
| `claim_tracker` | `ClaimTracker` | Manages claim lifecycle |
| `reminder_service` | `ReminderService` | Manages deadline reminders |
| `legal_notice_text` | `str` | Raw legal notice text |
| `legal_notice_summary` | `str` | AI-generated summary |
| `rejection_letter_text` | `str` | Raw rejection letter text |
| `rejection_analysis_result` | `str` | AI-generated analysis |
| `language` | `str` | Current language (`en` or `ta`) |

---

## Conversation Memory Extensions

`ConversationState` now remembers:

- `preferred_language` — `en` or `ta`
- `current_claim_id` — active claim being tracked
- `legal_notice_path` — path to uploaded legal notice
- `rejection_letter_path` — path to uploaded rejection letter
- `policy_metadata_loaded` — whether metadata has been extracted
- `reminder_ids` — list of active reminder IDs

---

## LLM

- Provider: **Groq**
- Model: `llama-3.3-70b-versatile`
- Temperature: `0.1`
- Max tokens: `1024`
- SSL verification disabled for corporate network compatibility

---

## License

MIT
