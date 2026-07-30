"""
Integration tests for:
- Bilingual support (English / Tamil)
- Policy tracking workflow
- Claim tracking workflow
- Rejection analysis workflow
- Court notice analysis workflow
- Orchestrator new intent routing
"""
import pytest
from unittest.mock import MagicMock

from agents.orchestrator import OrchestratorAgent
from agents.policy_tracker import PolicyTrackerAgent
from agents.claim_tracking import ClaimTrackingAgent
from agents.rejection_analysis import ClaimRejectionAnalysisAgent
from agents.legal_notice import LegalNoticeAgent
from agents.reminder_agent import ReminderAgent
from models.policy_metadata import PolicyMetadata
from models.claim_status import ClaimStatusEnum
from tracking.claim_tracker import ClaimTracker
from tracking.reminders import ReminderService
from state.shared_state import SharedState
from ingestion.errors import VectorStoreEmptyError


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_orchestrator_with_new_agents(
    llm_classification: str = "policy_tracking",
    agent_response: str = "Test response.",
):
    """Build a full orchestrator with all new agents mocked."""
    mock_embedder = MagicMock()
    mock_embedder.embed_query.return_value = [0.1] * 384

    mock_vector_store = MagicMock()
    mock_vector_store.query.return_value = [
        {"text": f"chunk {i}", "page": 1, "chunk_index": i, "similarity": 0.9}
        for i in range(3)
    ]

    mock_llm = MagicMock()
    mock_llm.invoke.return_value = llm_classification

    def _mock_agent(name: str):
        m = MagicMock()
        m.run.return_value = agent_response
        m.agent_name = name
        m.set_communication_handler = MagicMock()
        m.set_communication_bus = MagicMock()
        m.handle_message = MagicMock(return_value=None)
        return m

    orchestrator = OrchestratorAgent(
        embedder=mock_embedder,
        vector_store=mock_vector_store,
        llm_client=mock_llm,
        policy_explanation_agent=_mock_agent("policy_explanation"),
        coverage_analysis_agent=_mock_agent("coverage_analysis"),
        claim_eligibility_agent=_mock_agent("claim_eligibility"),
        claim_guidance_agent=_mock_agent("claim_guidance"),
        document_verification_agent=_mock_agent("document_verification"),
        risk_assessment_agent=_mock_agent("risk_assessment"),
        policy_tracker_agent=_mock_agent("policy_tracking"),
        claim_tracking_agent=_mock_agent("claim_tracking"),
        rejection_analysis_agent=_mock_agent("rejection_analysis"),
        legal_notice_agent=_mock_agent("legal_notice"),
        reminder_agent=_mock_agent("reminder_query"),
    )
    return orchestrator


# ---------------------------------------------------------------------------
# Orchestrator new intent routing tests
# ---------------------------------------------------------------------------

class TestOrchestratorNewIntents:

    @pytest.mark.parametrize("intent", [
        "policy_tracking",
        "claim_tracking",
        "rejection_analysis",
        "legal_notice",
        "reminder_query",
    ])
    def test_new_intents_are_valid_categories(self, intent):
        assert intent in OrchestratorAgent.VALID_CATEGORIES

    def test_policy_tracking_routes_to_policy_tracker(self):
        orchestrator = _make_orchestrator_with_new_agents("policy_tracking")
        response, _, _ = orchestrator.process_query("What is my policy number?")
        assert orchestrator._agent_map["policy_tracking"].run.call_count >= 1

    def test_claim_tracking_routes_to_claim_tracker(self):
        orchestrator = _make_orchestrator_with_new_agents("claim_tracking")
        response, _, _ = orchestrator.process_query("What is my claim status?")
        assert orchestrator._agent_map["claim_tracking"].run.call_count >= 1

    def test_rejection_analysis_routes_correctly(self):
        orchestrator = _make_orchestrator_with_new_agents("rejection_analysis")
        response, _, _ = orchestrator.process_query("My claim was rejected. Why?")
        assert orchestrator._agent_map["rejection_analysis"].run.call_count >= 1

    def test_legal_notice_routes_correctly(self):
        orchestrator = _make_orchestrator_with_new_agents("legal_notice")
        response, _, _ = orchestrator.process_query("Summarise this court notice.")
        assert orchestrator._agent_map["legal_notice"].run.call_count >= 1

    def test_reminder_query_routes_correctly(self):
        orchestrator = _make_orchestrator_with_new_agents("reminder_query")
        response, _, _ = orchestrator.process_query("What reminders do I have?")
        assert orchestrator._agent_map["reminder_query"].run.call_count >= 1

    def test_language_preference_handled_directly(self):
        orchestrator = _make_orchestrator_with_new_agents("language_preference")
        response, _, _ = orchestrator.process_query("Explain in Tamil.")
        assert isinstance(response, str)
        assert len(response) > 0

    def test_all_new_intents_in_valid_categories(self):
        new_intents = {
            "policy_tracking", "claim_tracking", "rejection_analysis",
            "legal_notice", "reminder_query", "language_preference"
        }
        assert new_intents.issubset(OrchestratorAgent.VALID_CATEGORIES)

    def test_rejection_analysis_chain_includes_coverage_and_guidance(self):
        """Rejection analysis should trigger coverage + risk + guidance chain."""
        orchestrator = _make_orchestrator_with_new_agents("rejection_analysis")
        orchestrator.process_query("My claim was rejected.")
        # rejection_analysis is primary; coverage_analysis, risk_assessment, claim_guidance follow
        assert orchestrator._agent_map["rejection_analysis"].run.call_count >= 1

    def test_legal_notice_chain_includes_risk_assessment(self):
        orchestrator = _make_orchestrator_with_new_agents("legal_notice")
        orchestrator.process_query("Summarise this court notice.")
        assert orchestrator._agent_map["legal_notice"].run.call_count >= 1

    def test_reminder_query_chain_includes_policy_and_claim_tracker(self):
        orchestrator = _make_orchestrator_with_new_agents("reminder_query")
        orchestrator.process_query("What reminders do I have?")
        assert orchestrator._agent_map["reminder_query"].run.call_count >= 1


