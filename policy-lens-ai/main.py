"""
main.py — PolicyLens AI entry point

CLI supporting two commands:
    python main.py ingest <pdf_path>
    python main.py query "<your question>"

Usage examples:
    python main.py ingest policy.pdf
    python main.py query "What does third party liability mean?"
    python main.py query "Am I covered if my truck skids on wet road?"
    python main.py query "How do I file a claim for accidental damage?"
"""

import sys
import logging

# Configure logging — log to console with timestamp and level
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("policy-lens-ai")


def build_system():
    """
    Instantiate and wire all components.

    This function:
    1. Loads config from .env (fails fast if anything is missing)
    2. Creates Embedder, VectorStore, LLMClient
    3. Creates memory, communication, and state managers
    4. Creates all specialist agents (including new ones)
    5. Wires them into the Orchestrator

    Returns:
        tuple: (orchestrator, rag_pipeline, config)
    """
    from config.config_loader import ConfigLoader
    from rag.embedder import Embedder
    from rag.vector_store import VectorStore
    from rag.rag_pipeline import RAGPipeline
    from rag.pretty_printer import PrettyPrinter
    from llm.llm_client import LLMClient
    from agents.policy_explanation import PolicyExplanationAgent
    from agents.coverage_analysis import CoverageAnalysisAgent
    from agents.claim_eligibility import ClaimEligibilityAgent
    from agents.claim_guidance import ClaimGuidanceAgent
    from agents.document_verification import DocumentVerificationAgent
    from agents.risk_assessment import RiskAssessmentAgent
    from agents.orchestrator import OrchestratorAgent
    from agents.policy_tracker import PolicyTrackerAgent
    from agents.claim_tracking import ClaimTrackingAgent
    from agents.rejection_analysis import ClaimRejectionAnalysisAgent
    from agents.legal_notice import LegalNoticeAgent
    from agents.reminder_agent import ReminderAgent
    from memory.memory_manager import MemoryManager
    from communication.communication_bus import CommunicationBus
    from state.state_manager import StateManager

    # Step 1: Load and validate all config (fails fast with clear message)
    config = ConfigLoader().load()

    # Step 2: Create shared infrastructure components
    embedder = Embedder(model_name=config["embedding_model"])
    vector_store = VectorStore(
        persist_path=config["chromadb_path"],
        collection_name=config["chroma_collection_name"],
    )
    rag_pipeline = RAGPipeline(embedder=embedder, vector_store=vector_store)
    pretty_printer = PrettyPrinter()
    llm_client = LLMClient()

    # Step 3: Create memory, communication, and state managers
    memory_manager = MemoryManager()
    communication_bus = CommunicationBus()
    state_manager = StateManager()

    # Step 4: Create specialist agents (all share the same LLMClient)
    pe_agent = PolicyExplanationAgent(llm_client=llm_client)
    ca_agent = CoverageAnalysisAgent(llm_client=llm_client)
    ce_agent = ClaimEligibilityAgent(llm_client=llm_client)
    cg_agent = ClaimGuidanceAgent(llm_client=llm_client)
    dv_agent = DocumentVerificationAgent(llm_client=llm_client)
    ra_agent = RiskAssessmentAgent(llm_client=llm_client)
    pt_agent = PolicyTrackerAgent(llm_client=llm_client)
    ct_agent = ClaimTrackingAgent(llm_client=llm_client)
    rj_agent = ClaimRejectionAnalysisAgent(llm_client=llm_client)
    ln_agent = LegalNoticeAgent(llm_client=llm_client)
    rm_agent = ReminderAgent(llm_client=llm_client)

    # Step 5: Wire everything into the Orchestrator
    orchestrator = OrchestratorAgent(
        embedder=embedder,
        vector_store=vector_store,
        llm_client=llm_client,
        policy_explanation_agent=pe_agent,
        coverage_analysis_agent=ca_agent,
        claim_eligibility_agent=ce_agent,
        claim_guidance_agent=cg_agent,
        document_verification_agent=dv_agent,
        risk_assessment_agent=ra_agent,
        policy_tracker_agent=pt_agent,
        claim_tracking_agent=ct_agent,
        rejection_analysis_agent=rj_agent,
        legal_notice_agent=ln_agent,
        reminder_agent=rm_agent,
        memory_manager=memory_manager,
        communication_bus=communication_bus,
        state_manager=state_manager,
        top_k=config["top_k"],
    )

    return orchestrator, rag_pipeline, pretty_printer, config


