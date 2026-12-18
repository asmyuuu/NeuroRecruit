"""
Pydantic schemas for API request/response validation.
"""

from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel


# ============== Vacancy Schemas ==============

class VacancyCreate(BaseModel):
    """Schema for creating a new vacancy."""
    title: str
    description: str
    salary_min: Optional[int] = None
    salary_max: Optional[int] = None
    salary_currency: Optional[str] = "KZT"
    requires_interview: bool = False
    max_interview_attempts: int = 3


class VacancyResponse(BaseModel):
    """Schema for vacancy response with candidate count."""
    id: int
    title: str
    description: str
    created_at: datetime
    candidate_count: int = 0
    salary_min: Optional[int] = None
    salary_max: Optional[int] = None
    salary_currency: Optional[str] = None
    requires_interview: bool = False
    max_interview_attempts: int = 3

    class Config:
        from_attributes = True


class VacancyDetail(BaseModel):
    """Detailed vacancy response."""
    id: int
    title: str
    description: str
    created_at: datetime
    salary_min: Optional[int] = None
    salary_max: Optional[int] = None
    salary_currency: Optional[str] = None
    requires_interview: bool = False
    max_interview_attempts: int = 3

    class Config:
        from_attributes = True


# ============== Candidate Schemas ==============

class CandidateResponse(BaseModel):
    """Schema for candidate with match score."""
    id: int
    name: str
    email: Optional[str]
    phone: Optional[str]
    filename: str
    match_score: float
    status: str
    application_id: int
    
    class Config:
        from_attributes = True


# ============== Stats Schemas ==============

class StatsResponse(BaseModel):
    """Dashboard statistics response."""
    total_vacancies: int
    total_candidates: int
    total_applications: int
    average_match_score: float
    recent_applications: int  # Last 7 days


# ============== Application Schemas ==============

class ApplicationUpdate(BaseModel):
    """Schema for updating application status."""
    status: str


class VacancyUpdate(BaseModel):
    """Schema for updating a vacancy."""
    title: Optional[str] = None
    description: Optional[str] = None
    salary_min: Optional[int] = None
    salary_max: Optional[int] = None
    salary_currency: Optional[str] = None
    requires_interview: Optional[bool] = None
    max_interview_attempts: Optional[int] = None


class CandidateDetail(BaseModel):
    """Detailed candidate info including resume text."""
    id: int
    name: str
    email: Optional[str]
    phone: Optional[str]
    filename: str
    resume_text: str
    match_score: float
    status: str
    application_id: int
    
    class Config:
        from_attributes = True


# ============== Auth Schemas ==============

class UserRegister(BaseModel):
    """Schema for user registration."""
    email: str
    password: str
    name: str
    role: str = "seeker"  # "seeker" or "recruiter"


class UserLogin(BaseModel):
    """Schema for user login."""
    email: str
    password: str


class Token(BaseModel):
    """JWT token response."""
    access_token: str
    token_type: str = "bearer"


class UserResponse(BaseModel):
    """User information response."""
    id: int
    email: str
    name: str
    role: str
    is_active: bool
    created_at: datetime
    avatar_url: Optional[str] = None
    company: Optional[str] = None
    bio: Optional[str] = None

    class Config:
        from_attributes = True


class UserUpdate(BaseModel):
    """Schema for updating user profile."""
    name: Optional[str] = None
    avatar_url: Optional[str] = None
    company: Optional[str] = None
    bio: Optional[str] = None
