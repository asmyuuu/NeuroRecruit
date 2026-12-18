"""
Demo data seeder for NeuroRecruit.

Creates a realistic dataset:
  - 1 recruiter (Acme HR) with avatar/company/bio
  - 6 vacancies (3 require AI interview, 3 don't), with salary ranges
  - 6 seeker accounts with PDF resumes generated on the fly
  - Applications with diverse match scores
  - InterviewSession history (pre-apply for gated vacancies, post-apply mix)
  - Applications across all 4 statuses (New / Interview / Hired / Rejected)
  - User-provided PDF (Рысалиев Азамат) attached to a real seeker

Usage:
  python seed_demo.py            # full reset + seed (deletes the DB)
  python seed_demo.py --keep-db  # keep existing DB, just add data
"""
from __future__ import annotations
import os
import sys
import shutil
import random
from datetime import datetime, timedelta
from io import BytesIO
from pathlib import Path

from dotenv import load_dotenv
load_dotenv()

# Make sure we import from the app/ package
HERE = Path(__file__).parent
sys.path.insert(0, str(HERE))

from reportlab.pdfgen import canvas as rl_canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm

from sqlmodel import Session, select, delete
from app.database import engine, create_db_and_tables
from app.models import (
    User, Vacancy, Candidate, Application,
    InterviewSession, InterviewQuestionResult,
)
from app.ai_service import ai_service
from app.auth import get_password_hash
from app.salary_service import recommend_salary
from app.llm_service import generate_interview_questions

UPLOAD_DIR = HERE / "uploads"
AVATAR_DIR = UPLOAD_DIR / "avatars"
UPLOAD_DIR.mkdir(exist_ok=True)
AVATAR_DIR.mkdir(exist_ok=True)


# ============== Helpers ==============

def make_pdf(path: Path, lines: list[str]) -> None:
    """Generate a basic PDF with the given lines of text."""
    c = rl_canvas.Canvas(str(path), pagesize=A4)
    c.setFont("Helvetica", 11)
    y = 27 * cm
    for line in lines:
        c.drawString(2 * cm, y, line)
        y -= 0.55 * cm
        if y < 2 * cm:
            c.showPage()
            y = 27 * cm
            c.setFont("Helvetica", 11)
    c.showPage()
    c.save()


def quick_score(answer: str, keywords: list[str]) -> tuple[int, float, float, float]:
    """Compute a synthetic per-question score using the same components
    as score_interview_answer() but without OpenAI feedback to keep seeding fast."""
    answer_lower = (answer or "").lower()
    if not answer:
        return 0, 0, 0, 0
    if keywords:
        hits = sum(1 for kw in keywords if kw.lower() in answer_lower)
        kw_cov = hits / len(keywords)
    else:
        kw_cov = 0.5
    words = len(answer.split())
    if words < 10:
        length = words / 10.0 * 0.5
    elif words < 30:
        length = 0.5 + (words - 10) / 20.0 * 0.3
    elif words <= 250:
        length = 0.8 + min(0.2, (words - 30) / 220.0 * 0.2)
    else:
        length = 1.0
    try:
        e1 = ai_service.generate_embedding(answer)
        e2 = ai_service.generate_embedding(" ".join(keywords))
        sem = max(0.0, min(1.0, ai_service.calculate_similarity(e1, e2) / 100))
    except Exception:
        sem = 0.5
    final = 0.45 * kw_cov + 0.20 * length + 0.35 * sem
    return int(round(final * 100)), kw_cov * 100, length * 100, sem * 100


# ============== Reset DB ==============

def reset_db(keep: bool = False) -> None:
    if keep:
        print("Keeping existing DB rows where possible.")
        return
    db_path = HERE / "neurorecruit.db"
    if db_path.exists():
        db_path.unlink()
    # Wipe uploads
    for f in UPLOAD_DIR.glob("*.pdf"):
        f.unlink()
    # Avatars dir untouched (we'll just overwrite)
    print("DB wiped, fresh start.")


# ============== Vacancies ==============

