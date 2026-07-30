"""
smoke_test.py — verifies all 5 new agents work correctly.
Run: python smoke_test.py
"""
import sys
import os

sys.path.insert(0, ".")
from dotenv import load_dotenv
load_dotenv()

from llm.llm_client import LLMClient
from agents.policy_tracker import PolicyTrackerAgent
from agents.claim_tracking import ClaimTrackingAgent
from agents.rejection_analysis import ClaimRejectionAnalysisAgent
from agents.legal_notice import LegalNoticeAgent
from agents.reminder_agent import ReminderAgent
from agents.orchestrator import OrchestratorAgent
from models.claim_status import ClaimStatusEnum
from tracking.claim_tracker import ClaimTracker
from tracking.reminders import ReminderService
from state.shared_state import SharedState

PASS = "[PASS]"
FAIL = "[FAIL]"

results = []

def check(label, condition, detail=""):
    status = PASS if condition else FAIL
    msg = f"{status} {label}"
    if detail:
        # Safely encode detail for Windows terminal
        safe_detail = detail.encode(sys.stdout.encoding or 'utf-8', errors='replace').decode(sys.stdout.encoding or 'utf-8', errors='replace')
        msg += f"\n       -> {safe_detail}"
    print(msg)
    results.append(condition)

print("=" * 60)
print("  PolicyLens AI — New Agent Smoke Test")
print("=" * 60)

llm = LLMClient()
print("[OK] LLMClient initialised\n")

# ── 1. PolicyTrackerAgent ─────────────────────────────────────────
print("--- 1. PolicyTrackerAgent ---")
pt = PolicyTrackerAgent(llm_client=llm)

text = (
    "Policy No: POL-2024-001\n"
    "Annual Premium: Rs. 12500\n"
    "Policy Expiry: 31/12/2025\n"
    "Sum Insured: 500000\n"
    "Insured: John Doe\n"
    "Insurer: Star Health Insurance"
)
meta = pt.extract_metadata(text)
check("extract_metadata: policy_number", meta.policy_number is not None, meta.policy_number)
check("extract_metadata: premium",       meta.premium is not None,       meta.premium)
check("extract_metadata: expiry_date",   meta.expiry_date is not None,   meta.expiry_date)

state = SharedState(session_id="smoke")
state.extracted_policy_metadata = meta

resp = pt.run("What is my policy number?", [], shared_state=state)
check("run: cache answer for policy number", "POL" in resp.upper() or "pol" in resp.lower(), resp[:80])

resp_ta = pt.run("What is my policy number?", [], shared_state=state, language="ta")
check("run: Tamil cache answer", len(resp_ta) > 0, resp_ta[:80])

resp_expiry = pt.run("When does my policy expire?", [], shared_state=state)
check("run: cache answer for expiry", len(resp_expiry) > 0, resp_expiry[:80])

check("agent_outputs updated", "policy_tracker" in state.agent_outputs)

# ── 2. ClaimTrackingAgent ─────────────────────────────────────────
print("\n--- 2. ClaimTrackingAgent ---")
tracker = ClaimTracker()
claim = tracker.create_claim("CLM-SMOKE-001")
check("ClaimTracker: create_claim", claim.claim_id == "CLM-SMOKE-001")
check("ClaimTracker: default status is Draft", claim.status == ClaimStatusEnum.DRAFT)

tracker.update_claim("CLM-SMOKE-001", status=ClaimStatusEnum.UNDER_REVIEW,
                     pending_documents=["FIR", "Repair Bill"])
record = tracker.get_claim_status("CLM-SMOKE-001")
check("ClaimTracker: update_claim status", record.status == ClaimStatusEnum.UNDER_REVIEW)
check("ClaimTracker: pending_documents set", "FIR" in record.pending_documents)

progress = tracker.track_progress("CLM-SMOKE-001")
check("ClaimTracker: track_progress contains claim ID", "CLM-SMOKE-001" in progress)
check("ClaimTracker: track_progress contains status",   "Under Review" in progress)
check("ClaimTracker: track_progress contains next step", "Next Step" in progress)

state.claim_tracker = tracker
ct = ClaimTrackingAgent(llm_client=llm)
resp = ct.run("What is my claim status?", [], shared_state=state)
check("ClaimTrackingAgent: status query", "CLM-SMOKE-001" in resp or "Under Review" in resp, resp[:80])

resp_docs = ct.run("Which documents are pending?", [], shared_state=state)
check("ClaimTrackingAgent: pending docs query", "FIR" in resp_docs or "Repair" in resp_docs, resp_docs[:80])

check("ClaimTrackingAgent: agent_outputs updated", "claim_tracking" in state.agent_outputs)

# ── 3. ReminderAgent ─────────────────────────────────────────────
print("\n--- 3. ReminderAgent ---")
from datetime import datetime, timedelta
future = (datetime.now() + timedelta(days=60)).strftime("%Y-%m-%d")
past   = (datetime.now() - timedelta(days=5)).strftime("%Y-%m-%d")

