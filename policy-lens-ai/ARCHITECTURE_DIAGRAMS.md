# PolicyLens AI - Architecture Diagrams

## 1. Complete System Architecture

```mermaid
graph TB
    subgraph "User Interface"
        User[User Query]
    end

    subgraph "Orchestration Layer"
        Orchestrator[Orchestrator Agent<br/>Central Coordinator]
    end

    subgraph "Specialist Agents"
        PE[Policy Explanation Agent<br/>Term Definitions]
        CA[Coverage Analysis Agent<br/>Covered/Excluded Items]
        CE[Claim Eligibility Agent<br/>Eligibility Determination]
        DV[Document Verification Agent<br/>Document Validation]
        RA[Risk Assessment Agent<br/>Risk Analysis]
        CG[Claim Guidance Agent<br/>Claim Process Steps]
    end

    subgraph "Infrastructure Layer"
        RAG[RAG Pipeline<br/>Embedder + Vector Store]
        LLM[LLM Client<br/>Groq API + Llama 3.3]
        Memory[Memory Manager<br/>Conversation State]
        State[State Manager<br/>Shared State]
        Comm[Communication Bus<br/>Agent-to-Agent Messaging]
    end

    subgraph "Data Layer"
        Chroma[ChromaDB<br/>Vector Store]
        Policy[Policy PDF<br/>Document Storage]
    end

    User --> Orchestrator
    Orchestrator --> RAG
    Orchestrator --> LLM
    Orchestrator --> PE
    Orchestrator --> CA
    Orchestrator --> CE
    Orchestrator --> DV
    Orchestrator --> RA
    Orchestrator --> CG
    
    PE --> Memory
    CA --> Memory
    CE --> Memory
    DV --> Memory
    RA --> Memory
    CG --> Memory
    
    PE --> State
    CA --> State
    CE --> State
    DV --> State
    RA --> State
    CG --> State
    
    PE --> Comm
    CA --> Comm
    CE --> Comm
    DV --> Comm
    RA --> Comm
    CG --> Comm
    
    RAG --> Chroma
    RAG --> LLM
    PE --> LLM
    CA --> LLM
    CE --> LLM
    DV --> LLM
    RA --> LLM
    CG --> LLM
    
    RAG --> Policy

    style Orchestrator fill:#ff6b6b
    style PE fill:#4ecdc4
    style CA fill:#4ecdc4
    style CE fill:#4ecdc4
    style DV fill:#4ecdc4
    style RA fill:#4ecdc4
    style CG fill:#4ecdc4
    style Memory fill:#ffe66d
    style State fill:#ffe66d
    style Comm fill:#ffe66d
```

## 2. Agent Interaction Diagram

```mermaid
graph LR
    subgraph "Query Types"
        Q1[Policy Question]
        Q2[Coverage Question]
        Q3[Claim Question]
    end

    subgraph "Agent Workflows"
        WF1[Policy Explanation]
        WF2[Coverage Analysis]
        WF3[Claim Processing]
    end

    subgraph "Agents"
        PE[Policy Explanation]
        CA[Coverage Analysis]
        CE[Claim Eligibility]
        DV[Document Verification]
        RA[Risk Assessment]
        CG[Claim Guidance]
    end

    Q1 --> WF1
    Q2 --> WF2
    Q3 --> WF3

    WF1 --> PE

    WF2 --> PE
    WF2 --> CA

    WF3 --> CA
    WF3 --> CE
    WF3 --> DV
    WF3 --> RA
    WF3 --> CG

    PE -.->|Term Requests| CA
    CA -.->|Term Requests| CE
    DV -.->|Verification Status| RA
    DV -.->|Verification Status| CG
    RA -.->|Risk Level| CG

    style PE fill:#4ecdc4
    style CA fill:#4ecdc4
    style CE fill:#4ecdc4
    style DV fill:#4ecdc4
    style RA fill:#4ecdc4
    style CG fill:#4ecdc4
```

## 3. Shared State Lifecycle Diagram