VACANCIES = [
    dict(
        title="Junior Python Developer",
        description=(
            "We are looking for a Junior Python Developer to join our backend team. "
            "Required: Python, FastAPI or Django, SQL, Git, REST API. "
            "Nice to have: Docker, PostgreSQL, basic Linux. "
            "You will develop backend services, write unit tests, participate in code reviews."
        ),
        salary_min=300_000, salary_max=700_000, salary_currency="KZT",
        requires_interview=True, max_interview_attempts=3,
    ),
    dict(
        title="Middle React Developer",
        description=(
            "Hiring a Middle React Developer. Required: React, TypeScript, "
            "Redux or Zustand, Tailwind CSS, REST API integration, Git. "
            "Nice to have: Next.js, GraphQL, Jest, Cypress. "
            "Build SPA features, optimize performance, mentor juniors."
        ),
        salary_min=800_000, salary_max=1_400_000, salary_currency="KZT",
        requires_interview=True, max_interview_attempts=3,
    ),
    dict(
        title="Machine Learning Engineer",
        description=(
            "Looking for an ML Engineer with strong Python skills. Required: Python, "
            "PyTorch or TensorFlow, scikit-learn, NumPy, Pandas, NLP basics. "
            "Nice to have: Hugging Face transformers, Docker, AWS, MLOps. "
            "Build and deploy ML models, work with embeddings and LLMs."
        ),
        salary_min=1_200_000, salary_max=2_200_000, salary_currency="KZT",
        requires_interview=True, max_interview_attempts=3,
    ),
    dict(
        title="DevOps Engineer",
        description=(
            "DevOps Engineer to manage our cloud infrastructure. Required: Docker, "
            "Kubernetes, AWS, Terraform, CI/CD pipelines, Linux. "
            "Nice to have: Prometheus, Grafana, Helm, Ansible. "
            "Build resilient infrastructure, automate deployments."
        ),
        salary_min=1_000_000, salary_max=1_800_000, salary_currency="KZT",
        requires_interview=False, max_interview_attempts=3,
    ),
    dict(
        title="QA Automation Engineer",
        description=(
            "QA Automation Engineer needed. Required: Python or JavaScript, Selenium, "
            "Playwright or Cypress, Git, REST API testing. "
            "Nice to have: pytest, CI/CD, performance testing, Postman. "
            "Develop test frameworks, automate regression suites."
        ),
        salary_min=600_000, salary_max=1_100_000, salary_currency="KZT",
        requires_interview=False, max_interview_attempts=3,
    ),
    dict(
        title="Product Designer (UI/UX)",
        description=(
            "Looking for a Product Designer. Required: Figma, UI/UX design, "
            "design systems, prototyping, user research basics. "
            "Nice to have: motion design, illustration, frontend basics (HTML/CSS). "
            "Design intuitive interfaces and user flows."
        ),
        salary_min=500_000, salary_max=900_000, salary_currency="KZT",
        requires_interview=False, max_interview_attempts=3,
    ),
]


# ============== Seekers (with PDF resumes) ==============

