"""
NeuroRecruit - AI-Powered Applicant Tracking System
FastAPI Main Application

Endpoints:
- POST /vacancies/ - Create vacancy
- GET /vacancies/ - List all vacancies
- GET /vacancies/{id} - Get vacancy details
- POST /upload/{vacancy_id} - Upload resume PDF
- GET /vacancies/{id}/candidates - Get ranked candidates
- PATCH /applications/{id} - Update application status
- GET /stats - Dashboard statistics
"""

import os
from contextlib import asynccontextmanager
from datetime import datetime, timedelta
from typing import List

from dotenv import load_dotenv
load_dotenv()  # load OPENAI_API_KEY etc from backend/.env

from fastapi import FastAPI, Depends, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlmodel import Session, select, func

from app.database import create_db_and_tables, get_session
from app.models import Vacancy, Candidate, Application, User, InterviewSession, InterviewQuestionResult
from app.schemas import (
    VacancyCreate, VacancyResponse, VacancyDetail, VacancyUpdate,
    CandidateResponse, CandidateDetail, StatsResponse, ApplicationUpdate
)
from app.ai_service import ai_service
from app.salary_service import recommend_salary
from app.llm_service import (
    chat_about_application,
    generate_interview_questions,
    score_interview_answer,
    generate_recruiter_verdict,
)


# Create uploads directory
UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "..", "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)

# Avatar uploads directory
AVATAR_DIR = os.path.join(UPLOAD_DIR, "avatars")
os.makedirs(AVATAR_DIR, exist_ok=True)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan handler - runs on startup and shutdown."""
    # Startup: Create database tables
    print("Starting NeuroRecruit API...")
    create_db_and_tables()
    
    # Pre-load the AI model
    _ = ai_service.model
    print("AI Service initialized!")
    
    yield
    
    # Shutdown
    print("Shutting down NeuroRecruit API...")


# Create FastAPI app
app = FastAPI(
    title="NeuroRecruit API",
    description="AI-Powered Applicant Tracking System",
    version="1.0.0",
    lifespan=lifespan
)

# CORS configuration for frontend
app.add_middleware(
    CORSMiddleware,
    # Allow any localhost / 127.0.0.1 origin in dev (any port the preview uses)
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve uploaded files (avatars) statically
app.mount("/static/avatars", StaticFiles(directory=AVATAR_DIR), name="avatars")


# ============== Auth Endpoints ==============

from app.schemas import UserRegister, UserLogin, Token, UserResponse, UserUpdate
from app.auth import get_password_hash, verify_password, create_access_token, get_current_user


@app.post("/auth/register", response_model=UserResponse)
def register(user_data: UserRegister, session: Session = Depends(get_session)):
    """Register a new user."""
    
    # Check if email already exists
    existing = session.exec(select(User).where(User.email == user_data.email)).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Create user
    user = User(
        email=user_data.email,
        hashed_password=get_password_hash(user_data.password),
        name=user_data.name,
        role=user_data.role
    )
    
    session.add(user)
    session.commit()
    session.refresh(user)
    
    return user


@app.post("/auth/login", response_model=Token)
def login(login_data: UserLogin, session: Session = Depends(get_session)):
    """Login and get JWT token."""
    
    user = session.exec(select(User).where(User.email == login_data.email)).first()
    
    if not user or not verify_password(login_data.password, user.hashed_password):
        raise HTTPException(
            status_code=401,
            detail="Incorrect email or password"
        )
    
    if not user.is_active:
        raise HTTPException(status_code=400, detail="User account is disabled")
    
    access_token = create_access_token(data={"sub": user.email})
    return Token(access_token=access_token)


@app.get("/auth/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_user)):
    """Get current user info."""
    return current_user


@app.patch("/auth/me", response_model=UserResponse)
async def update_me(
    update: UserUpdate,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """Update current user's profile."""
    if update.name is not None:
        current_user.name = update.name
    if update.avatar_url is not None:
        current_user.avatar_url = update.avatar_url or None
    if update.company is not None:
        current_user.company = update.company or None
    if update.bio is not None:
        current_user.bio = update.bio or None

    session.add(current_user)
    session.commit()
    session.refresh(current_user)
    return current_user


@app.post("/auth/me/avatar", response_model=UserResponse)
async def upload_avatar(
    file: UploadFile = File(...),
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """Upload an image as the current user's avatar.

    Accepted: jpg/jpeg/png/webp/gif. Stored in uploads/avatars/<user_id>.<ext>.
    Returns the updated user with the new avatar_url pointing at /static/avatars.
    """
    allowed = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif"}
    if file.content_type not in allowed:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported image type: {file.content_type}. Use JPG, PNG, WebP, or GIF.",
        )

    data = await file.read()
    if len(data) > 4 * 1024 * 1024:  # 4 MB
        raise HTTPException(status_code=400, detail="File too large (max 4 MB)")

    ext = allowed[file.content_type]
    # Remove any old avatar files for this user (different ext is possible)
    for existing_ext in allowed.values():
        old = os.path.join(AVATAR_DIR, f"{current_user.id}.{existing_ext}")
        if os.path.exists(old):
            try:
                os.remove(old)
            except OSError:
                pass

    filename = f"{current_user.id}.{ext}"
    path = os.path.join(AVATAR_DIR, filename)
    with open(path, "wb") as f:
        f.write(data)

    # Cache-bust with a timestamp so the browser picks up the new image immediately
    current_user.avatar_url = f"/static/avatars/{filename}?v={int(datetime.utcnow().timestamp())}"
    session.add(current_user)
    session.commit()
    session.refresh(current_user)
    return current_user


# ============== Demo Endpoints (no auth) ==============