svc = ReminderService()
r1 = svc.add_reminder("Policy Expiry", future)
r2 = svc.add_reminder("Submit Documents", past)  # overdue

check("ReminderService: add_reminder upcoming", r1.state == "Upcoming")
check("ReminderService: add_reminder overdue",  r2.state == "Overdue")

overdue = svc.get_overdue()
check("ReminderService: get_overdue returns 1", len(overdue) == 1)

upcoming = svc.get_upcoming()
check("ReminderService: get_upcoming returns active reminders", len(upcoming) >= 1)

svc.mark_completed(r1.reminder_id)
check("ReminderService: mark_completed", r1.state == "Completed")

summary = svc.summary_text("en")
check("ReminderService: summary_text non-empty", len(summary) > 0, summary[:80])

state.reminder_service = svc
rm = ReminderAgent(llm_client=llm)
resp = rm.run("What reminders do I have?", [], shared_state=state)
check("ReminderAgent: reminder list query", len(resp) > 0, resp[:80])

resp_overdue = rm.run("What is overdue?", [], shared_state=state)
check("ReminderAgent: overdue query", len(resp_overdue) > 0, resp_overdue[:80])

check("ReminderAgent: agent_outputs updated", "reminder_agent" in state.agent_outputs)

# ── 4. ClaimRejectionAnalysisAgent ───────────────────────────────
print("\n--- 4. ClaimRejectionAnalysisAgent ---")
rj = ClaimRejectionAnalysisAgent(llm_client=llm)
check("ClaimRejectionAnalysisAgent: instantiated", rj.agent_name == "rejection_analysis")
check("ClaimRejectionAnalysisAgent: has PERSONA_EN", len(rj.PERSONA_EN) > 0)
check("ClaimRejectionAnalysisAgent: has PERSONA_TA", len(rj.PERSONA_TA) > 0)

state2 = SharedState(session_id="smoke2")
state2.rejection_letter_text = (
    "Your claim CLM-001 has been rejected. "
    "Reason: Damage due to negligence excluded under Clause 7.3. "
    "Missing: FIR copy."
)
# Note: this calls the real LLM
resp = rj.run("Analyse my rejection", ["policy clause text"], shared_state=state2)
check("ClaimRejectionAnalysisAgent: returns non-empty response", len(resp) > 0)
check("ClaimRejectionAnalysisAgent: stores in shared_state", state2.rejection_analysis_result is not None)
check("ClaimRejectionAnalysisAgent: agent_outputs updated", "rejection_analysis" in state2.agent_outputs)

# ── 5. LegalNoticeAgent ──────────────────────────────────────────
print("\n--- 5. LegalNoticeAgent ---")
ln = LegalNoticeAgent(llm_client=llm)
check("LegalNoticeAgent: instantiated", ln.agent_name == "legal_notice")
check("LegalNoticeAgent: has PERSONA_EN", len(ln.PERSONA_EN) > 0)
check("LegalNoticeAgent: has PERSONA_TA", len(ln.PERSONA_TA) > 0)

state3 = SharedState(session_id="smoke3")
state3.legal_notice_text = (
    "IN THE COURT OF CIVIL JUDGE, CHENNAI. "
    "Case No: CS/2024/1234. You are summoned to appear on 15/03/2025."
)
resp = ln.run("Summarise this notice", [], shared_state=state3)
check("LegalNoticeAgent: returns non-empty response", len(resp) > 0)
check("LegalNoticeAgent: response contains disclaimer", "AI-generated" in resp or "legal advice" in resp.lower())
check("LegalNoticeAgent: stores summary in shared_state", state3.legal_notice_summary is not None)
check("LegalNoticeAgent: agent_outputs updated", "legal_notice" in state3.agent_outputs)

# Tamil
resp_ta = ln.run("Summarise this notice", [], shared_state=state3, language="ta")
check("LegalNoticeAgent: Tamil disclaimer present", "AI" in resp_ta)

# ── 6. Orchestrator intent registration ──────────────────────────
print("\n--- 6. Orchestrator Intent Registration ---")
new_intents = [
    "policy_tracking", "claim_tracking", "rejection_analysis",
    "legal_notice", "reminder_query", "language_preference"
]
for intent in new_intents:
    check(f"Orchestrator VALID_CATEGORIES: {intent}", intent in OrchestratorAgent.VALID_CATEGORIES)

# ── Summary ──────────────────────────────────────────────────────
print()
print("=" * 60)
passed = sum(results)
total  = len(results)
print(f"  Result: {passed}/{total} checks passed")
if passed == total:
    print("  ALL NEW AGENTS ARE WORKING CORRECTLY")
else:
    print(f"  {total - passed} check(s) failed — review output above")
print("=" * 60)