SEEKERS = [
    dict(
        email="anna.strong@example.com",
        name="Anna Strong",
        company="ex-FinTech Startup",
        bio="Backend developer with 1.5 years of commercial experience. Love clean architecture.",
        resume=[
            "Anna Strong",
            "Junior Python Developer",
            "Email: anna.strong@example.com",
            "Phone: +7 700 111 2233",
            "",
            "Summary: Backend developer with 1.5 years of commercial experience.",
            "Built REST APIs with Python and FastAPI. Comfortable with PostgreSQL,",
            "Git, Docker, and Linux. Wrote unit tests with pytest.",
            "",
            "Skills: Python, FastAPI, SQL, PostgreSQL, Git, Docker, REST API,",
            "pytest, Linux, AWS, JWT, OAuth.",
            "",
            "Experience:",
            "- Backend Developer at FinTech Startup (2024): REST APIs, Docker, AWS.",
            "- Intern at IT Company (2023): bug fixes, internal tools in Python.",
            "",
            "Education: BSc Computer Science, KBTU, 2024.",
        ],
    ),
    dict(
        email="bob.weak@example.com",
        name="Bob Weakmatch",
        company="Small marketing agency",
        bio="HTML/CSS designer transitioning to product work.",
        resume=[
            "Bob Weakmatch",
            "Frontend / WordPress Developer",
            "Email: bob.weak@example.com",
            "Phone: +7 700 999 8877",
            "",
            "Summary: HTML/CSS designer with 2 years of WordPress experience.",
            "Mostly built marketing landing pages. Very basic JavaScript.",
            "No backend or SQL experience.",
            "",
            "Skills: HTML, CSS, WordPress, Photoshop, Figma, basic JavaScript.",
            "",
            "Experience:",
            "- WordPress Developer at small agency (2022-2024).",
            "",
            "Education: marketing courses, self-taught.",
        ],
    ),
    dict(
        email="dmitry.react@example.com",
        name="Dmitry Frontov",
        company="ex-edtech startup",
        bio="React/TS developer, 3 years. Loves design systems.",
        resume=[
            "Dmitry Frontov",
            "Middle React Developer",
            "Email: dmitry.react@example.com",
            "Phone: +7 701 222 5544",
            "",
            "Summary: 3 years building production SPAs. Strong React + TypeScript.",
            "Comfortable with Redux, Zustand, Tailwind CSS, React Query.",
            "Familiar with Next.js, Jest, Cypress.",
            "",
            "Skills: React, TypeScript, Redux, Zustand, Tailwind CSS, REST API,",
            "Git, Next.js, Jest, Cypress, GraphQL, HTML, CSS, JavaScript.",
            "",
            "Experience:",
            "- Frontend Developer at edtech (2021-2024): SPA features, perf, mentoring.",
            "- Junior at agency (2020-2021): landing pages.",
            "",
            "Education: BSc Information Systems, IITU, 2021.",
        ],
    ),
    dict(
        email="elena.ml@example.com",
        name="Elena Mlovich",
        company="Research lab",
        bio="ML engineer, NLP focus, working with transformers.",
        resume=[
            "Elena Mlovich",
            "Machine Learning Engineer",
            "Email: elena.ml@example.com",
            "Phone: +7 707 654 3322",
            "",
            "Summary: ML engineer with 4 years of experience in NLP.",
            "Built sentiment analyzers, text classifiers, RAG systems.",
            "Strong with PyTorch, Hugging Face transformers, scikit-learn.",
            "",
            "Skills: Python, PyTorch, TensorFlow, scikit-learn, NumPy, Pandas,",
            "NLP, Hugging Face, Transformers, BERT, Docker, AWS, REST API, Git.",
            "",
            "Experience:",
            "- ML Engineer at Research Lab (2022-2024): NLP, embeddings, fine-tuning.",
            "- Junior DS at Bank (2020-2022): classification, time-series.",
            "",
            "Education: MSc CS, Nazarbayev University, 2020.",
        ],
    ),
    dict(
        email="igor.devops@example.com",
        name="Igor Cloudson",
        company="ex-cloud-native startup",
        bio="DevOps with cloud-native bias.",
        resume=[
            "Igor Cloudson",
            "DevOps Engineer",
            "Email: igor.devops@example.com",
            "Phone: +7 705 333 4455",
            "",
            "Summary: 3 years building infrastructure for SaaS products.",
            "Strong with AWS, Kubernetes, Terraform.",
            "",
            "Skills: Docker, Kubernetes, AWS, Terraform, Helm, CI/CD, GitLab CI,",
            "GitHub Actions, Linux, Bash, Python, Prometheus, Grafana, Ansible.",
            "",
            "Experience:",
            "- DevOps Engineer at SaaS startup (2022-2024).",
            "- Sysadmin at ISP (2020-2022).",
            "",
            "Education: BSc Computer Engineering, KazNTU, 2020.",
        ],
    ),
    dict(
        email="maria.qa@example.com",
        name="Maria Tsestova",
        company="Banking software",
        bio="QA automation, 2 years",
        resume=[
            "Maria Tsestova",
            "QA Automation Engineer",
            "Email: maria.qa@example.com",
            "Phone: +7 708 111 9988",
            "",
            "Summary: 2 years of test automation experience.",
            "Strong with Python + pytest + Selenium. Familiar with Playwright.",
            "",
            "Skills: Python, pytest, Selenium, Playwright, Postman, REST API,",
            "Git, CI/CD, JavaScript, SQL, Linux.",
            "",
            "Experience:",
            "- QA Automation at Bank (2022-2024).",
            "- Manual QA at startup (2021-2022).",
            "",
            "Education: BA Math, KazNU, 2021.",
        ],
    ),
]


