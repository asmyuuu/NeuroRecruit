"""
LARGE-SCALE demo seeder for NeuroRecruit.

Populates the database with a realistic dataset of:
  - 3 recruiters (Acme Corp, ByteForge, NovaCloud)
  - ~22 vacancies across roles (Python/JS/ML/Data/DevOps/QA/Mobile/Design/PM)
  - ~30 seeker accounts with PDF resumes
  - 80+ applications spread across statuses
  - Many interview sessions for interview-gated vacancies
  - Pre-existing user PDF (Рысалиев Азамат) attached to a seeker

Usage:
  python seed_big.py
"""
from __future__ import annotations
import os
import sys
import shutil
import random
from datetime import datetime, timedelta
from pathlib import Path

from dotenv import load_dotenv
load_dotenv()

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE))

from reportlab.pdfgen import canvas as rl_canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm

from sqlmodel import Session
from app.database import engine, create_db_and_tables
from app.models import (
    User, Vacancy, Candidate, Application,
    InterviewSession, InterviewQuestionResult,
)
from app.ai_service import ai_service
from app.auth import get_password_hash
from app.llm_service import generate_interview_questions

UPLOAD_DIR = HERE / "uploads"
AVATAR_DIR = UPLOAD_DIR / "avatars"
UPLOAD_DIR.mkdir(exist_ok=True)
AVATAR_DIR.mkdir(exist_ok=True)


# ============== Helpers ==============

def make_pdf(path: Path, lines: list[str]) -> None:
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
    """Fast heuristic per-question score (no OpenAI calls during seeding)."""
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


def reset_db() -> None:
    db_path = HERE / "neurorecruit.db"
    if db_path.exists():
        db_path.unlink()
    for f in UPLOAD_DIR.glob("*.pdf"):
        f.unlink()
    print("DB wiped, fresh start.")


# ============== Recruiters / Companies ==============

RECRUITERS = [
    dict(
        email="recruiter@acme.com",
        name="Acme HR Lead",
        company="Acme Corp",
        bio="Tech hiring lead at Acme Corp. Hires Python, React and ML talent.",
    ),
    dict(
        email="hr@byteforge.io",
        name="Sasha ByteForge",
        company="ByteForge",
        bio="People & Talent at ByteForge — мы строим финтех-стек на TypeScript и Go.",
    ),
    dict(
        email="recruit@novacloud.cloud",
        name="Dana NovaCloud",
        company="NovaCloud",
        bio="Hiring for cloud-native infra at NovaCloud. DevOps, SRE, Platform.",
    ),
]


# ============== Vacancies (recruiter index 0..2) ==============