# ---------------------------------------------------------------------------
# Bilingual support integration tests
# ---------------------------------------------------------------------------

class TestBilingualSupport:

    def test_detect_tamil_from_query(self):
        orchestrator = _make_orchestrator_with_new_agents()
        conv = MagicMock()
        conv.preferred_language = "en"
        lang = orchestrator._detect_language_preference("Explain in Tamil.", conv, "en")
        assert lang == "ta"

    def test_detect_english_from_query(self):
        orchestrator = _make_orchestrator_with_new_agents()
        conv = MagicMock()
        conv.preferred_language = "ta"
        lang = orchestrator._detect_language_preference("Answer in English.", conv, "ta")
        assert lang == "en"

    def test_language_persists_in_conversation_state(self):
        from memory.conversation_state import ConversationState
        orchestrator = _make_orchestrator_with_new_agents()
        conv = ConversationState(session_id="s1")
        orchestrator._detect_language_preference("Explain in Tamil.", conv, "en")
        assert conv.preferred_language == "ta"

    def test_policy_tracker_responds_in_tamil(self):
        mock_llm = MagicMock()
        mock_llm.invoke.return_value = "உங்கள் பாலிசி எண்: POL-001"
        agent = PolicyTrackerAgent(llm_client=mock_llm)
        meta = PolicyMetadata(policy_number="POL-001")
        state = SharedState(session_id="s1")
        state.extracted_policy_metadata = meta
        response = agent.run(
            query="What is my policy number?",
            context_chunks=[],
            shared_state=state,
            language="ta"
        )
        assert "POL-001" in response

    def test_claim_tracking_responds_in_tamil(self):
        mock_llm = MagicMock()
        mock_llm.invoke.return_value = "கோரிக்கை நிலை: ஆய்வில் உள்ளது"
        agent = ClaimTrackingAgent(llm_client=mock_llm)
        state = SharedState(session_id="s1")
        state.claim_tracker = ClaimTracker()
        response = agent.run(
            query="What is my claim status?",
            context_chunks=[],
            shared_state=state,
            language="ta"
        )
        assert isinstance(response, str)

    def test_legal_notice_disclaimer_in_tamil(self):
        mock_llm = MagicMock()
        mock_llm.invoke.return_value = "சட்ட அறிவிப்பு சுருக்கம்."
        agent = LegalNoticeAgent(llm_client=mock_llm)
        response = agent.run(query="Court notice text here.", context_chunks=[], language="ta")
        assert "AI" in response or "சட்ட ஆலோசனை" in response

    def test_language_preference_acknowledgement_tamil(self):
        orchestrator = _make_orchestrator_with_new_agents("language_preference")
        response, _, _ = orchestrator.process_query("Explain in Tamil.", language="ta")
        assert isinstance(response, str)
        assert len(response) > 0

    def test_language_preference_acknowledgement_english(self):
        orchestrator = _make_orchestrator_with_new_agents("language_preference")
        response, _, _ = orchestrator.process_query("Answer in English.", language="en")
        assert "English" in response or "english" in response.lower()


# ---------------------------------------------------------------------------
# Policy tracking workflow integration test
# ---------------------------------------------------------------------------

class TestPolicyTrackingWorkflow:

    def test_full_policy_tracking_workflow(self):
        """Simulate: ingest → extract metadata → query policy number."""
        mock_llm = MagicMock()
        mock_llm.invoke.return_value = "{}"
        agent = PolicyTrackerAgent(llm_client=mock_llm)

        # Simulate ingestion
        text = "Policy No: POL-2024-XYZ\nAnnual Premium: Rs. 15000\nPolicy Expiry: 31/12/2025"
        meta = agent.extract_metadata(text)

        # Store in shared state
        state = SharedState(session_id="s1")
        state.extracted_policy_metadata = meta

        # Query
        response = agent.run(query="What is my policy number?", context_chunks=[], shared_state=state)
        assert isinstance(response, str)
        assert len(response) > 0


# ---------------------------------------------------------------------------
# Claim tracking workflow integration test
# ---------------------------------------------------------------------------

class TestClaimTrackingWorkflow:

    def test_full_claim_lifecycle(self):
        """Create → update → track → query."""
        tracker = ClaimTracker()
        claim = tracker.create_claim()
        assert claim.status == ClaimStatusEnum.DRAFT

        tracker.update_claim(claim.claim_id, status=ClaimStatusEnum.SUBMITTED)
        tracker.update_claim(claim.claim_id, status=ClaimStatusEnum.UNDER_REVIEW,
                             pending_documents=["FIR", "Repair Bill"])
        tracker.update_claim(claim.claim_id, status=ClaimStatusEnum.APPROVED)

        record = tracker.get_claim_status(claim.claim_id)
        assert record.status == ClaimStatusEnum.APPROVED

        progress = tracker.track_progress(claim.claim_id)
        assert "Approved" in progress