DEMO_VACANCIES = [
    {
        "id": "junior-python",
        "title": "Junior Python Developer",
        "description": (
            "We are looking for a Junior Python Developer to join our backend team. "
            "Required skills: Python, FastAPI or Django, SQL, Git, REST API. "
            "Nice to have: Docker, PostgreSQL, basic understanding of Linux. "
            "Responsibilities: develop backend services, write unit tests, "
            "participate in code reviews. Salary range: 300k - 700k KZT."
        ),
    },
    {
        "id": "middle-react",
        "title": "Middle React Developer",
        "description": (
            "We are hiring a Middle React Developer. Required: React, TypeScript, "
            "Redux or Zustand, Tailwind CSS, REST API integration, Git. "
            "Nice to have: Next.js, GraphQL, Jest, Cypress. "
            "Responsibilities: build SPA features, optimize performance, mentor juniors. "
            "Salary range: 800k - 1.4M KZT."
        ),
    },
    {
        "id": "ml-engineer",
        "title": "Machine Learning Engineer",
        "description": (
            "Looking for an ML Engineer with strong Python skills. Required: Python, "
            "PyTorch or TensorFlow, scikit-learn, NumPy, Pandas, NLP basics. "
            "Nice to have: Hugging Face transformers, Docker, AWS, MLOps. "
            "Responsibilities: build and deploy ML models, work with embeddings and LLMs. "
            "Salary range: 1.2M - 2.2M KZT."
        ),
    },
]

DEMO_RESUME_SAMPLE = (
    "John Doe\n"
    "Junior Python Developer\n"
    "Email: john.doe@example.com\n"
    "Phone: +7 700 123 4567\n\n"
    "Summary: Backend developer with 1.5 years of commercial experience. "
    "Built REST APIs with FastAPI and Django. Comfortable with PostgreSQL, "
    "Git, Docker, and Linux. Wrote unit tests with pytest and integration "
    "tests for microservices.\n\n"
    "Skills: Python, FastAPI, Django, SQL, PostgreSQL, Git, Docker, "
    "REST API, pytest, Linux, JWT, OAuth.\n\n"
    "Experience:\n"
    "- Backend Developer at FinTech Startup (2023-2024): developed REST APIs, "
    "wrote tests, deployed to AWS using Docker.\n"
    "- Intern at IT Company (2022-2023): bug fixes, internal tools in Python.\n\n"
    "Education: BSc in Computer Science, KBTU, 2023."
)


@app.get("/demo/vacancies")
def demo_vacancies():
    """Get pre-built demo vacancies (no auth)."""
    return [
        {"id": v["id"], "title": v["title"], "description": v["description"]}
        for v in DEMO_VACANCIES
    ]


@app.get("/demo/sample-resume")
def demo_sample_resume():
    """Get a sample resume text (no auth)."""
    return {"text": DEMO_RESUME_SAMPLE}


@app.post("/demo/match")
async def demo_match(
    vacancy_id: str,
    file: UploadFile = File(None),
):
    """
    Run a demo match without authentication.
    Accepts a PDF file OR uses the sample resume if no file is provided.
    """
    vacancy = next((v for v in DEMO_VACANCIES if v["id"] == vacancy_id), None)
    if not vacancy:
        raise HTTPException(status_code=404, detail="Demo vacancy not found")

    # Get resume text: from uploaded PDF or sample
    if file is not None:
        if not file.filename.lower().endswith('.pdf'):
            raise HTTPException(status_code=400, detail="Only PDF files are allowed")
        file_bytes = await file.read()
        resume_text = ai_service.extract_text_from_pdf(file_bytes)
        if not resume_text:
            raise HTTPException(status_code=400, detail="Could not extract text from PDF")
        source = "uploaded"
    else:
        resume_text = DEMO_RESUME_SAMPLE
        source = "sample"

    # Compute match score
    resume_embedding = ai_service.generate_embedding(resume_text)
    vacancy_embedding = ai_service.generate_embedding(
        f"{vacancy['title']} {vacancy['description']}"
    )
    match_score = ai_service.calculate_similarity(resume_embedding, vacancy_embedding)

    # Skills analysis
    candidate_skills = ai_service.extract_skills(resume_text)
    vacancy_skills = ai_service.extract_skills(vacancy["description"])
    skills_result = ai_service.match_skills(candidate_skills, vacancy_skills)

    return {
        "vacancy_title": vacancy["title"],
        "match_score": match_score,
        "source": source,
        "candidate_skills": candidate_skills,
        "vacancy_skills": vacancy_skills,
        "matched_skills": skills_result["matched"],
        "missing_skills": skills_result["missing"],
        "extra_skills": skills_result["extra"],
        "skills_match_percentage": skills_result["match_percentage"],
        "total_required": skills_result["total_required"],
        "total_matched": skills_result["total_matched"],
    }


# ============== Public Endpoints (for Job Seekers) ==============

@app.get("/public/vacancies", response_model=List[VacancyResponse])
def get_public_vacancies(session: Session = Depends(get_session)):
    """Get all vacancies (public - for job seekers to browse)."""
    
    vacancies = session.exec(select(Vacancy).order_by(Vacancy.created_at.desc())).all()
    
    result = []
    for vacancy in vacancies:
        count_stmt = select(func.count(Application.id)).where(
            Application.vacancy_id == vacancy.id
        )
        candidate_count = session.exec(count_stmt).one()
        
        result.append(VacancyResponse(
            id=vacancy.id,
            title=vacancy.title,
            description=vacancy.description,
            created_at=vacancy.created_at,
            candidate_count=candidate_count,
            salary_min=vacancy.salary_min,
            salary_max=vacancy.salary_max,
            salary_currency=vacancy.salary_currency,
            requires_interview=vacancy.requires_interview,
            max_interview_attempts=vacancy.max_interview_attempts,
        ))
    
    return result


@app.get("/public/vacancies/{vacancy_id}", response_model=VacancyDetail)
def get_public_vacancy(vacancy_id: int, session: Session = Depends(get_session)):
    """Get a specific vacancy (public - for job seekers)."""
    
    vacancy = session.get(Vacancy, vacancy_id)
    if not vacancy:
        raise HTTPException(status_code=404, detail="Vacancy not found")
    
    return vacancy


