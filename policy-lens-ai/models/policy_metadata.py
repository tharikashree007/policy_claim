"""
models/policy_metadata.py

Dataclass representing extracted policy metadata.
Stored in SharedState and populated by PolicyTrackerAgent during ingestion.
"""
from dataclasses import dataclass, field
from typing import Optional
from datetime import date


@dataclass
class PolicyMetadata:
    """Structured metadata extracted from an insurance policy PDF."""

    policy_number: Optional[str] = None
    policy_holder_name: Optional[str] = None
    insurance_company: Optional[str] = None
    policy_type: Optional[str] = None
    premium: Optional[str] = None
    coverage_amount: Optional[str] = None
    start_date: Optional[str] = None
    expiry_date: Optional[str] = None
    nominee: Optional[str] = None

    def is_empty(self) -> bool:
        """Return True if no fields have been populated."""
        return all(v is None for v in self.__dict__.values())

    def to_dict(self) -> dict:
        return {
            "policy_number": self.policy_number,
            "policy_holder_name": self.policy_holder_name,
            "insurance_company": self.insurance_company,
            "policy_type": self.policy_type,
            "premium": self.premium,
            "coverage_amount": self.coverage_amount,
            "start_date": self.start_date,
            "expiry_date": self.expiry_date,
            "nominee": self.nominee,
        }

    @classmethod
    def from_dict(cls, data: dict) -> "PolicyMetadata":
        return cls(**{k: v for k, v in data.items() if k in cls.__dataclass_fields__})