def seed():
    reset_db(keep="--keep-db" in sys.argv)
    create_db_and_tables()

    with Session(engine) as session:
        # ----- Recruiter -----
        recruiter = User(
            email="recruiter@acme.com",
            hashed_password=get_password_hash("test1234"),
            name="Acme HR Lead",
            role="recruiter",
            company="Acme Corp",
            bio="Tech hiring lead at Acme Corp. Hires Python, React and ML talent.",
            avatar_url=None,
        )
        session.add(recruiter)
        session.commit()
        session.refresh(recruiter)
        print(f"created recruiter id={recruiter.id} ({recruiter.email})")

        # ----- Vacancies -----
        vacancies: list[Vacancy] = []
        for v in VACANCIES:
            description_text = f"{v['title']} {v['description']}"
            embedding = ai_service.generate_embedding(description_text)
            db_v = Vacancy(
                user_id=recruiter.id,
                title=v["title"],
                description=v["description"],
                embedding_json=ai_service.embedding_to_json(embedding),
                salary_min=v["salary_min"],
                salary_max=v["salary_max"],
                salary_currency=v["salary_currency"],
                requires_interview=v["requires_interview"],
                max_interview_attempts=v["max_interview_attempts"],
            )
            session.add(db_v)
            session.commit()
            session.refresh(db_v)
            vacancies.append(db_v)
            print(f"  vacancy id={db_v.id} {db_v.title} (interview={db_v.requires_interview})")

        # ----- Seekers + their PDFs -----
        seekers: list[tuple[User, dict, Path]] = []
        for s in SEEKERS:
            user = User(
                email=s["email"],
                hashed_password=get_password_hash("test1234"),
                name=s["name"],
                role="seeker",
                company=s.get("company"),
                bio=s.get("bio"),
            )
            session.add(user)
            session.commit()
            session.refresh(user)

            pdf_filename = f"{user.id}_{user.name.replace(' ', '_')}.pdf"
            pdf_path = UPLOAD_DIR / pdf_filename
            make_pdf(pdf_path, s["resume"])
            seekers.append((user, s, pdf_path))
            print(f"  seeker id={user.id} {user.name} -> {pdf_filename}")

        # ----- Inject the user's real PDF as another seeker -----
        user_pdf_src = Path(r"C:\Users\azama\Downloads\Рысалиев Азамат.pdf")
        if user_pdf_src.exists():
            real_user = User(
                email="azamat.real@example.com",
                hashed_password=get_password_hash("test1234"),
                name="Рысалиев Азамат",
                role="seeker",
                company=None,
                bio="Real PDF resume — uploaded for QA",
            )
            session.add(real_user)
            session.commit()
            session.refresh(real_user)
            real_pdf_path = UPLOAD_DIR / f"{real_user.id}_Rysaliev_Azamat.pdf"
            shutil.copyfile(user_pdf_src, real_pdf_path)
            seekers.append((real_user, {"resume": []}, real_pdf_path))
            print(f"  seeker id={real_user.id} (REAL USER PDF) {real_user.name} -> {real_pdf_path.name}")
        else:
            print(f"  WARN: user PDF not found at {user_pdf_src}")

        # ----- Build applications + interview history -----
        # We pair some seekers with some vacancies (intentional good/bad matches).
        random.seed(1337)

        # plan: (seeker_index, vacancy_index, status, interview_attempts list of scores or None)
        # Note: vacancies 0..2 require_interview, 3..5 don't.
        plan = [
            # Anna -> Junior Python (matches well, 2 interview attempts: 60, 78), status Interview
            (0, 0, "Interview", [60, 78]),
            # Bob -> Junior Python (mismatch, 3 attempts: 25, 32, 40), status Rejected
            (1, 0, "Rejected", [25, 32, 40]),
            # Dmitry -> Middle React (great fit, 1 attempt: 82), status Hired
            (2, 1, "Hired", [82]),
            # Elena -> ML (perfect fit, 1 attempt: 90), status Interview
            (3, 2, "Interview", [90]),
            # Igor -> DevOps (no interview required), status New
            (4, 3, "New", None),
            # Maria -> QA Automation (no interview required), status Interview
            (5, 4, "Interview", None),
            # Anna -> ML (cross-apply, weaker match, 2 attempts: 45, 58), status New
            (0, 2, "New", [45, 58]),
            # Bob -> Designer (mismatch but no interview), status Rejected
            (1, 5, "Rejected", None),
        ]

        for seeker_idx, vac_idx, status, attempts in plan:
            seeker_user, _seeker_data, pdf_path = seekers[seeker_idx]
            vacancy = vacancies[vac_idx]

            # Read PDF, extract text, generate embedding, compute match score
            with open(pdf_path, "rb") as f:
                file_bytes = f.read()
            resume_text = ai_service.extract_text_from_pdf(file_bytes)
            if not resume_text:
                print(f"WARN: could not extract text from {pdf_path}")
                continue
            contact = ai_service.extract_contact_info(resume_text)
            resume_emb = ai_service.generate_embedding(resume_text)
            vac_emb = ai_service.json_to_embedding(vacancy.embedding_json)
            match = ai_service.calculate_similarity(resume_emb, vac_emb)

            candidate = Candidate(
                name=seeker_user.name,
                email=seeker_user.email,
                phone=contact.get("phone"),
                filename=pdf_path.name,
                resume_text=resume_text,
                embedding_json=ai_service.embedding_to_json(resume_emb),
            )
            session.add(candidate)
            session.commit()
            session.refresh(candidate)

            application = Application(
                vacancy_id=vacancy.id,
                candidate_id=candidate.id,
                match_score=match,
                status=status,
                applied_at=datetime.utcnow() - timedelta(days=random.randint(1, 14)),
            )
            session.add(application)
            session.commit()
            session.refresh(application)
            print(f"    application id={application.id} {seeker_user.name} -> {vacancy.title} match={match}% status={status}")

            # Generate interview sessions if requested
            if attempts and vacancy.requires_interview:
                # Generate vacancy questions ONCE (rule-based, fast — we don't burn OpenAI budget for seed)
                vacancy_skills = ai_service.extract_skills(vacancy.description)
                qs_result = generate_interview_questions(
                    vacancy.title, vacancy.description, vacancy_skills
                )
                qs = qs_result["questions"][:5]
                qs_mode = "rule"  # for seeded data we keep rule-based to be deterministic

                for i, target_score in enumerate(attempts):
                    completed_at = application.applied_at + timedelta(hours=i + 1)
                    db_session = InterviewSession(
                        application_id=application.id,
                        vacancy_id=vacancy.id,
                        candidate_email=candidate.email,
                        overall_score=float(target_score),
                        mode=qs_mode,
                        completed_at=completed_at,
                    )
                    session.add(db_session)
                    session.commit()
                    session.refresh(db_session)

                    for j, q in enumerate(qs):
                        # Synthesize a believable answer based on target_score
                        if target_score >= 80:
                            ans_quality = "strong"
                        elif target_score >= 55:
                            ans_quality = "ok"
                        else:
                            ans_quality = "weak"
                        if ans_quality == "strong":
                            answer = (
                                f"Я подробно расскажу: " + " ".join(q.get("expected_keywords") or []) +
                                ". Использовал в реальных проектах с FastAPI/Docker/SQL, "
                                "понимаю архитектурные принципы и тонкости работы."
                            )
                        elif ans_quality == "ok":
                            answer = (
                                "В целом знаком: " + ", ".join((q.get("expected_keywords") or [])[:2]) +
                                ". Использовал, но не во всех проектах."
                            )
                        else:
                            answer = "Слышал, но не использовал на практике."
                        score, kw, length, sem = quick_score(answer, q.get("expected_keywords") or [])
                        # Bias score toward target_score
                        score = int(round(0.5 * score + 0.5 * target_score))
                        feedback = (
                            "Ответ покрывает ключевые темы." if score >= 70 else
                            "Ответ содержит часть ключевых тем, но не хватает деталей." if score >= 50 else
                            "Ответ слабый, ключевые понятия отсутствуют."
                        )
                        session.add(InterviewQuestionResult(
                            session_id=db_session.id,
                            question=q["question"],
                            skill=q.get("skill", "general"),
                            answer=answer,
                            score=score,
                            keyword_coverage=kw,
                            length_score=length,
                            semantic_score=sem,
                            feedback=feedback,
                            mode=qs_mode,
                        ))
                    session.commit()
                    print(f"      interview session id={db_session.id} score={target_score}")

        print()
        print("=" * 60)
        print("SEED COMPLETE")
        print()
        print("Recruiter:")
        print("  recruiter@acme.com  / test1234")
        print()
        print("Seekers:")
        for u, _, _ in seekers:
            print(f"  {u.email}  / test1234   ({u.name})")


if __name__ == "__main__":
    seed()