VACANCIES = [
    # Acme Corp (recruiter 0)
    dict(recruiter=0, title="Junior Python Developer",
         description="Junior Python Developer for backend team. Required: Python, FastAPI or Django, SQL, Git, REST API. Nice to have: Docker, PostgreSQL, basic Linux. Develop backend services, write unit tests, participate in code reviews.",
         salary_min=300_000, salary_max=700_000, requires_interview=True),
    dict(recruiter=0, title="Middle React Developer",
         description="Middle React Developer. Required: React, TypeScript, Redux or Zustand, Tailwind CSS, REST API integration, Git. Nice to have: Next.js, GraphQL, Jest, Cypress. Build SPA features, optimize performance, mentor juniors.",
         salary_min=800_000, salary_max=1_400_000, requires_interview=True),
    dict(recruiter=0, title="Machine Learning Engineer",
         description="ML Engineer with strong Python skills. Required: Python, PyTorch or TensorFlow, scikit-learn, NumPy, Pandas, NLP basics. Nice to have: Hugging Face transformers, Docker, AWS, MLOps. Build and deploy ML models, work with embeddings and LLMs.",
         salary_min=1_200_000, salary_max=2_200_000, requires_interview=True),
    dict(recruiter=0, title="Senior Backend Engineer (Python)",
         description="Senior Python Backend Engineer. Required: Python, FastAPI, async/await, PostgreSQL, Redis, Docker, Kubernetes, REST API design, system design experience. Nice to have: gRPC, Kafka, distributed systems. Lead backend architecture, mentor team.",
         salary_min=1_500_000, salary_max=2_500_000, requires_interview=True),
    dict(recruiter=0, title="QA Automation Engineer",
         description="QA Automation Engineer. Required: Python or JavaScript, Selenium, Playwright or Cypress, Git, REST API testing. Nice to have: pytest, CI/CD, performance testing, Postman. Develop test frameworks, automate regression suites.",
         salary_min=600_000, salary_max=1_100_000, requires_interview=False),
    dict(recruiter=0, title="Product Designer (UI/UX)",
         description="Product Designer. Required: Figma, UI/UX design, design systems, prototyping, user research basics. Nice to have: motion design, illustration, frontend basics (HTML/CSS). Design intuitive interfaces and user flows.",
         salary_min=500_000, salary_max=900_000, requires_interview=False),
    dict(recruiter=0, title="Data Analyst",
         description="Data Analyst for product team. Required: SQL, Python (Pandas, NumPy), Tableau or Power BI, statistics. Nice to have: dbt, Airflow, A/B testing, machine learning basics. Build dashboards, run analyses, support data-driven decisions.",
         salary_min=600_000, salary_max=1_100_000, requires_interview=False),

    # ByteForge (recruiter 1)
    dict(recruiter=1, title="Senior Frontend Engineer (Next.js)",
         description="Senior Frontend Engineer. Required: React, Next.js 14+, TypeScript, Tailwind CSS, GraphQL, performance optimization, testing (Jest, Playwright). Nice to have: shadcn/ui, server components, micro-frontends. Build customer-facing SaaS UI.",
         salary_min=1_400_000, salary_max=2_300_000, requires_interview=True),
    dict(recruiter=1, title="Golang Backend Engineer",
         description="Golang Backend Engineer. Required: Go (Golang), gRPC, PostgreSQL, Redis, Docker, Kubernetes, REST API. Nice to have: Kafka, NATS, distributed systems, microservices. Build high-performance backend services.",
         salary_min=1_500_000, salary_max=2_400_000, requires_interview=True),
    dict(recruiter=1, title="Mobile Developer (React Native)",
         description="React Native developer for iOS and Android. Required: React Native, TypeScript, Redux, REST API, mobile performance optimization. Nice to have: native iOS or Android experience, CI for mobile, App Store deployment.",
         salary_min=1_000_000, salary_max=1_700_000, requires_interview=False),
    dict(recruiter=1, title="iOS Developer (Swift)",
         description="iOS Developer. Required: Swift, SwiftUI, UIKit, REST API, Xcode, async/await. Nice to have: Combine, Core Data, Push Notifications, App Store experience. Build native iOS apps.",
         salary_min=1_100_000, salary_max=1_800_000, requires_interview=False),
    dict(recruiter=1, title="Android Developer (Kotlin)",
         description="Android Developer. Required: Kotlin, Jetpack Compose, MVVM/MVI, REST API, coroutines. Nice to have: Hilt/Dagger, Room, CI/CD, Firebase. Build native Android apps.",
         salary_min=1_100_000, salary_max=1_800_000, requires_interview=False),
    dict(recruiter=1, title="Tech Lead (Frontend)",
         description="Tech Lead Frontend. Required: deep React/TypeScript expertise, system design, mentoring, code review. Nice to have: hiring experience, OSS contributions, public speaking. Lead frontend platform team.",
         salary_min=2_000_000, salary_max=3_200_000, requires_interview=True),
    dict(recruiter=1, title="Junior JavaScript Developer",
         description="Junior JS Developer. Required: JavaScript, HTML, CSS, basic React, Git. Nice to have: TypeScript, Node.js, REST API. Help build internal tools, learn from senior engineers.",
         salary_min=350_000, salary_max=750_000, requires_interview=False),

    # NovaCloud (recruiter 2)
    dict(recruiter=2, title="DevOps Engineer",
         description="DevOps Engineer. Required: Docker, Kubernetes, AWS, Terraform, CI/CD pipelines, Linux, Bash. Nice to have: Prometheus, Grafana, Helm, Ansible. Build resilient infrastructure, automate deployments.",
         salary_min=1_000_000, salary_max=1_800_000, requires_interview=False),
    dict(recruiter=2, title="Site Reliability Engineer (SRE)",
         description="SRE for cloud platform. Required: Linux, Kubernetes, observability (Prometheus, Grafana, Loki), incident response, scripting (Python or Go). Nice to have: chaos engineering, on-call experience.",
         salary_min=1_500_000, salary_max=2_400_000, requires_interview=True),
    dict(recruiter=2, title="Cloud Architect (AWS)",
         description="Cloud Architect for AWS migrations. Required: AWS deep knowledge, Terraform, networking, security, multi-account strategy. Nice to have: GCP, Azure, FinOps, certifications.",
         salary_min=2_200_000, salary_max=3_500_000, requires_interview=True),
    dict(recruiter=2, title="Platform Engineer",
         description="Platform Engineer for internal developer platform. Required: Kubernetes, Helm, ArgoCD, Go or Python, GitOps. Nice to have: Backstage, service mesh, observability.",
         salary_min=1_400_000, salary_max=2_300_000, requires_interview=True),
    dict(recruiter=2, title="Database Engineer (PostgreSQL)",
         description="Database Engineer specializing in PostgreSQL. Required: SQL, PostgreSQL admin, replication, performance tuning, backup. Nice to have: TimescaleDB, sharding, MySQL, Oracle.",
         salary_min=1_300_000, salary_max=2_000_000, requires_interview=False),
    dict(recruiter=2, title="Security Engineer (AppSec)",
         description="Application Security Engineer. Required: OWASP Top 10, code review, threat modeling, SAST/DAST tools, Python or JS. Nice to have: cloud security (AWS/GCP), pentesting, bug bounty experience.",
         salary_min=1_400_000, salary_max=2_300_000, requires_interview=True),
    dict(recruiter=2, title="Junior DevOps Engineer",
         description="Junior DevOps. Required: Docker, basic Linux, Git, Bash, basic networking. Nice to have: Kubernetes basics, AWS, CI/CD experience. Learn from senior engineers, support infrastructure.",
         salary_min=400_000, salary_max=800_000, requires_interview=False),
    dict(recruiter=2, title="Engineering Manager",
         description="Engineering Manager for platform team. Required: 3+ years management, hiring, 1:1s, performance reviews, prior senior engineer experience (any stack). Nice to have: cloud-native, public cloud expertise.",
         salary_min=2_500_000, salary_max=3_800_000, requires_interview=True),
]


