"""
Database configuration for NeuroRecruit.
Uses SQLite with SQLModel for ORM.
"""

from sqlmodel import SQLModel, create_engine, Session
from sqlalchemy import text

# SQLite database file path
DATABASE_URL = "sqlite:///./neurorecruit.db"

# Create engine with SQLite-specific settings
# check_same_thread=False is required for FastAPI async operations
engine = create_engine(
    DATABASE_URL,
    echo=True,  # Set to False in production
    connect_args={"check_same_thread": False}
)


def _add_column_if_missing(conn, table: str, column: str, col_type: str) -> None:
    """Lightweight migration helper for SQLite."""
    rows = conn.execute(text(f"PRAGMA table_info({table})")).fetchall()
    existing = {row[1] for row in rows}
    if column not in existing:
        conn.execute(text(f'ALTER TABLE "{table}" ADD COLUMN "{column}" {col_type}'))


def run_lightweight_migrations() -> None:
    """Apply ALTER TABLE for new columns added over time (SQLite-safe)."""
    with engine.begin() as conn:
        # Check that tables exist before altering
        tables = {
            row[0] for row in conn.execute(
                text("SELECT name FROM sqlite_master WHERE type='table'")
            ).fetchall()
        }

        if "user" in tables:
            _add_column_if_missing(conn, "user", "avatar_url", "VARCHAR")
            _add_column_if_missing(conn, "user", "company", "VARCHAR")
            _add_column_if_missing(conn, "user", "bio", "VARCHAR")

        if "vacancy" in tables:
            _add_column_if_missing(conn, "vacancy", "salary_min", "INTEGER")
            _add_column_if_missing(conn, "vacancy", "salary_max", "INTEGER")
            _add_column_if_missing(conn, "vacancy", "salary_currency", "VARCHAR")
            _add_column_if_missing(conn, "vacancy", "requires_interview", "BOOLEAN DEFAULT 0")
            _add_column_if_missing(conn, "vacancy", "max_interview_attempts", "INTEGER DEFAULT 3")

        if "interviewsession" in tables:
            _add_column_if_missing(conn, "interviewsession", "vacancy_id", "INTEGER")
            _add_column_if_missing(conn, "interviewsession", "candidate_email", "VARCHAR")


def create_db_and_tables():
    """Create all database tables and apply lightweight migrations."""
    SQLModel.metadata.create_all(engine)
    run_lightweight_migrations()


def get_session():
    """
    Dependency injection for database sessions.
    Usage: session: Session = Depends(get_session)
    """
    with Session(engine) as session:
        yield session
