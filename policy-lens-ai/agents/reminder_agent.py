"""
agents/reminder_agent.py

ReminderAgent — manages deadline reminders and answers reminder queries.
Delegates all state to ReminderService stored in SharedState.
"""
import logging
import re
from typing import Optional

from langchain_core.messages import SystemMessage, HumanMessage

from agents.base_agent import BaseAgent
from llm.llm_client import LLMClient
from memory.conversation_state import ConversationState
from state.shared_state import SharedState
from models.reminder import ReminderType

logger = logging.getLogger(__name__)


class ReminderAgent(BaseAgent):
    """
    Answers reminder and deadline questions.

    Also auto-creates reminders from policy metadata (expiry date)
    and claim data (survey date, document deadlines) when available.
    """

    PERSONA_EN = (
        "You are an insurance deadline and reminder specialist. "
        "Help users track important dates related to their policy and claims. "
        "Be concise and always highlight overdue items first."
    )

    PERSONA_TA = (
        "நீங்கள் ஒரு காப்பீட்டு காலக்கெடு மற்றும் நினைவூட்டல் நிபுணர். "
        "பாலிசி மற்றும் கோரிக்கைகள் தொடர்பான முக்கியமான தேதிகளை கண்காணிக்க உதவுங்கள்."
    )

    PERSONA = PERSONA_EN

    def __init__(self, llm_client: LLMClient) -> None:
        super().__init__("reminder_agent")
        self.llm = llm_client

    def run(
        self,
        query: str,
        context_chunks: list,
        conversation_state: Optional[ConversationState] = None,
        shared_state: Optional[SharedState] = None,
        language: str = "en",
    ) -> str:
        """Answer reminder queries and auto-populate reminders from known state."""

        # Auto-populate reminders from known metadata
        if shared_state:
            self._auto_populate_reminders(shared_state)

        if shared_state and shared_state.reminder_service:
            svc = shared_state.reminder_service
            q = query.lower()

            # List all reminders
            if any(kw in q for kw in ("reminder", "deadline", "upcoming", "what reminders")):
                summary = svc.summary_text(language)
                response = (
                    f"Your reminders:\n\n{summary}"
                    if language == "en"
                    else f"உங்கள் நினைவூட்டல்கள்:\n\n{summary}"
                )
                self._update_states(query, response, conversation_state, shared_state)
                return response

            # Overdue items
            if any(kw in q for kw in ("overdue", "missed", "past due")):
                overdue = svc.get_overdue()
                if overdue:
                    items = "\n".join(f"🚨 {r.title} — was due {r.due_date}" for r in overdue)
                    response = f"Overdue items:\n{items}" if language == "en" else f"காலாவதியான நினைவூட்டல்கள்:\n{items}"
                else:
                    response = (
                        "No overdue items. You are on track!"
                        if language == "en"
                        else "காலாவதியான நினைவூட்டல்கள் இல்லை. நீங்கள் சரியான பாதையில் இருக்கிறீர்கள்!"
                    )
                self._update_states(query, response, conversation_state, shared_state)
                return response

            # Add reminder from query
            if any(kw in q for kw in ("add reminder", "set reminder", "remind me")):
                response = self._handle_add_reminder(query, svc, language)
                self._update_states(query, response, conversation_state, shared_state)
                return response

        # LLM fallback
        context = self._format_context(context_chunks)
        system_prompt = self._build_system_prompt(self.PERSONA_EN, self.PERSONA_TA, language)
        messages = [
            SystemMessage(content=system_prompt),
            HumanMessage(content=context),
            HumanMessage(content=f"Question: {query}"),
        ]
        response = self.llm.invoke(messages)
        self._update_states(query, response, conversation_state, shared_state)
        return response

    def _auto_populate_reminders(self, shared_state: SharedState) -> None:
        """Create reminders from policy metadata and claim data if not already set."""
        if not shared_state.reminder_service:
            return
        svc = shared_state.reminder_service
        existing_titles = {r.title for r in svc.get_all()}

        # Policy expiry reminder
        meta = shared_state.extracted_policy_metadata
        if meta and meta.expiry_date:
            title = "Policy Expiry"
            if title not in existing_titles:
                try:
                    svc.add_reminder(
                        title=title,
                        due_date=self._normalise_date(meta.expiry_date),
                        reminder_type=ReminderType.POLICY_EXPIRY,
                        description=f"Policy expires on {meta.expiry_date}. Renew before this date.",
                    )
                    logger.info("Auto-created policy expiry reminder")
                except Exception as e:
                    logger.warning("Could not create expiry reminder: %s", e)

        # Claim survey reminder
        if shared_state.claim_tracker:
            latest = shared_state.claim_tracker.get_latest_claim()
            if latest and latest.survey_date:
                title = f"Survey — {latest.claim_id}"
                if title not in existing_titles:
                    try:
                        svc.add_reminder(
                            title=title,
                            due_date=self._normalise_date(latest.survey_date),
                            reminder_type=ReminderType.SURVEY_DATE,
                            claim_id=latest.claim_id,
                        )
                    except Exception as e:
                        logger.warning("Could not create survey reminder: %s", e)

    def _handle_add_reminder(self, query: str, svc, language: str) -> str:
        """Parse a natural-language add-reminder request."""
        date_match = re.search(r"(\d{4}-\d{2}-\d{2}|\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})", query)
        if date_match:
            due_date = self._normalise_date(date_match.group(1))
            title = re.sub(r"add reminder|set reminder|remind me", "", query, flags=re.IGNORECASE).strip()
            title = re.sub(r"\s+", " ", title).strip(" .,-")
            svc.add_reminder(title=title or "Reminder", due_date=due_date)
            return (
                f"Reminder set: '{title}' on {due_date}"
                if language == "en"
                else f"நினைவூட்டல் அமைக்கப்பட்டது: '{title}' — {due_date}"
            )
        return (
            "Please include a date (YYYY-MM-DD) in your reminder request."
            if language == "en"
            else "நினைவூட்டல் கோரிக்கையில் தேதி (YYYY-MM-DD) சேர்க்கவும்."
        )

    @staticmethod
    def _normalise_date(date_str: str) -> str:
        """Attempt to normalise various date formats to YYYY-MM-DD."""
        for fmt in ("%d/%m/%Y", "%d-%m-%Y", "%Y-%m-%d", "%d/%m/%y", "%d-%m-%y"):
            try:
                from datetime import datetime
                return datetime.strptime(date_str.strip(), fmt).strftime("%Y-%m-%d")
            except ValueError:
                continue
        return date_str  # Return as-is if parsing fails

    def _update_states(
        self,
        query: str,
        response: str,
        conversation_state: Optional[ConversationState],
        shared_state: Optional[SharedState],
    ) -> None:
        if conversation_state:
            conversation_state.add_message("user", query)
            conversation_state.add_message("agent", response, "reminder_agent")
            conversation_state.record_agent_call("reminder_agent")
        if shared_state:
            shared_state.agent_outputs["reminder_agent"] = response