# ============== Seekers (PDF resume content) ==============

# Each entry: name, email, company (last/current), bio, resume lines, primary tag
SEEKERS = [
    dict(email="anna.strong@example.com", name="Anna Strong", company="ex-FinTech Startup",
         bio="Backend developer with 1.5 years of commercial experience. Love clean architecture.",
         primary="python", resume=[
             "Anna Strong", "Junior Python Developer", "Email: anna.strong@example.com", "Phone: +7 700 111 2233", "",
             "Summary: Backend developer with 1.5 years of commercial experience.",
             "Built REST APIs with Python and FastAPI. Comfortable with PostgreSQL, Git, Docker, and Linux. Wrote unit tests with pytest.",
             "",
             "Skills: Python, FastAPI, SQL, PostgreSQL, Git, Docker, REST API, pytest, Linux, AWS, JWT, OAuth.",
             "",
             "Experience:",
             "- Backend Developer at FinTech Startup (2024): REST APIs, Docker, AWS.",
             "- Intern at IT Company (2023): bug fixes, internal tools in Python.",
             "Education: BSc Computer Science, KBTU, 2024.",
         ]),
    dict(email="bob.weak@example.com", name="Bob Weakmatch", company="Small marketing agency",
         bio="HTML/CSS designer transitioning to product work.",
         primary="design", resume=[
             "Bob Weakmatch", "Frontend / WordPress Developer", "Email: bob.weak@example.com", "Phone: +7 700 999 8877", "",
             "Summary: HTML/CSS designer with 2 years of WordPress experience.",
             "Mostly built marketing landing pages. Very basic JavaScript. No backend or SQL experience.",
             "Skills: HTML, CSS, WordPress, Photoshop, Figma, basic JavaScript.",
             "Experience:",
             "- WordPress Developer at small agency (2022-2024).",
             "Education: marketing courses, self-taught.",
         ]),
    dict(email="dmitry.react@example.com", name="Dmitry Frontov", company="ex-edtech startup",
         bio="React/TS developer, 3 years. Loves design systems.",
         primary="react", resume=[
             "Dmitry Frontov", "Middle React Developer", "Email: dmitry.react@example.com", "Phone: +7 701 222 5544", "",
             "Summary: 3 years building production SPAs. Strong React + TypeScript.",
             "Comfortable with Redux, Zustand, Tailwind CSS, React Query. Familiar with Next.js, Jest, Cypress.",
             "Skills: React, TypeScript, Redux, Zustand, Tailwind CSS, REST API, Git, Next.js, Jest, Cypress, GraphQL, HTML, CSS, JavaScript.",
             "Experience:",
             "- Frontend Developer at edtech (2021-2024): SPA features, perf, mentoring.",
             "- Junior at agency (2020-2021): landing pages.",
             "Education: BSc Information Systems, IITU, 2021.",
         ]),
    dict(email="elena.ml@example.com", name="Elena Mlovich", company="Research lab",
         bio="ML engineer, NLP focus, working with transformers.",
         primary="ml", resume=[
             "Elena Mlovich", "Machine Learning Engineer", "Email: elena.ml@example.com", "Phone: +7 707 654 3322", "",
             "Summary: ML engineer with 4 years of experience in NLP. Built sentiment analyzers, text classifiers, RAG systems.",
             "Strong with PyTorch, Hugging Face transformers, scikit-learn.",
             "Skills: Python, PyTorch, TensorFlow, scikit-learn, NumPy, Pandas, NLP, Hugging Face, Transformers, BERT, Docker, AWS, REST API, Git.",
             "Experience:",
             "- ML Engineer at Research Lab (2022-2024): NLP, embeddings, fine-tuning.",
             "- Junior DS at Bank (2020-2022): classification, time-series.",
             "Education: MSc CS, Nazarbayev University, 2020.",
         ]),
    dict(email="igor.devops@example.com", name="Igor Cloudson", company="ex-cloud-native startup",
         bio="DevOps with cloud-native bias.",
         primary="devops", resume=[
             "Igor Cloudson", "DevOps Engineer", "Email: igor.devops@example.com", "Phone: +7 705 333 4455", "",
             "Summary: 3 years building infrastructure for SaaS products. Strong with AWS, Kubernetes, Terraform.",
             "Skills: Docker, Kubernetes, AWS, Terraform, Helm, CI/CD, GitLab CI, GitHub Actions, Linux, Bash, Python, Prometheus, Grafana, Ansible.",
             "Experience:",
             "- DevOps Engineer at SaaS startup (2022-2024).",
             "- Sysadmin at ISP (2020-2022).",
             "Education: BSc Computer Engineering, KazNTU, 2020.",
         ]),
    dict(email="maria.qa@example.com", name="Maria Tsestova", company="Banking software",
         bio="QA automation, 2 years",
         primary="qa", resume=[
             "Maria Tsestova", "QA Automation Engineer", "Email: maria.qa@example.com", "Phone: +7 708 111 9988", "",
             "Summary: 2 years of test automation experience. Strong with Python + pytest + Selenium. Familiar with Playwright.",
             "Skills: Python, pytest, Selenium, Playwright, Postman, REST API, Git, CI/CD, JavaScript, SQL, Linux.",
             "Experience:",
             "- QA Automation at Bank (2022-2024).",
             "- Manual QA at startup (2021-2022).",
             "Education: BA Math, KazNU, 2021.",
         ]),
    dict(email="sergey.go@example.com", name="Sergey Gopher", company="ex-fintech",
         bio="Go backend engineer, 4 years.",
         primary="golang", resume=[
             "Sergey Gopher", "Senior Golang Backend Engineer", "Email: sergey.go@example.com", "Phone: +7 707 100 2030", "",
             "Summary: 4 years building backend services in Go. Comfortable with gRPC, Kafka, distributed systems.",
             "Skills: Go, Golang, gRPC, PostgreSQL, Redis, Kafka, Docker, Kubernetes, REST API, microservices, Git, Linux, Prometheus.",
             "Experience:",
             "- Senior Backend at FinTech (2021-2024): Go services, Kubernetes, payments.",
             "- Backend Developer at startup (2019-2021): Go, Python.",
             "Education: BSc CS, KazNU, 2019.",
         ]),
    dict(email="nikita.swift@example.com", name="Nikita Applov", company="App studio",
         bio="iOS developer, 3 years, focus on SwiftUI.",
         primary="ios", resume=[
             "Nikita Applov", "iOS Developer", "Email: nikita.swift@example.com", "Phone: +7 700 444 5566", "",
             "Summary: 3 years building consumer iOS apps. Strong Swift and SwiftUI.",
             "Skills: Swift, SwiftUI, UIKit, Combine, async/await, Core Data, REST API, Xcode, Git, Push Notifications, App Store, Firebase.",
             "Experience:",
             "- iOS Developer at App Studio (2022-2024): published 4 apps to App Store.",
             "- Junior iOS Dev at agency (2021-2022).",
             "Education: BSc CS, AITU, 2021.",
         ]),
    dict(email="alibek.kotlin@example.com", name="Alibek Greenbird", company="Telecom",
         bio="Android dev, 5 years, Kotlin/Compose.",
         primary="android", resume=[
             "Alibek Greenbird", "Senior Android Developer", "Email: alibek.kotlin@example.com", "Phone: +7 705 222 7788", "",
             "Summary: 5 years of Android development. Strong with Kotlin, Jetpack Compose, MVVM and clean architecture.",
             "Skills: Kotlin, Jetpack Compose, Android, MVVM, MVI, coroutines, Hilt, Dagger, Room, REST API, Firebase, CI/CD, Git, Java.",
             "Experience:",
             "- Senior Android at Telecom (2020-2024): consumer app with 1M+ MAU.",
             "- Android Dev at startup (2019-2020).",
             "Education: BSc CS, KBTU, 2019.",
         ]),
    dict(email="diana.next@example.com", name="Diana Page", company="ex-SaaS",
         bio="Senior frontend, Next.js focus.",
         primary="react", resume=[
             "Diana Page", "Senior Frontend Engineer", "Email: diana.next@example.com", "Phone: +7 707 111 3344", "",
             "Summary: 6 years of frontend. Strong React + Next.js, performance, design systems.",
             "Skills: React, Next.js, TypeScript, Tailwind CSS, Redux, Zustand, GraphQL, Apollo, REST API, Jest, Playwright, Cypress, Storybook, Webpack, Vite, Git.",
             "Experience:",
             "- Senior Frontend at SaaS (2020-2024): rebuilt admin panel, perf 60% faster.",
             "- Mid Frontend at startup (2018-2020).",
             "Education: BSc IT, IITU, 2018.",
         ]),
    dict(email="rustam.go@example.com", name="Rustam Channelov", company="ex-marketplace",
         bio="Go developer, 2 years.",
         primary="golang", resume=[
             "Rustam Channelov", "Middle Go Developer", "Email: rustam.go@example.com", "Phone: +7 700 888 1122", "",
             "Summary: 2 years of Go in production. PostgreSQL, REST API, basic Kubernetes.",
             "Skills: Go, Golang, PostgreSQL, REST API, gRPC, Docker, Kubernetes, Git, Linux, Bash, Redis, microservices.",
             "Experience:",
             "- Go Developer at marketplace (2022-2024).",
             "Education: BSc CS, SDU, 2022.",
         ]),
    dict(email="kira.data@example.com", name="Kira Datova", company="Bank",
         bio="Data analyst with 3 years of BI experience.",
         primary="data", resume=[
             "Kira Datova", "Data Analyst", "Email: kira.data@example.com", "Phone: +7 707 555 9988", "",
             "Summary: 3 years of analytics. SQL ninja, Python (Pandas, NumPy), Tableau dashboards.",
             "Skills: SQL, Python, Pandas, NumPy, Tableau, Power BI, Statistics, dbt, Airflow, A/B testing, Excel, Git.",
             "Experience:",
             "- Data Analyst at Bank (2021-2024): retention, churn, revenue dashboards.",
             "- Junior Analyst at e-commerce (2020-2021).",
             "Education: BA Economics, KIMEP, 2020.",
         ]),
    dict(email="oleg.cloud@example.com", name="Oleg Cloudwalker", company="ex-cloud-native",
         bio="Cloud architect, 6 years AWS.",
         primary="cloud", resume=[
             "Oleg Cloudwalker", "Cloud Architect", "Email: oleg.cloud@example.com", "Phone: +7 705 999 4477", "",
             "Summary: 6 years architecting AWS solutions. Multi-account, networking, FinOps. AWS Solutions Architect Pro certified.",
             "Skills: AWS, Terraform, networking, VPC, IAM, CloudFormation, Docker, Kubernetes, Linux, Python, Go, Prometheus, FinOps.",
             "Experience:",
             "- Cloud Architect at SaaS (2020-2024): multi-region migrations.",
             "- Senior DevOps at cloud-native (2018-2020).",
             "Education: BSc CS, KBTU, 2018.",
         ]),
    dict(email="alyona.python@example.com", name="Alyona Pythonova", company="ex-edtech",
         bio="Senior Python backend, 7 years.",
         primary="python", resume=[
             "Alyona Pythonova", "Senior Python Backend Engineer", "Email: alyona.python@example.com", "Phone: +7 700 333 6677", "",
             "Summary: 7 years building Python backend systems. FastAPI, Django, async, system design.",
             "Skills: Python, FastAPI, Django, async, asyncio, PostgreSQL, MySQL, Redis, Docker, Kubernetes, REST API, gRPC, Kafka, RabbitMQ, microservices, system design, Git.",
             "Experience:",
             "- Senior Backend at edtech (2020-2024): designed video streaming pipeline.",
             "- Backend Engineer at FinTech (2017-2020).",
             "Education: MSc CS, KBTU, 2017.",
         ]),
    dict(email="petr.frontend@example.com", name="Petr Junior", company="ex-startup",
         bio="Junior JS developer.",
         primary="js", resume=[
             "Petr Junior", "Junior JavaScript Developer", "Email: petr.frontend@example.com", "Phone: +7 700 222 1133", "",
             "Summary: 6 months of JavaScript. Just finished bootcamp.",
             "Skills: JavaScript, HTML, CSS, basic React, Git.",
             "Experience:",
             "- Intern at startup (2024): small UI tickets.",
             "Education: bootcamp, 2024.",
         ]),
    dict(email="vlad.k8s@example.com", name="Vlad Kubernetov", company="ex-platform team",
         bio="Platform/SRE engineer, 4 years Kubernetes.",
         primary="devops", resume=[
             "Vlad Kubernetov", "Platform Engineer", "Email: vlad.k8s@example.com", "Phone: +7 707 444 8899", "",
             "Summary: 4 years on platform team. Strong Kubernetes, Helm, ArgoCD, GitOps.",
             "Skills: Kubernetes, Helm, ArgoCD, GitOps, Docker, Go, Python, Linux, Bash, Prometheus, Grafana, Loki, AWS, Terraform.",
             "Experience:",
             "- Platform Engineer at SaaS (2021-2024).",
             "- DevOps Engineer at startup (2019-2021).",
             "Education: BSc CS, KBTU, 2019.",
         ]),
    dict(email="leila.ml@example.com", name="Leila Modeleva", company="ex-research",
         bio="Junior ML engineer, computer vision.",
         primary="ml", resume=[
             "Leila Modeleva", "Junior ML Engineer", "Email: leila.ml@example.com", "Phone: +7 705 777 2244", "",
             "Summary: 1.5 years of ML, focus on computer vision.",
             "Skills: Python, PyTorch, OpenCV, NumPy, Pandas, scikit-learn, Computer Vision, Docker, Git.",
             "Experience:",
             "- Junior ML Engineer at research lab (2023-2024): object detection.",
             "Education: BSc Applied Math, KazNU, 2023.",
         ]),
    dict(email="adam.security@example.com", name="Adam Securova", company="Bank",
         bio="AppSec engineer, 5 years.",
         primary="security", resume=[
             "Adam Securova", "Senior AppSec Engineer", "Email: adam.security@example.com", "Phone: +7 700 555 1100", "",
             "Summary: 5 years application security at fintech. OWASP, code review, threat modeling.",
             "Skills: OWASP, Python, JavaScript, code review, threat modeling, SAST, DAST, Burp Suite, AWS security, IAM, pentesting, Git.",
             "Experience:",
             "- Senior Security Engineer at Bank (2020-2024).",
             "- Security Analyst at consultancy (2018-2020).",
             "Education: BSc CS + Cybersecurity, KBTU, 2018.",
         ]),
    dict(email="alibek.junior@example.com", name="Alibek Newbie", company="Bootcamp",
         bio="Junior dev looking for first job.",
         primary="python", resume=[
             "Alibek Newbie", "Junior Python Developer", "Email: alibek.junior@example.com", "Phone: +7 707 222 8800", "",
             "Summary: 8 months of self-study. Built 2 small projects with Django.",
             "Skills: Python, Django, basic SQL, Git, basic HTML, CSS.",
             "Experience:",
             "- Personal projects (2024): blog with Django, Telegram bot.",
             "Education: bootcamp, 2024.",
         ]),
    dict(email="natalya.ts@example.com", name="Natalya Typed", company="ex-product",
         bio="TypeScript fullstack, 4 years.",
         primary="react", resume=[
             "Natalya Typed", "Fullstack TypeScript Developer", "Email: natalya.ts@example.com", "Phone: +7 700 111 4499", "",
             "Summary: 4 years TS across React + Node. Comfortable with both ends.",
             "Skills: TypeScript, React, Next.js, Node.js, Express, NestJS, PostgreSQL, REST API, GraphQL, Docker, Git, Tailwind CSS.",
             "Experience:",
             "- Fullstack Engineer at SaaS (2021-2024).",
             "- Frontend Dev at agency (2019-2021).",
             "Education: BSc CS, IITU, 2019.",
         ]),
    dict(email="dauren.eng@example.com", name="Dauren Lead", company="ex-startup CTO",
         bio="Engineering manager, 8 years total.",
         primary="manager", resume=[
             "Dauren Lead", "Engineering Manager", "Email: dauren.eng@example.com", "Phone: +7 705 333 5500", "",
             "Summary: 8 years engineering, last 3 as EM. Hired and managed teams of 5-12. Strong technical background in Python and Go.",
             "Skills: Python, Go, leadership, hiring, performance reviews, system design, REST API, PostgreSQL, AWS, Docker, Kubernetes, Git.",
             "Experience:",
             "- Engineering Manager at startup (2021-2024): grew team from 4 to 12.",
             "- Senior Engineer at enterprise (2018-2021).",
             "Education: BSc CS, KBTU, 2016.",
         ]),
    dict(email="aigerim.qa@example.com", name="Aigerim Testovich", company="ex-product",
         bio="Senior QA, 6 years.",
         primary="qa", resume=[
             "Aigerim Testovich", "Senior QA Engineer", "Email: aigerim.qa@example.com", "Phone: +7 707 666 3322", "",
             "Summary: 6 years of QA, last 3 in automation. Built test pipelines from scratch.",
             "Skills: Python, JavaScript, Selenium, Playwright, Cypress, pytest, Postman, REST API, SQL, CI/CD, Jenkins, GitLab CI, Docker, Linux, Git.",
             "Experience:",
             "- Senior QA at product company (2020-2024).",
             "- QA Automation at startup (2018-2020).",
             "Education: BA Math, KazNU, 2018.",
         ]),
    dict(email="anton.dba@example.com", name="Anton Dbabovich", company="Banking",
         bio="DBA / Database Engineer, 7 years PostgreSQL.",
         primary="db", resume=[
             "Anton Dbabovich", "Database Engineer (PostgreSQL)", "Email: anton.dba@example.com", "Phone: +7 700 444 9911", "",
             "Summary: 7 years of database engineering. Strong PostgreSQL expertise: replication, perf tuning, backups.",
             "Skills: SQL, PostgreSQL, MySQL, replication, perf tuning, pgBouncer, Patroni, backup, Linux, Bash, Python, Git.",
             "Experience:",
             "- Senior DBA at Bank (2019-2024).",
             "- DBA at telecom (2017-2019).",
             "Education: BSc CS, KazNTU, 2017.",
         ]),
    dict(email="ruslan.designer@example.com", name="Ruslan Pixelov", company="ex-design studio",
         bio="Product designer, 5 years.",
         primary="design", resume=[
             "Ruslan Pixelov", "Product Designer", "Email: ruslan.designer@example.com", "Phone: +7 707 222 5511", "",
             "Summary: 5 years designing SaaS products. Strong Figma, design systems, user research.",
             "Skills: Figma, UI/UX, design systems, prototyping, user research, motion design, illustration, HTML, CSS, Tailwind CSS.",
             "Experience:",
             "- Product Designer at SaaS (2021-2024): redesigned core flow.",
             "- UI Designer at agency (2019-2021).",
             "Education: BA Design, KazGASA, 2019.",
         ]),
    dict(email="evgenia.rn@example.com", name="Evgenia Mobilova", company="ex-mobile-first",
         bio="React Native dev, 3 years.",
         primary="rn", resume=[
             "Evgenia Mobilova", "React Native Developer", "Email: evgenia.rn@example.com", "Phone: +7 705 555 7733", "",
             "Summary: 3 years of React Native cross-platform dev. Shipped 5 apps to stores.",
             "Skills: React Native, TypeScript, Redux, REST API, mobile performance, App Store, Google Play, Git, Native Modules.",
             "Experience:",
             "- RN Developer at mobile-first startup (2021-2024).",
             "- Junior RN Dev at agency (2020-2021).",
             "Education: BSc CS, IITU, 2020.",
         ]),
    dict(email="zhanat.mid@example.com", name="Zhanat Middlowski", company="ex-product",
         bio="Middle Python developer.",
         primary="python", resume=[
             "Zhanat Middlowski", "Middle Python Developer", "Email: zhanat.mid@example.com", "Phone: +7 700 888 4488", "",
             "Summary: 3 years of Python backend. FastAPI, Django, PostgreSQL.",
             "Skills: Python, FastAPI, Django, PostgreSQL, Redis, Docker, REST API, pytest, Git, Linux, Celery.",
             "Experience:",
             "- Middle Python Developer at product (2021-2024).",
             "- Junior Python at startup (2020-2021).",
             "Education: BSc CS, KBTU, 2020.",
         ]),
    dict(email="madina.junior.qa@example.com", name="Madina Greenova", company="ex-internship",
         bio="Junior QA, 1 year.",
         primary="qa", resume=[
             "Madina Greenova", "Junior QA Engineer", "Email: madina.junior.qa@example.com", "Phone: +7 707 999 1122", "",
             "Summary: 1 year of QA experience. Manual + intro to automation.",
             "Skills: manual QA, Postman, REST API, basic SQL, Jira, basic Selenium, Git.",
             "Experience:",
             "- QA Engineer at startup (2023-2024).",
             "Education: BA Math, KazNU, 2023.",
         ]),
    dict(email="kuanysh.lead@example.com", name="Kuanysh Lookout", company="ex-tech-lead",
         bio="Frontend Tech Lead, 9 years.",
         primary="lead", resume=[
             "Kuanysh Lookout", "Frontend Tech Lead", "Email: kuanysh.lead@example.com", "Phone: +7 705 111 8800", "",
             "Summary: 9 years of frontend, last 4 as tech lead. Built and led 8-person team.",
             "Skills: React, TypeScript, Next.js, design systems, leadership, mentoring, hiring, code review, system design, performance, GraphQL, Tailwind CSS, Storybook, micro-frontends.",
             "Experience:",
             "- Frontend Tech Lead at SaaS (2020-2024).",
             "- Senior Frontend at product (2017-2020).",
             "Education: BSc CS, KBTU, 2015.",
         ]),
    dict(email="bekzat.cv@example.com", name="Bekzat Visionov", company="ex-cv-startup",
         bio="ML engineer, computer vision.",
         primary="ml", resume=[
             "Bekzat Visionov", "Computer Vision Engineer", "Email: bekzat.cv@example.com", "Phone: +7 700 222 9911", "",
             "Summary: 4 years of computer vision projects. Built object detection, OCR pipelines.",
             "Skills: Python, PyTorch, TensorFlow, OpenCV, NumPy, Pandas, scikit-learn, Computer Vision, Docker, AWS, Git.",
             "Experience:",
             "- CV Engineer at startup (2020-2024): retail CV product.",
             "Education: MSc CS, KBTU, 2020.",
         ]),
    dict(email="aigul.designsys@example.com", name="Aigul Systemova", company="ex-design-systems",
         bio="Designer focused on design systems.",
         primary="design", resume=[
             "Aigul Systemova", "Design Systems Engineer", "Email: aigul.designsys@example.com", "Phone: +7 707 444 5577", "",
             "Summary: 4 years building and maintaining design systems. Cross-functional with engineers.",
             "Skills: Figma, design systems, tokens, prototyping, UI/UX, motion design, HTML, CSS, Tailwind CSS, Storybook.",
             "Experience:",
             "- Design Systems Engineer at SaaS (2020-2024).",
             "Education: BA Design, KazGASA, 2020.",
         ]),
]