```mermaid
stateDiagram-v2
    [*] --> Created: Orchestrator.init()
    
    Created --> PolicyContext: RAG retrieves chunks
    PolicyContext --> CoverageAnalysis: Coverage question
    PolicyContext --> EligibilityCheck: Claim question
    
    CoverageAnalysis --> EligibilityCheck: Claim workflow
    CoverageAnalysis --> [*]: Policy question only
    
    EligibilityCheck --> DocumentVerification: Claim workflow
    EligibilityCheck --> [*]: Coverage question only
    
    DocumentVerification --> RiskAssessment: Claim workflow
    DocumentVerification --> [*]: Eligibility check only
    
    RiskAssessment --> ClaimGuidance: Claim workflow
    RiskAssessment --> [*]: Document verification only
    
    ClaimGuidance --> [*]: Complete
    
    note right of Created
        session_id: UUID
        created_at: timestamp
        updated_at: timestamp
    end note
    
    note right of PolicyContext
        retrieved_clauses: List[str]
        last_query: str
        current_intent: str
    end note
    
    note right of CoverageAnalysis
        covered_items: List[str]
        excluded_items: List[str]
        coverage_conditions: Dict
        coverage_result: str
    end note
    
    note right of EligibilityCheck
        claim_eligibility: str
        claim_reasoning: str
        incident_details: Dict
        claim_status: str
    end note
    
    note right of DocumentVerification
        uploaded_documents: List[str]
        required_documents: List[str]
        missing_documents: List[str]
        duplicate_documents: List[str]
        verification_status: str
        verification_report: str
    end note
    
    note right of RiskAssessment
        risk_level: str
        risk_factors: List[str]
        positive_findings: List[str]
        risk_recommendations: List[str]
        risk_assessment_timestamp: datetime
    end note
    
    note right of ClaimGuidance
        claim_guidance: str
        workflow_step: str
        agent_outputs: Dict
    end note
```

## 4. Sequence Diagram - Sample Claim Processing

```mermaid
sequenceDiagram
    participant User
    participant Orchestrator
    participant RAG
    participant PE as PolicyExplanation
    participant CA as CoverageAnalysis
    participant CE as ClaimEligibility
    participant DV as DocumentVerification
    participant RA as RiskAssessment
    participant CG as ClaimGuidance
    participant Memory as MemoryManager
    participant State as StateManager
    participant Comm as CommunicationBus

    User->>Orchestrator: "My truck was damaged in a flood. Can I claim?"
    
    Orchestrator->>Memory: get_or_create_session()
    Memory-->>Orchestrator: ConversationState
    
    Orchestrator->>State: get_or_create_state()
    State-->>Orchestrator: SharedState
    
    Orchestrator->>RAG: query("flood damage claim")
    RAG-->>Orchestrator: 5 relevant chunks
    
    Orchestrator->>Orchestrator: classify() → "claim_eligibility"
    
    Orchestrator->>Orchestrator: determine_execution_plan()
    Note over Orchestrator: Plan: [CA, CE, DV, RA, CG]
    
    Orchestrator->>CA: run(query, chunks, conv_state, shared_state)
    CA->>State: set_coverage_result()
    CA->>Memory: add_message()
    CA-->>Orchestrator: Coverage analysis response
    
    Orchestrator->>CE: run(query, chunks, conv_state, shared_state)
    CE->>State: set_eligibility_result()
    CE->>State: set_incident_details()
    CE->>Memory: add_message()
    CE-->>Orchestrator: Eligibility response
    
    Orchestrator->>DV: run(query, chunks, conv_state, shared_state)
    DV->>State: uploaded_documents
    DV->>State: required_documents
    DV->>State: missing_documents
    DV->>State: verification_status
    DV->>Memory: add_message()
    DV->>Comm: send_message("risk_assessment", "verification_complete")
    DV-->>Orchestrator: Verification report
    
    Orchestrator->>RA: run(query, chunks, conv_state, shared_state)
    RA->>State: risk_level
    RA->>State: risk_factors
    RA->>State: positive_findings
    RA->>State: risk_recommendations
    RA->>Memory: add_message()
    RA->>Comm: send_message("claim_guidance", "risk_assessment_complete")
    RA-->>Orchestrator: Risk assessment report
    
    Orchestrator->>CG: run(query, chunks, conv_state, shared_state)
    CG->>State: claim_guidance
    CG->>State: workflow_step
    CG->>Memory: add_message()
    CG-->>Orchestrator: Claim guidance response
    
    Orchestrator->>Orchestrator: format_multi_agent_response()
    Note over Orchestrator: Combines all responses<br/>with section headers
    
    Orchestrator-->>User: Combined response with:<br/>- Coverage Context<br/>- Eligibility Assessment<br/>- Document Verification<br/>- Risk Assessment<br/>- Claim Guidance
```

