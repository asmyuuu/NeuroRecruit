"""
SQLModel database models for NeuroRecruit.
Defines Vacancy, Candidate, and Application tables.
"""

from datetime import datetime
from typing import Optional, List
from sqlmodel import SQLModel, Field, Relationship


class Vacancy(SQLModel, table=True):
    """Job vacancy model with embedding storage."""

    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)  # Owner of the vacancy
    title: str = Field(index=True)
    description: str
    created_at: datetime = Field(default_factory=datetime.utcnow)
    embedding_json: Optional[str] = Field(default=None)  # JSON-serialized vector

    # Salary range (for Adaptive Salary Recommendation)
    salary_min: Optional[int] = Field(default=None)
    salary_max: Optional[int] = Field(default=None)
    salary_currency: Optional[str] = Field(default="KZT")

    # Interview gate: if true, candidates must pass an AI interview before
    # they can apply. Each candidate gets up to `max_interview_attempts` tries.
    requires_interview: bool = Field(default=False)
    max_interview_attempts: int = Field(default=3)

    # Relationship to applications
    applications: List["Application"] = Relationship(back_populates="vacancy")


class Candidate(SQLModel, table=True):
    """Candidate model with resume data and embedding."""
    
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str = Field(default="Unknown")
    email: Optional[str] = Field(default=None)
    phone: Optional[str] = Field(default=None)
    filename: str
    resume_text: str
    embedding_json: Optional[str] = Field(default=None)  # JSON-serialized vector
    
    # Relationship to applications
    applications: List["Application"] = Relationship(back_populates="candidate")


class Application(SQLModel, table=True):
    """Application model linking candidates to vacancies with match score."""
    
    id: Optional[int] = Field(default=None, primary_key=True)
    vacancy_id: int = Field(foreign_key="vacancy.id")
    candidate_id: int = Field(foreign_key="candidate.id")
    match_score: float = Field(default=0.0)  # Cosine similarity as percentage (0-100)
    status: str = Field(default="New")  # "New", "Interview", "Rejected", "Hired"
    applied_at: datetime = Field(default_factory=datetime.utcnow)
    
    # Relationships
    vacancy: Optional[Vacancy] = Relationship(back_populates="applications")
    candidate: Optional[Candidate] = Relationship(back_populates="applications")


class InterviewSession(SQLModel, table=True):
    """A single AI interview attempt.

    Either tied to an existing Application (post-apply attempt) or to a
    vacancy + candidate email pair (pre-apply interview gating).
    """

    id: Optional[int] = Field(default=None, primary_key=True)
    application_id: Optional[int] = Field(default=None, foreign_key="application.id", index=True)
    vacancy_id: Optional[int] = Field(default=None, foreign_key="vacancy.id", index=True)
    candidate_email: Optional[str] = Field(default=None, index=True)
    overall_score: float = Field(default=0.0)
    mode: str = Field(default="rule")  # "openai" or "rule"
    completed_at: datetime = Field(default_factory=datetime.utcnow)


class InterviewQuestionResult(SQLModel, table=True):
    """Per-question result inside an InterviewSession."""

    id: Optional[int] = Field(default=None, primary_key=True)
    session_id: int = Field(foreign_key="interviewsession.id", index=True)
    question: str
    skill: str = Field(default="general")
    answer: str = Field(default="")
    score: int = Field(default=0)
    keyword_coverage: float = Field(default=0.0)
    length_score: float = Field(default=0.0)
    semantic_score: float = Field(default=0.0)
    feedback: str = Field(default="")
    mode: str = Field(default="rule")


class User(SQLModel, table=True):
    """User model for authentication."""

    id: Optional[int] = Field(default=None, primary_key=True)
    email: str = Field(unique=True, index=True)
    hashed_password: str
    name: str
    role: str = Field(default="seeker")  # "seeker" or "recruiter"
    is_active: bool = Field(default=True)
    created_at: datetime = Field(default_factory=datetime.utcnow)

    # Profile fields
    avatar_url: Optional[str] = Field(default=None)
    company: Optional[str] = Field(default=None)
    bio: Optional[str] = Field(default=None)