# Map primary tag -> matching vacancy index ranges (for sensible match scores)
PRIMARY_TO_VAC_INDICES = {
    "python":  [0, 3, 13],            # Junior Python, Senior Backend Python, Junior JS (-)
    "react":   [1, 7, 12],            # React, Next.js, Tech Lead Frontend
    "ml":      [2],                   # ML Engineer
    "qa":      [4],                   # QA Automation
    "design":  [5],                   # Product Designer
    "data":    [6],                   # Data Analyst
    "golang":  [8],                   # Golang Backend
    "rn":      [9],                   # React Native
    "ios":     [10],                  # iOS
    "android": [11],                  # Android
    "lead":    [12, 21],              # Tech Lead Frontend, EM
    "js":      [13, 1],               # Junior JS, React
    "devops":  [14, 15, 17, 20],      # DevOps, SRE, Platform, Junior DevOps
    "cloud":   [16],                  # Cloud Architect
    "db":      [18],                  # Database Engineer
    "security":[19],                  # Security
    "manager": [21],                  # Engineering Manager
}


def seed():
    reset_db()
    create_db_and_tables()

    with Session(engine) as session:
        # ----- Recruiters -----
        recruiter_users: list[User] = []
        for r in RECRUITERS:
            u = User(
                email=r["email"],
                hashed_password=get_password_hash("test1234"),
                name=r["name"],
                role="recruiter",
                company=r["company"],
                bio=r["bio"],
            )
            session.add(u)
            session.commit()
            session.refresh(u)
            recruiter_users.append(u)
            print(f"recruiter id={u.id} {u.email} ({u.company})")

        # ----- Vacancies -----
        db_vacancies: list[Vacancy] = []
        for v in VACANCIES:
            embedding = ai_service.generate_embedding(f"{v['title']} {v['description']}")
            db_v = Vacancy(
                user_id=recruiter_users[v["recruiter"]].id,
                title=v["title"],
                description=v["description"],
                embedding_json=ai_service.embedding_to_json(embedding),
                salary_min=v["salary_min"],
                salary_max=v["salary_max"],
                salary_currency="KZT",
                requires_interview=v["requires_interview"],
                max_interview_attempts=3,
            )
            session.add(db_v)
            session.commit()
            session.refresh(db_v)
            db_vacancies.append(db_v)
            print(f"  vacancy id={db_v.id} {db_v.title[:40]} (interview={db_v.requires_interview})")

        # ----- Seekers + their PDFs -----
        seekers: list[tuple[User, dict, Path]] = []
        for s in SEEKERS:
            u = User(
                email=s["email"],
                hashed_password=get_password_hash("test1234"),
                name=s["name"],
                role="seeker",
                company=s.get("company"),
                bio=s.get("bio"),
            )
            session.add(u)
            session.commit()
            session.refresh(u)
            pdf_filename = f"{u.id}_{u.name.replace(' ', '_')}.pdf"
            pdf_path = UPLOAD_DIR / pdf_filename
            make_pdf(pdf_path, s["resume"])
            seekers.append((u, s, pdf_path))
        print(f"created {len(seekers)} seekers")

        # ----- Inject the user's real PDF -----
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
            seekers.append((real_user, {"resume": [], "primary": "manager"}, real_pdf_path))
            print(f"  REAL USER added: {real_user.email}")

        # ----- Build applications + interview history -----
        random.seed(2026)
        statuses = ["New", "Interview", "Hired", "Rejected"]
        # Each seeker applies to 2-4 vacancies: 1 strong match (by primary) + 1-3 random.
        for user, sdata, pdf_path in seekers:
            primary = sdata.get("primary", "python")
            strong_indices = PRIMARY_TO_VAC_INDICES.get(primary, [0])
            # 1 strong + 2-3 random others (avoid duplicates)
            n_extras = random.randint(1, 3)
            extra_pool = [i for i in range(len(db_vacancies)) if i not in strong_indices]
            extras = random.sample(extra_pool, min(n_extras, len(extra_pool)))
            target_vacs = list(set([random.choice(strong_indices)] + extras))

            with open(pdf_path, "rb") as f:
                file_bytes = f.read()
            resume_text = ai_service.extract_text_from_pdf(file_bytes)
            if not resume_text:
                continue
            contact = ai_service.extract_contact_info(resume_text)
            resume_emb = ai_service.generate_embedding(resume_text)

            for v_idx in target_vacs:
                vacancy = db_vacancies[v_idx]
                vac_emb = ai_service.json_to_embedding(vacancy.embedding_json)
                match = ai_service.calculate_similarity(resume_emb, vac_emb)

                candidate = Candidate(
                    name=user.name,
                    email=user.email,
                    phone=contact.get("phone"),
                    filename=pdf_path.name,
                    resume_text=resume_text,
                    embedding_json=ai_service.embedding_to_json(resume_emb),
                )
                session.add(candidate)
                session.commit()
                session.refresh(candidate)

                # Status: tied to match score for realism
                if match >= 75:
                    status = random.choice(["Interview", "Interview", "Hired", "New"])
                elif match >= 55:
                    status = random.choice(["New", "New", "Interview", "Rejected"])
                else:
                    status = random.choice(["New", "Rejected", "Rejected"])

                application = Application(
                    vacancy_id=vacancy.id,
                    candidate_id=candidate.id,
                    match_score=match,
                    status=status,
                    applied_at=datetime.utcnow() - timedelta(days=random.randint(0, 30), hours=random.randint(0, 23)),
                )
                session.add(application)
                session.commit()
                session.refresh(application)

                # Add interview sessions ONLY for interview-required vacancies, with 50% probability
                if vacancy.requires_interview and random.random() < 0.65:
                    n_attempts = random.randint(1, min(3, vacancy.max_interview_attempts))
                    base_score = max(20, min(95, match + random.randint(-15, 15)))
                    # progressively improving scores like a real candidate
                    attempts_scores = sorted(
                        [max(15, min(98, base_score + random.randint(-12, 6) + i * random.randint(0, 8))) for i in range(n_attempts)]
                    )

                    qs_result = generate_interview_questions(
                        vacancy.title, vacancy.description,
                        ai_service.extract_skills(vacancy.description),
                    )
                    qs = qs_result["questions"][:5]
                    qs_mode = "rule"

                    for i, target_score in enumerate(attempts_scores):
                        completed_at = application.applied_at + timedelta(hours=i + 1, minutes=random.randint(0, 59))
                        # post-apply tied to application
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

                        for q in qs:
                            if target_score >= 80:
                                ans = (
                                    "Я подробно расскажу: " +
                                    " ".join(q.get("expected_keywords") or []) +
                                    ". Использовал в реальных проектах, понимаю архитектурные принципы и тонкости работы."
                                )
                            elif target_score >= 55:
                                ans = (
                                    "В целом знаком: " +
                                    ", ".join((q.get("expected_keywords") or [])[:2]) +
                                    ". Использовал, но не во всех проектах."
                                )
                            else:
                                ans = "Слышал, но не использовал на практике."

                            score, kw, length, sem = quick_score(ans, q.get("expected_keywords") or [])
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
                                answer=ans,
                                score=score,
                                keyword_coverage=kw,
                                length_score=length,
                                semantic_score=sem,
                                feedback=feedback,
                                mode=qs_mode,
                            ))
                        session.commit()

        # ----- Summary -----
        print()
        print("=" * 60)
        print("BIG SEED COMPLETE")
        print()
        print("Recruiters:")
        for r in RECRUITERS:
            print(f"  {r['email']}  / test1234   ({r['company']})")
        print()
        print(f"Seekers ({len(seekers)} total):")
        for u, _, _ in seekers[:5]:
            print(f"  {u.email}  / test1234   ({u.name})")
        print(f"  ...and {len(seekers) - 5} more")


if __name__ == "__main__":
    seed()