## 5. Agent Communication Flow

```mermaid
graph TD
    subgraph "Request Flow"
        CA[Coverage Analysis] -->|Request Term Explanation| PE[Policy Explanation]
        CE[Claim Eligibility] -->|Request Term Explanation| PE
    end
    
    subgraph "Status Updates"
        DV[Document Verification] -->|Verification Complete| RA[Risk Assessment]
        DV -->|Verification Complete| CG[Claim Guidance]
        RA -->|Risk Assessment Complete| CG
    end
    
    subgraph "Communication Bus"
        Comm[Communication Bus]
    end
    
    CA --> Comm
    CE --> Comm
    DV --> Comm
    RA --> Comm
    PE --> Comm
    CG --> Comm
    
    Comm --> PE
    Comm --> RA
    Comm --> CG
    
    style Comm fill:#ffe66d
    style PE fill:#4ecdc4
    style CA fill:#4ecdc4
    style CE fill:#4ecdc4
    style DV fill:#4ecdc4
    style RA fill:#4ecdc4
    style CG fill:#4ecdc4
```

## 6. Workflow Decision Tree

```mermaid
graph TD
    Start[User Query] --> Classify{Classify Intent}
    
    Classify -->|policy_explanation| PE[Policy Explanation Only]
    Classify -->|coverage_analysis| CheckTerms{Asks about terms?}
    Classify -->|claim_eligibility| ClaimWorkflow[Full Claim Workflow]
    Classify -->|claim_guidance| CheckStatus{Claim Status?}
    
    CheckTerms -->|Yes| PE_CA[Policy Explanation → Coverage Analysis]
    CheckTerms -->|No| CA[Coverage Analysis Only]
    
    CheckStatus -->|not_initiated| ClaimWorkflow
    CheckStatus -->|eligible/not_eligible| PartialWorkflow[Verification + Risk + Guidance]
    CheckStatus -->|in_progress| ClaimWorkflow
    
    ClaimWorkflow --> CA1[Coverage Analysis]
    CA1 --> CE1[Claim Eligibility]
    CE1 --> DV1[Document Verification]
    DV1 --> RA1[Risk Assessment]
    RA1 --> CG1[Claim Guidance]
    
    PartialWorkflow --> DV2[Document Verification]
    DV2 --> RA2[Risk Assessment]
    RA2 --> CG2[Claim Guidance]
    
    PE --> End[Return Response]
    PE_CA --> End
    CA --> End
    CG1 --> End
    CG2 --> End
    
    style PE fill:#4ecdc4
    style CA fill:#4ecdc4
    style CE fill:#4ecdc4
    style DV fill:#4ecdc4
    style RA fill:#4ecdc4
    style CG fill:#4ecdc4
```

## Summary

**Total Agents: 7**
1. OrchestratorAgent (Coordinator)
2. PolicyExplanationAgent
3. CoverageAnalysisAgent
4. ClaimEligibilityAgent
5. DocumentVerificationAgent (NEW)
6. RiskAssessmentAgent (NEW)
7. ClaimGuidanceAgent

**Infrastructure Components:**
- RAG Pipeline (Embedder + Vector Store)
- LLM Client (Groq API)
- Memory Manager (Conversation State)
- State Manager (Shared State)
- Communication Bus (Agent-to-Agent Messaging)

**Workflow Patterns:**
- **Policy Question:** PolicyExplanation only
- **Coverage Question:** PolicyExplanation → CoverageAnalysis (if terms asked)
- **Claim Question:** CoverageAnalysis → ClaimEligibility → DocumentVerification → RiskAssessment → ClaimGuidance

**Shared State Fields:**
- 30+ fields across 7 categories
- Updated by each agent independently
- Provides single source of truth for all agents