@app.post("/public/vacancies/{vacancy_id}/apply")
async def apply_to_vacancy(
    vacancy_id: int,
    file: UploadFile = File(...),
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """Apply to a vacancy (for job seekers - upload their resume).

    If the vacancy requires an AI interview, this endpoint refuses — the
    seeker must use the interview-gated flow instead.
    """

    # Check if user is a seeker
    if current_user.role != "seeker":
        raise HTTPException(status_code=403, detail="Only job seekers can apply to vacancies")

    # Validate vacancy exists
    vacancy = session.get(Vacancy, vacancy_id)
    if not vacancy:
        raise HTTPException(status_code=404, detail="Vacancy not found")

    if vacancy.requires_interview:
        raise HTTPException(
            status_code=400,
            detail="This vacancy requires an AI Interview before applying.",
        )

    # Check if already applied
    existing = session.exec(
        select(Application)
        .join(Candidate)
        .where(
            Application.vacancy_id == vacancy_id,
            Candidate.email == current_user.email
        )
    ).first()

    if existing:
        raise HTTPException(status_code=400, detail="You have already applied to this vacancy")
    
    # Validate file type
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Only PDF files are allowed")
    
    # Read file content
    file_bytes = await file.read()
    
    # Extract text from PDF
    resume_text = ai_service.extract_text_from_pdf(file_bytes)
    if not resume_text:
        raise HTTPException(status_code=400, detail="Could not extract text from PDF")
    
    # Extract contact information
    contact_info = ai_service.extract_contact_info(resume_text)
    
    # Generate embedding for resume
    resume_embedding = ai_service.generate_embedding(resume_text)
    
    # Get vacancy embedding
    vacancy_embedding = ai_service.json_to_embedding(vacancy.embedding_json)
    
    # Calculate match score
    match_score = ai_service.calculate_similarity(resume_embedding, vacancy_embedding)
    
    # Create candidate (using current user's info)
    candidate = Candidate(
        name=current_user.name,
        email=current_user.email,
        phone=contact_info.get("phone"),
        filename=file.filename,
        resume_text=resume_text,
        embedding_json=ai_service.embedding_to_json(resume_embedding)
    )
    
    session.add(candidate)
    session.commit()
    session.refresh(candidate)
    
    # Create application
    application = Application(
        vacancy_id=vacancy_id,
        candidate_id=candidate.id,
        match_score=match_score
    )
    
    session.add(application)
    session.commit()
    session.refresh(application)
    
    return {
        "message": "Application submitted successfully",
        "match_score": match_score,
        "application_id": application.id
    }


@app.get("/public/my-applications")
async def get_my_applications(
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """Get all applications for the current job seeker."""
    
    # Check if user is a seeker
    if current_user.role != "seeker":
        raise HTTPException(status_code=403, detail="Only job seekers can view applications")
    
    # Get applications where candidate email matches current user
    statement = (
        select(Application, Candidate, Vacancy)
        .join(Candidate, Application.candidate_id == Candidate.id)
        .join(Vacancy, Application.vacancy_id == Vacancy.id)
        .where(Candidate.email == current_user.email)
        .order_by(Application.applied_at.desc())
    )
    
    results = session.exec(statement).all()
    
    applications = []
    for application, candidate, vacancy in results:
        applications.append({
            "id": application.id,
            "vacancy_id": vacancy.id,
            "vacancy_title": vacancy.title,
            "vacancy_description": vacancy.description,
            "match_score": application.match_score,
            "status": application.status,
            "applied_at": application.applied_at.isoformat(),
            "status_color": get_status_info(application.status)
        })
    
    return applications


def get_status_info(status: str) -> dict:
    """Get status display info."""
    status_map = {
        "New": {"color": "blue", "label": "Under Review", "icon": "clock"},
        "Interview": {"color": "yellow", "label": "Interview Scheduled", "icon": "calendar"},
        "Hired": {"color": "green", "label": "Hired!", "icon": "check"},
        "Rejected": {"color": "red", "label": "Not Selected", "icon": "x"}
    }
    return status_map.get(status, {"color": "gray", "label": status, "icon": "help"})


# ============== Recruiter Vacancy Endpoints ==============

@app.post("/vacancies/", response_model=VacancyDetail)
async def create_vacancy(
    vacancy: VacancyCreate,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """Create a new job vacancy and generate its embedding."""
    
    # Generate embedding for the job description
    description_text = f"{vacancy.title} {vacancy.description}"
    embedding = ai_service.generate_embedding(description_text)
    
    # Create vacancy record with owner
    db_vacancy = Vacancy(
        user_id=current_user.id,
        title=vacancy.title,
        description=vacancy.description,
        embedding_json=ai_service.embedding_to_json(embedding),
        salary_min=vacancy.salary_min,
        salary_max=vacancy.salary_max,
        salary_currency=vacancy.salary_currency or "KZT",
        requires_interview=vacancy.requires_interview,
        max_interview_attempts=vacancy.max_interview_attempts or 3,
    )
    
    session.add(db_vacancy)
    session.commit()
    session.refresh(db_vacancy)
    
    return db_vacancy


@app.get("/vacancies/", response_model=List[VacancyResponse])
async def list_vacancies(
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """Get all vacancies for current user with candidate counts."""
    
    # Only get vacancies belonging to current user
    vacancies = session.exec(
        select(Vacancy)
        .where(Vacancy.user_id == current_user.id)
        .order_by(Vacancy.created_at.desc())
    ).all()
    
    result = []
    for vacancy in vacancies:
        # Count candidates for this vacancy
        count_stmt = select(func.count(Application.id)).where(
            Application.vacancy_id == vacancy.id
        )
        candidate_count = session.exec(count_stmt).one()
        
        result.append(VacancyResponse(
            id=vacancy.id,
            title=vacancy.title,
            description=vacancy.description,
            created_at=vacancy.created_at,
            candidate_count=candidate_count,
            salary_min=vacancy.salary_min,
            salary_max=vacancy.salary_max,
            salary_currency=vacancy.salary_currency,
            requires_interview=vacancy.requires_interview,
            max_interview_attempts=vacancy.max_interview_attempts,
        ))
    
    return result


@app.get("/vacancies/{vacancy_id}", response_model=VacancyDetail)
async def get_vacancy(
    vacancy_id: int,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """Get a specific vacancy by ID (only if owned by current user)."""
    
    vacancy = session.get(Vacancy, vacancy_id)
    if not vacancy:
        raise HTTPException(status_code=404, detail="Vacancy not found")
    
    # Check ownership
    if vacancy.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    return vacancy


@app.put("/vacancies/{vacancy_id}", response_model=VacancyDetail)
async def update_vacancy(
    vacancy_id: int,
    update: VacancyUpdate,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """Update a vacancy's title and/or description."""
    
    vacancy = session.get(Vacancy, vacancy_id)
    if not vacancy:
        raise HTTPException(status_code=404, detail="Vacancy not found")
    
    # Check ownership
    if vacancy.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Update fields if provided
    if update.title is not None:
        vacancy.title = update.title
    if update.description is not None:
        vacancy.description = update.description
    if update.salary_min is not None:
        vacancy.salary_min = update.salary_min
    if update.salary_max is not None:
        vacancy.salary_max = update.salary_max
    if update.salary_currency is not None:
        vacancy.salary_currency = update.salary_currency
    if update.requires_interview is not None:
        vacancy.requires_interview = update.requires_interview
    if update.max_interview_attempts is not None:
        vacancy.max_interview_attempts = update.max_interview_attempts

    # Re-generate embedding if description changed
    if update.title is not None or update.description is not None:
        description_text = f"{vacancy.title} {vacancy.description}"
        embedding = ai_service.generate_embedding(description_text)
        vacancy.embedding_json = ai_service.embedding_to_json(embedding)
    
    session.add(vacancy)
    session.commit()
    session.refresh(vacancy)
    
    return vacancy


@app.delete("/vacancies/{vacancy_id}")
async def delete_vacancy(
    vacancy_id: int,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """Delete a vacancy and all its applications."""
    
    vacancy = session.get(Vacancy, vacancy_id)
    if not vacancy:
        raise HTTPException(status_code=404, detail="Vacancy not found")
    
    # Check ownership
    if vacancy.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Delete all applications for this vacancy
    applications = session.exec(
        select(Application).where(Application.vacancy_id == vacancy_id)
    ).all()
    for app in applications:
        session.delete(app)
    
    # Delete vacancy
    session.delete(vacancy)
    session.commit()
    
    return {"message": "Vacancy deleted successfully"}


# ============== Candidate Detail Endpoint ==============

@app.get("/candidates/{candidate_id}", response_model=CandidateDetail)
def get_candidate_detail(
    candidate_id: int,
    vacancy_id: int,
    session: Session = Depends(get_session)
):
    """Get detailed candidate info including resume text."""
    
    # Get candidate
    candidate = session.get(Candidate, candidate_id)
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")
    
    # Get application for this vacancy
    application = session.exec(
        select(Application).where(
            Application.candidate_id == candidate_id,
            Application.vacancy_id == vacancy_id
        )
    ).first()
    
    if not application:
        raise HTTPException(status_code=404, detail="Application not found")
    
    return CandidateDetail(
        id=candidate.id,
        name=candidate.name,
        email=candidate.email,
        phone=candidate.phone,
        filename=candidate.filename,
        resume_text=candidate.resume_text,
        match_score=application.match_score,
        status=application.status,
        application_id=application.id
    )


# ============== Resume Download Endpoint ==============

@app.get("/candidates/{candidate_id}/resume")
async def download_resume(
    candidate_id: int,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """Download the original PDF resume for a candidate."""
    from fastapi.responses import FileResponse
    
    # Get candidate
    candidate = session.get(Candidate, candidate_id)
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")
    
    # Construct file path
    file_path = os.path.join(UPLOAD_DIR, candidate.filename)
    
    # Check if file exists
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="Resume file not found")
    
    return FileResponse(
        path=file_path,
        filename=candidate.filename,
        media_type="application/pdf"
    )


# ============== CSV Export Endpoint ==============

@app.get("/vacancies/{vacancy_id}/export")
async def export_candidates_csv(
    vacancy_id: int,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """Export candidates for a vacancy as CSV."""
    import csv
    import io
    from fastapi.responses import StreamingResponse
    
    # Validate vacancy exists
    vacancy = session.get(Vacancy, vacancy_id)
    if not vacancy:
        raise HTTPException(status_code=404, detail="Vacancy not found")
    
    # Check ownership
    if vacancy.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Get all candidates for this vacancy
    statement = (
        select(Application, Candidate)
        .join(Candidate, Application.candidate_id == Candidate.id)
        .where(Application.vacancy_id == vacancy_id)
        .order_by(Application.match_score.desc())
    )
    results = session.exec(statement).all()
    
    # Create CSV in memory
    output = io.StringIO()
    writer = csv.writer(output)
    
    # Write header
    writer.writerow(["Rank", "Name", "Email", "Phone", "Match Score", "Status", "Filename"])
    
    # Write data
    for rank, (application, candidate) in enumerate(results, 1):
        writer.writerow([
            rank,
            candidate.name,
            candidate.email or "",
            candidate.phone or "",
            f"{application.match_score:.1f}%",
            application.status,
            candidate.filename
        ])
    
    # Return as streaming response
    output.seek(0)
    filename = f"candidates_{vacancy.title.replace(' ', '_')}.csv"
    
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


# ============== Resume Upload Endpoint ==============

@app.post("/upload/{vacancy_id}")
async def upload_resume(
    vacancy_id: int,
    file: UploadFile = File(...),
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """
    Upload a PDF resume, parse it, and create an application.
    
    Process:
    1. Validate vacancy exists
    2. Read and parse PDF
    3. Extract text and contact info
    4. Generate embedding
    5. Calculate match score
    6. Save candidate and application
    """
    
    # Validate vacancy exists
    vacancy = session.get(Vacancy, vacancy_id)
    if not vacancy:
        raise HTTPException(status_code=404, detail="Vacancy not found")
    
    # Check ownership
    if vacancy.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Validate file type
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Only PDF files are allowed")
    
    # Read file content
    file_bytes = await file.read()
    
    # Extract text from PDF
    resume_text = ai_service.extract_text_from_pdf(file_bytes)
    if not resume_text:
        raise HTTPException(status_code=400, detail="Could not extract text from PDF")
    
    # Extract contact information
    contact_info = ai_service.extract_contact_info(resume_text)
    
    # Generate embedding for resume
    resume_embedding = ai_service.generate_embedding(resume_text)
    
    # Get vacancy embedding
    vacancy_embedding = ai_service.json_to_embedding(vacancy.embedding_json)
    
    # Calculate match score
    match_score = ai_service.calculate_similarity(resume_embedding, vacancy_embedding)
    
    # Save PDF to uploads directory
    file_path = os.path.join(UPLOAD_DIR, file.filename)
    with open(file_path, "wb") as f:
        f.write(file_bytes)
    
    # Create candidate record
    candidate = Candidate(
        name=contact_info["name"],
        email=contact_info["email"],
        phone=contact_info["phone"],
        filename=file.filename,
        resume_text=resume_text,
        embedding_json=ai_service.embedding_to_json(resume_embedding)
    )
    
    session.add(candidate)
    session.commit()
    session.refresh(candidate)
    
    # Create application record
    application = Application(
        vacancy_id=vacancy_id,
        candidate_id=candidate.id,
        match_score=match_score,
        status="New"
    )
    
    session.add(application)
    session.commit()
    session.refresh(application)
    
    return {
        "message": "Resume uploaded successfully",
        "candidate_id": candidate.id,
        "candidate_name": candidate.name,
        "match_score": match_score,
        "application_id": application.id
    }


# ============== Candidates Endpoint ==============

@app.get("/vacancies/{vacancy_id}/candidates", response_model=List[CandidateResponse])
async def get_candidates(
    vacancy_id: int,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """Get all candidates for a vacancy, sorted by match score (highest first)."""
    
    # Validate vacancy exists
    vacancy = session.get(Vacancy, vacancy_id)
    if not vacancy:
        raise HTTPException(status_code=404, detail="Vacancy not found")
    
    # Check ownership
    if vacancy.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Query applications with candidates, ordered by match score
    statement = (
        select(Application, Candidate)
        .join(Candidate, Application.candidate_id == Candidate.id)
        .where(Application.vacancy_id == vacancy_id)
        .order_by(Application.match_score.desc())
    )
    
    results = session.exec(statement).all()
    
    candidates = []
    for application, candidate in results:
        candidates.append(CandidateResponse(
            id=candidate.id,
            name=candidate.name,
            email=candidate.email,
            phone=candidate.phone,
            filename=candidate.filename,
            match_score=application.match_score,
            status=application.status,
            application_id=application.id
        ))
    
    return candidates


# ============== Application Status Update ==============

@app.patch("/applications/{application_id}")
def update_application_status(
    application_id: int,
    update: ApplicationUpdate,
    session: Session = Depends(get_session)
):
    """Update the status of an application."""
    
    application = session.get(Application, application_id)
    if not application:
        raise HTTPException(status_code=404, detail="Application not found")
    
    valid_statuses = ["New", "Interview", "Rejected", "Hired"]
    if update.status not in valid_statuses:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid status. Must be one of: {valid_statuses}"
        )
    
    application.status = update.status
    session.add(application)
    session.commit()
    session.refresh(application)
    
    return {"message": "Status updated", "status": application.status}


# ============== Skills Matching Endpoint ==============

@app.get("/candidates/{candidate_id}/skills-match")
async def get_skills_match(
    candidate_id: int,
    vacancy_id: int,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """
    Get skills matching analysis between a candidate and vacancy.
    Uses AI to extract skills from resume and job description,
    then compares them to show matches, gaps, and extra skills.
    """
    
    # Get candidate
    candidate = session.get(Candidate, candidate_id)
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")
    
    # Get vacancy
    vacancy = session.get(Vacancy, vacancy_id)
    if not vacancy:
        raise HTTPException(status_code=404, detail="Vacancy not found")
    
    # Check ownership
    if vacancy.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Extract skills from both texts
    candidate_skills = ai_service.extract_skills(candidate.resume_text)
    vacancy_skills = ai_service.extract_skills(vacancy.description)
    
    # Get matching analysis
    match_result = ai_service.match_skills(candidate_skills, vacancy_skills)
    
    return {
        "candidate_name": candidate.name,
        "vacancy_title": vacancy.title,
        "candidate_skills": candidate_skills,
        "vacancy_skills": vacancy_skills,
        "matched_skills": match_result["matched"],
        "missing_skills": match_result["missing"],
        "extra_skills": match_result["extra"],
        "skills_match_percentage": match_result["match_percentage"],
        "total_required": match_result["total_required"],
        "total_matched": match_result["total_matched"]
    }


# ============== Adaptive Salary Endpoint ==============

@app.get("/applications/{application_id}/salary-recommendation")
async def get_salary_recommendation(
    application_id: int,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """Get an adaptive salary recommendation for an application."""
    application = session.get(Application, application_id)
    if not application:
        raise HTTPException(status_code=404, detail="Application not found")

    vacancy = session.get(Vacancy, application.vacancy_id)
    if not vacancy:
        raise HTTPException(status_code=404, detail="Vacancy not found")

    # Only the vacancy owner may view recommendations
    if vacancy.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")

    return recommend_salary(
        match_score=application.match_score,
        salary_min=vacancy.salary_min,
        salary_max=vacancy.salary_max,
        salary_currency=vacancy.salary_currency,
    )


# ============== Stats Endpoint ==============

@app.get("/stats", response_model=StatsResponse)
def get_stats(session: Session = Depends(get_session)):
    """Get dashboard statistics."""
    
    # Total vacancies
    total_vacancies = session.exec(select(func.count(Vacancy.id))).one()
    
    # Total unique candidates
    total_candidates = session.exec(select(func.count(Candidate.id))).one()
    
    # Total applications
    total_applications = session.exec(select(func.count(Application.id))).one()
    
    # Average match score
    avg_score_result = session.exec(
        select(func.avg(Application.match_score))
    ).one()
    average_match_score = round(avg_score_result or 0, 2)
    
    # Applications in the last 7 days
    week_ago = datetime.utcnow() - timedelta(days=7)
    recent_stmt = select(func.count(Application.id)).where(
        Application.applied_at >= week_ago
    )
    recent_applications = session.exec(recent_stmt).one()
    
    return StatsResponse(
        total_vacancies=total_vacancies,
        total_candidates=total_candidates,
        total_applications=total_applications,
        average_match_score=average_match_score,
        recent_applications=recent_applications
    )


# ============== AI Chat (Q&A) Endpoints ==============

from pydantic import BaseModel as _BM


class ChatTurn(_BM):
    role: str
    content: str


class ChatAskRequest(_BM):
    application_id: int
    question: str
    history: List[ChatTurn] = []


def _build_chat_context(session: Session, application: Application) -> dict:
    """Compute the context dict (skills, score, vacancy info, latest interview)."""
    candidate = session.get(Candidate, application.candidate_id)
    vacancy = session.get(Vacancy, application.vacancy_id)
    candidate_skills = ai_service.extract_skills(candidate.resume_text) if candidate else []
    vacancy_skills = ai_service.extract_skills(vacancy.description) if vacancy else []
    skills_match = ai_service.match_skills(candidate_skills, vacancy_skills)

    latest_iv = session.exec(
        select(InterviewSession)
        .where(InterviewSession.application_id == application.id)
        .order_by(InterviewSession.completed_at.desc())
    ).first()
    interview_data = None
    if latest_iv:
        interview_data = {
            "overall_score": latest_iv.overall_score,
            "mode": latest_iv.mode,
            "completed_at": latest_iv.completed_at.isoformat(),
        }

    return {
        "match_score": application.match_score,
        "matched_skills": skills_match["matched"],
        "missing_skills": skills_match["missing"],
        "candidate_name": candidate.name if candidate else None,
        "vacancy_title": vacancy.title if vacancy else None,
        "vacancy_description": vacancy.description if vacancy else None,
        "latest_interview": interview_data,
    }


@app.post("/chat/ask")
async def chat_ask(
    payload: ChatAskRequest,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """AI chat about a specific application.

    Permissions: the application must belong to the current user, either as
    the recruiter who owns the vacancy or the seeker who applied.
    """
    application = session.get(Application, payload.application_id)
    if not application:
        raise HTTPException(status_code=404, detail="Application not found")

    candidate = session.get(Candidate, application.candidate_id)
    vacancy = session.get(Vacancy, application.vacancy_id)
    if not candidate or not vacancy:
        raise HTTPException(status_code=404, detail="Related data missing")

    is_recruiter_owner = vacancy.user_id == current_user.id
    is_seeker_owner = (
        current_user.role == "seeker" and candidate.email == current_user.email
    )
    if not (is_recruiter_owner or is_seeker_owner):
        raise HTTPException(status_code=403, detail="Access denied")

    context = _build_chat_context(session, application)
    history = [{"role": t.role, "content": t.content} for t in payload.history]

    result = chat_about_application(
        payload.question,
        context,
        history=history,
        viewer_role=current_user.role,
    )
    return {
        "answer": result["answer"],
        "mode": result["mode"],
        "viewer_role": current_user.role,
        "match_score": context["match_score"],
        "matched_skills": context["matched_skills"],
        "missing_skills": context["missing_skills"],
    }


# ============== AI Verdict (recruiter only) ==============

@app.get("/applications/{application_id}/verdict")
async def application_verdict(
    application_id: int,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """One-shot structured hiring verdict. Recruiter-only."""
    if current_user.role != "recruiter":
        raise HTTPException(status_code=403, detail="Recruiter only")

    application = session.get(Application, application_id)
    if not application:
        raise HTTPException(status_code=404, detail="Application not found")

    vacancy = session.get(Vacancy, application.vacancy_id)
    if not vacancy or vacancy.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")

    context = _build_chat_context(session, application)
    return generate_recruiter_verdict(context)


# ============== AI Interview Endpoints ==============

class InterviewGenerateRequest(_BM):
    application_id: int


class InterviewAnswer(_BM):
    question: str
    expected_keywords: List[str] = []
    skill: str = "general"
    answer: str


class InterviewScoreRequest(_BM):
    application_id: int
    answers: List[InterviewAnswer]


@app.post("/interview/generate")
async def interview_generate(
    payload: InterviewGenerateRequest,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """Generate interview questions for an application. Seeker-only."""
    application = session.get(Application, payload.application_id)
    if not application:
        raise HTTPException(status_code=404, detail="Application not found")

    candidate = session.get(Candidate, application.candidate_id)
    vacancy = session.get(Vacancy, application.vacancy_id)
    if not candidate or not vacancy:
        raise HTTPException(status_code=404, detail="Related data missing")

    if not (current_user.role == "seeker" and candidate.email == current_user.email):
        raise HTTPException(status_code=403, detail="Only the candidate can take the interview")

    vacancy_skills = ai_service.extract_skills(vacancy.description)
    result = generate_interview_questions(vacancy.title, vacancy.description, vacancy_skills)

    return {
        "vacancy_title": vacancy.title,
        "questions": result["questions"],
        "mode": result["mode"],
    }


# ============== Pre-apply interview (for vacancies that require it) ==============

class PreInterviewGenerateRequest(_BM):
    vacancy_id: int


class PreInterviewScoreRequest(_BM):
    vacancy_id: int
    answers: List[InterviewAnswer]


def _count_pre_attempts(session: Session, vacancy_id: int, email: str) -> int:
    """How many pre-apply interview attempts already used by this seeker."""
    rows = session.exec(
        select(InterviewSession)
        .where(
            InterviewSession.vacancy_id == vacancy_id,
            InterviewSession.candidate_email == email,
            InterviewSession.application_id == None,  # noqa: E711
        )
    ).all()
    return len(rows)


@app.get("/public/vacancies/{vacancy_id}/interview-status")
async def interview_status(
    vacancy_id: int,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """How many attempts the seeker has used / has left for this vacancy."""
    if current_user.role != "seeker":
        raise HTTPException(status_code=403, detail="Seekers only")

    vacancy = session.get(Vacancy, vacancy_id)
    if not vacancy:
        raise HTTPException(status_code=404, detail="Vacancy not found")

    used = _count_pre_attempts(session, vacancy_id, current_user.email)
    sessions = session.exec(
        select(InterviewSession)
        .where(
            InterviewSession.vacancy_id == vacancy_id,
            InterviewSession.candidate_email == current_user.email,
            InterviewSession.application_id == None,  # noqa: E711
        )
        .order_by(InterviewSession.completed_at.desc())
    ).all()

    already_applied = session.exec(
        select(Application)
        .join(Candidate)
        .where(
            Application.vacancy_id == vacancy_id,
            Candidate.email == current_user.email,
        )
    ).first() is not None

    return {
        "requires_interview": vacancy.requires_interview,
        "max_attempts": vacancy.max_interview_attempts,
        "attempts_used": used,
        "attempts_left": max(0, vacancy.max_interview_attempts - used),
        "best_score": max([s.overall_score for s in sessions], default=0.0) if sessions else None,
        "already_applied": already_applied,
        "sessions": [
            {
                "session_id": s.id,
                "overall_score": s.overall_score,
                "mode": s.mode,
                "completed_at": s.completed_at.isoformat(),
            }
            for s in sessions
        ],
    }


@app.post("/public/vacancies/{vacancy_id}/pre-interview/generate")
async def pre_interview_generate(
    vacancy_id: int,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """Generate interview questions for a candidate who has not yet applied."""
    if current_user.role != "seeker":
        raise HTTPException(status_code=403, detail="Seekers only")

    vacancy = session.get(Vacancy, vacancy_id)
    if not vacancy:
        raise HTTPException(status_code=404, detail="Vacancy not found")
    if not vacancy.requires_interview:
        raise HTTPException(status_code=400, detail="This vacancy does not require an interview")

    used = _count_pre_attempts(session, vacancy_id, current_user.email)
    if used >= vacancy.max_interview_attempts:
        raise HTTPException(
            status_code=409,
            detail=f"Interview attempts exhausted ({used}/{vacancy.max_interview_attempts})",
        )

    vacancy_skills = ai_service.extract_skills(vacancy.description)
    result = generate_interview_questions(vacancy.title, vacancy.description, vacancy_skills)

    return {
        "vacancy_title": vacancy.title,
        "questions": result["questions"],
        "mode": result["mode"],
        "attempts_used": used,
        "attempts_left": vacancy.max_interview_attempts - used,
    }


@app.post("/public/vacancies/{vacancy_id}/pre-interview/score")
async def pre_interview_score(
    vacancy_id: int,
    payload: PreInterviewScoreRequest,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """Score a pre-apply interview and persist it (no application yet)."""
    if current_user.role != "seeker":
        raise HTTPException(status_code=403, detail="Seekers only")

    vacancy = session.get(Vacancy, vacancy_id)
    if not vacancy:
        raise HTTPException(status_code=404, detail="Vacancy not found")
    if not vacancy.requires_interview:
        raise HTTPException(status_code=400, detail="This vacancy does not require an interview")

    used = _count_pre_attempts(session, vacancy_id, current_user.email)
    if used >= vacancy.max_interview_attempts:
        raise HTTPException(
            status_code=409,
            detail=f"Interview attempts exhausted ({used}/{vacancy.max_interview_attempts})",
        )

    per_question = []
    overall = 0
    session_mode = "rule"
    for ans in payload.answers:
        scored = score_interview_answer(
            question=ans.question,
            answer=ans.answer,
            expected_keywords=ans.expected_keywords or [],
            similarity_fn=ai_service.calculate_similarity,
            embedding_fn=ai_service.generate_embedding,
        )
        if scored["mode"] == "openai":
            session_mode = "openai"
        per_question.append({
            "question": ans.question,
            "skill": ans.skill,
            "answer": ans.answer,
            "score": scored["score"],
            "keyword_coverage": scored["keyword_coverage"],
            "length_score": scored["length_score"],
            "semantic_score": scored["semantic_score"],
            "feedback": scored["feedback"],
            "mode": scored["mode"],
        })
        overall += scored["score"]

    overall_avg = round(overall / len(per_question), 1) if per_question else 0

    db_session = InterviewSession(
        application_id=None,
        vacancy_id=vacancy_id,
        candidate_email=current_user.email,
        overall_score=overall_avg,
        mode=session_mode,
    )
    session.add(db_session)
    session.commit()
    session.refresh(db_session)

    for r in per_question:
        session.add(InterviewQuestionResult(
            session_id=db_session.id,
            question=r["question"],
            skill=r["skill"],
            answer=r["answer"],
            score=r["score"],
            keyword_coverage=r["keyword_coverage"],
            length_score=r["length_score"],
            semantic_score=r["semantic_score"],
            feedback=r["feedback"],
            mode=r["mode"],
        ))
    session.commit()

    new_used = used + 1
    return {
        "session_id": db_session.id,
        "overall_score": overall_avg,
        "mode": session_mode,
        "completed_at": db_session.completed_at.isoformat(),
        "results": per_question,
        "attempts_used": new_used,
        "attempts_left": vacancy.max_interview_attempts - new_used,
    }


@app.post("/public/vacancies/{vacancy_id}/apply-after-interview")
async def apply_after_interview(
    vacancy_id: int,
    file: UploadFile = File(...),
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """Apply to an interview-required vacancy. Requires at least one completed
    pre-interview session for this candidate. Links all pre-interview sessions
    to the new application."""
    if current_user.role != "seeker":
        raise HTTPException(status_code=403, detail="Seekers only")

    vacancy = session.get(Vacancy, vacancy_id)
    if not vacancy:
        raise HTTPException(status_code=404, detail="Vacancy not found")
    if not vacancy.requires_interview:
        raise HTTPException(status_code=400, detail="Use /apply for vacancies without interview")

    pre_sessions = session.exec(
        select(InterviewSession)
        .where(
            InterviewSession.vacancy_id == vacancy_id,
            InterviewSession.candidate_email == current_user.email,
            InterviewSession.application_id == None,  # noqa: E711
        )
    ).all()
    if not pre_sessions:
        raise HTTPException(
            status_code=400,
            detail="You must complete the AI Interview before applying.",
        )

    existing = session.exec(
        select(Application)
        .join(Candidate)
        .where(
            Application.vacancy_id == vacancy_id,
            Candidate.email == current_user.email,
        )
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="You have already applied to this vacancy")

    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Only PDF files are allowed")

    file_bytes = await file.read()
    resume_text = ai_service.extract_text_from_pdf(file_bytes)
    if not resume_text:
        raise HTTPException(status_code=400, detail="Could not extract text from PDF")

    contact_info = ai_service.extract_contact_info(resume_text)
    resume_embedding = ai_service.generate_embedding(resume_text)
    vacancy_embedding = ai_service.json_to_embedding(vacancy.embedding_json)
    match_score = ai_service.calculate_similarity(resume_embedding, vacancy_embedding)

    candidate = Candidate(
        name=current_user.name,
        email=current_user.email,
        phone=contact_info.get("phone"),
        filename=file.filename,
        resume_text=resume_text,
        embedding_json=ai_service.embedding_to_json(resume_embedding),
    )
    session.add(candidate)
    session.commit()
    session.refresh(candidate)

    # Save the resume to disk so it can be downloaded later
    file_path = os.path.join(UPLOAD_DIR, file.filename)
    with open(file_path, "wb") as f:
        f.write(file_bytes)

    application = Application(
        vacancy_id=vacancy_id,
        candidate_id=candidate.id,
        match_score=match_score,
    )
    session.add(application)
    session.commit()
    session.refresh(application)

    # Link all pre-interview sessions to this new application
    for s in pre_sessions:
        s.application_id = application.id
        session.add(s)
    session.commit()

    return {
        "message": "Application submitted successfully",
        "match_score": match_score,
        "application_id": application.id,
        "best_interview_score": max(s.overall_score for s in pre_sessions),
        "linked_sessions": len(pre_sessions),
    }


@app.post("/interview/score")
async def interview_score(
    payload: InterviewScoreRequest,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """Score the candidate's interview answers, persist the session, and return results."""
    application = session.get(Application, payload.application_id)
    if not application:
        raise HTTPException(status_code=404, detail="Application not found")

    candidate = session.get(Candidate, application.candidate_id)
    vacancy = session.get(Vacancy, application.vacancy_id)
    if not candidate or not vacancy:
        raise HTTPException(status_code=404, detail="Related data missing")

    # Only the seeker who applied may run/complete an interview
    if not (current_user.role == "seeker" and candidate.email == current_user.email):
        raise HTTPException(
            status_code=403,
            detail="Only the candidate themselves can complete an interview",
        )

    # Enforce max attempts per application
    used_count = len(session.exec(
        select(InterviewSession).where(InterviewSession.application_id == application.id)
    ).all())
    if used_count >= vacancy.max_interview_attempts:
        raise HTTPException(
            status_code=409,
            detail=f"Interview attempts exhausted ({used_count}/{vacancy.max_interview_attempts})",
        )

    per_question = []
    overall = 0
    session_mode = "rule"
    for ans in payload.answers:
        scored = score_interview_answer(
            question=ans.question,
            answer=ans.answer,
            expected_keywords=ans.expected_keywords or [],
            similarity_fn=ai_service.calculate_similarity,
            embedding_fn=ai_service.generate_embedding,
        )
        if scored["mode"] == "openai":
            session_mode = "openai"
        per_question.append({
            "question": ans.question,
            "skill": ans.skill,
            "answer": ans.answer,
            "score": scored["score"],
            "keyword_coverage": scored["keyword_coverage"],
            "length_score": scored["length_score"],
            "semantic_score": scored["semantic_score"],
            "feedback": scored["feedback"],
            "mode": scored["mode"],
        })
        overall += scored["score"]

    overall_avg = round(overall / len(per_question), 1) if per_question else 0

    # Persist the session
    db_session = InterviewSession(
        application_id=application.id,
        vacancy_id=vacancy.id,
        candidate_email=candidate.email,
        overall_score=overall_avg,
        mode=session_mode,
    )
    session.add(db_session)
    session.commit()
    session.refresh(db_session)

    for r in per_question:
        session.add(InterviewQuestionResult(
            session_id=db_session.id,
            question=r["question"],
            skill=r["skill"],
            answer=r["answer"],
            score=r["score"],
            keyword_coverage=r["keyword_coverage"],
            length_score=r["length_score"],
            semantic_score=r["semantic_score"],
            feedback=r["feedback"],
            mode=r["mode"],
        ))
    session.commit()

    return {
        "session_id": db_session.id,
        "overall_score": overall_avg,
        "mode": session_mode,
        "completed_at": db_session.completed_at.isoformat(),
        "results": per_question,
    }


@app.get("/interview/sessions/{application_id}")
async def interview_sessions(
    application_id: int,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """List interview sessions for an application (recruiter or seeker who owns it).

    Returns sessions in chronological order (newest first), the best session id,
    and remaining-attempts counters.
    """
    application = session.get(Application, application_id)
    if not application:
        raise HTTPException(status_code=404, detail="Application not found")

    candidate = session.get(Candidate, application.candidate_id)
    vacancy = session.get(Vacancy, application.vacancy_id)
    if not candidate or not vacancy:
        raise HTTPException(status_code=404, detail="Related data missing")

    is_recruiter_owner = vacancy.user_id == current_user.id
    is_seeker_owner = (
        current_user.role == "seeker" and candidate.email == current_user.email
    )
    if not (is_recruiter_owner or is_seeker_owner):
        raise HTTPException(status_code=403, detail="Access denied")

    sessions = session.exec(
        select(InterviewSession)
        .where(InterviewSession.application_id == application_id)
        .order_by(InterviewSession.completed_at.desc())
    ).all()

    items = []
    for s in sessions:
        results = session.exec(
            select(InterviewQuestionResult)
            .where(InterviewQuestionResult.session_id == s.id)
        ).all()
        items.append({
            "session_id": s.id,
            "overall_score": s.overall_score,
            "mode": s.mode,
            "completed_at": s.completed_at.isoformat(),
            "results": [
                {
                    "question": r.question,
                    "skill": r.skill,
                    "answer": r.answer,
                    "score": r.score,
                    "keyword_coverage": r.keyword_coverage,
                    "length_score": r.length_score,
                    "semantic_score": r.semantic_score,
                    "feedback": r.feedback,
                    "mode": r.mode,
                } for r in results
            ],
        })

    best_id = max(items, key=lambda x: x["overall_score"])["session_id"] if items else None

    return {
        "items": items,
        "best_session_id": best_id,
        "max_attempts": vacancy.max_interview_attempts,
        "attempts_used": len(items),
        "attempts_left": max(0, vacancy.max_interview_attempts - len(items)),
    }


# LLM status endpoint (debug)
@app.get("/llm/status")
def llm_status():
    """Quick check whether OpenAI is configured at runtime.

    Resolution order:
      1. OPENAI_API_KEY env var (from .env)
      2. Built-in key in llm_service._BUILTIN_OPENAI_API_KEY (fallback)
    """
    from app.llm_service import _BUILTIN_OPENAI_API_KEY, _BUILTIN_OPENAI_MODEL
    env_key = os.getenv("OPENAI_API_KEY", "").strip()
    effective_key = env_key or _BUILTIN_OPENAI_API_KEY
    return {
        "openai_key_present": bool(effective_key),
        "openai_key_source": "env" if env_key else "built-in",
        "openai_key_prefix": effective_key[:12] + "..." if effective_key else None,
        "openai_model": os.getenv("OPENAI_MODEL", "").strip() or _BUILTIN_OPENAI_MODEL,
    }


# Health check endpoint
@app.get("/health")
def health_check():
    """Health check endpoint."""
    return {"status": "healthy", "service": "NeuroRecruit API"}
