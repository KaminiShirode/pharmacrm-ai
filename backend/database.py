from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
import os
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://postgres:password@localhost:5432/hcp_crm")

# reconnects automatically if db was briefly down
engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

# create tables if not exists
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# db session per request
def init_db():
    """Call this explicitly to create tables — not at import time."""
    import models  # noqa: F401 — import so models register with Base
    Base.metadata.create_all(bind=engine)