def run_ingest(pdf_path: str):
    """
    Ingest pipeline: PDF → text → chunks → embeddings → ChromaDB

    Args:
        pdf_path: path to the insurance policy PDF
    """
    from ingestion.pdf_processor import PDFProcessor
    from ingestion.text_splitter import TextSplitter
    from ingestion.errors import PDFProcessingError

    print(f"\n PolicyLens AI — Ingesting: {pdf_path}")
    print("─" * 50)

    try:
        _, rag_pipeline, _, config = build_system()
    except ValueError as e:
        print(f"\n Configuration error: {e}")
        sys.exit(1)

    try:
        # Step 1: Extract text from PDF
        print("Step 1/3: Extracting text from PDF...")
        pages = PDFProcessor().process(pdf_path)
        print(f"         Extracted {len(pages)} pages.")

        # Step 2: Split into token-bounded chunks
        print("Step 2/3: Splitting into chunks...")
        splitter = TextSplitter(
            chunk_size=config["chunk_size"],
            chunk_overlap=config["chunk_overlap"],
        )
        chunks = splitter.split(pages)
        print(f"         Created {len(chunks)} chunks "
              f"({config['chunk_size']} tokens max, "
              f"{config['chunk_overlap']} token overlap).")

        # Step 3: Embed and store in ChromaDB
        print("Step 3/3: Embedding and storing in ChromaDB...")
        rag_pipeline.ingest(chunks)
        print(f"\n Ingestion complete. {len(chunks)} chunks stored.")
        print(f"   ChromaDB path: {config['chromadb_path']}")
        print(f"   Collection:    {config['chroma_collection_name']}")

        # Step 4 (bonus): Extract policy metadata and store in a temp state
        try:
            from agents.policy_tracker import PolicyTrackerAgent
            from llm.llm_client import LLMClient
            full_text = "\n\n".join(p.strip() for p in pages if p.strip())
            pt_agent = PolicyTrackerAgent(llm_client=LLMClient())
            meta = pt_agent.extract_metadata(full_text)
            if not meta.is_empty():
                print("\n Policy metadata extracted:")
                for k, v in meta.to_dict().items():
                    if v:
                        print(f"   {k}: {v}")
        except Exception as e:
            logger.warning("Metadata extraction skipped: %s", e)

        print("\nYou can now run queries:")
        print('  python main.py query "What does third party liability mean?"')

    except PDFProcessingError as e:
        print(f"\n PDF error: {e}")
        sys.exit(1)


def run_query(question: str, session_id: str = None):
    """
    Query pipeline: question → embed → retrieve chunks → classify → agent → response

    Args:
        question:   the user's natural language insurance question
        session_id: optional session identifier for memory continuity
    """
    print("\n" + "=" * 60)
    print(" " * 15 + "PolicyLens AI — Query")
    print("=" * 60)
    print(f"\n📝 Question: {question}\n")

    try:
        orchestrator, _, pretty_printer, _ = build_system()
    except ValueError as e:
        print(f"\n❌ Configuration error: {e}")
        sys.exit(1)

    # process_query returns (response, retrieved_chunks, session_id)
    response, retrieved_chunks, session_id = orchestrator.process_query(question, session_id)

    # Show session ID for continuity
    print("─" * 60)
    print(f"🔑 Session ID: {session_id}")
    print(f"   Follow-up: python main.py query \"<question>\" {session_id}")
    print("─" * 60 + "\n")

    # Show the policy excerpts that were used
    if retrieved_chunks:
        print("📚 Policy excerpts used:")
        print(pretty_printer.format_chunks(retrieved_chunks))
        print("\n" + "─" * 60 + "\n")

    print("✨ Answer:")
    print("─" * 60)
    print(response)
    print("─" * 60)
    print()


def print_usage():
    print("\nPolicyLens AI — Usage")
    print("─" * 50)
    print("Ingest a PDF:")
    print("  python main.py ingest <pdf_path>")
    print("\nAsk a question:")
    print('  python main.py query "<your question>"')
    print("\nExamples:")
    print("  python main.py ingest my_policy.pdf")
    print('  python main.py query "What does IDV mean?"')
    print('  python main.py query "Is flood damage covered?"')
    print('  python main.py query "My truck was stolen. Can I claim?"')
    print('  python main.py query "How do I file a claim?"')
    print()


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print_usage()
        sys.exit(0)

    command = sys.argv[1].lower()
    
    if command == "ingest":
        pdf_path = " ".join(sys.argv[2:])
        run_ingest(pdf_path)
    elif command == "query":
        # Handle query with optional session_id
        if len(sys.argv) > 3:
            # Last argument is session_id
            session_id = sys.argv[-1]
            question = " ".join(sys.argv[2:-1])
        else:
            question = " ".join(sys.argv[2:])
            session_id = None
        run_query(question, session_id)
    else:
        print(f"\nUnknown command: '{command}'")
        print_usage()
        sys.exit(1)
