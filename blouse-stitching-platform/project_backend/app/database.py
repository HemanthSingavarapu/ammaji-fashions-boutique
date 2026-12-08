from urllib.parse import urlparse, parse_qsl, urlencode, urlunparse
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from app.config import settings

db_url = (settings.DATABASE_URL or "").strip()
if db_url.lower().startswith("psql "):
    db_url = db_url[5:].strip()
db_url = db_url.strip("'\"")

# Normalize PostgreSQL URL schemes explicitly to psycopg2 (SQLAlchemy 2.1 defaults postgresql:// to psycopg v3)
if db_url.startswith("postgres://"):
    db_url = db_url.replace("postgres://", "postgresql+psycopg2://", 1)
elif db_url.startswith("postgresql://"):
    db_url = db_url.replace("postgresql://", "postgresql+psycopg2://", 1)
elif db_url.startswith("postgresql+psycopg://"):
    db_url = db_url.replace("postgresql+psycopg://", "postgresql+psycopg2://", 1)

# Normalize MySQL URL schemes cleanly to mysql+pymysql://
if db_url.startswith("mysql://"):
    db_url = db_url.replace("mysql://", "mysql+pymysql://", 1)
elif db_url.startswith("mysql2://"):
    db_url = db_url.replace("mysql2://", "mysql+pymysql://", 1)

connect_args = {}
engine_kwargs = {}

if db_url.startswith("sqlite"):
    connect_args["check_same_thread"] = False
    engine_kwargs["connect_args"] = connect_args
elif db_url.startswith("mysql"):
    # PyMySQL does not accept ?sslmode= / ?ssl-mode= query parameters directly
    parsed = urlparse(db_url)
    qs = dict(parse_qsl(parsed.query))
    ssl_mode = (qs.pop("sslmode", "") or qs.pop("ssl-mode", "")).upper()
    if ssl_mode in ("REQUIRED", "REQUIRE", "VERIFY_CA", "VERIFY_IDENTITY"):
        connect_args["ssl"] = {}
    if qs:
        db_url = urlunparse(parsed._replace(query=urlencode(qs)))
    else:
        db_url = urlunparse(parsed._replace(query=""))

    engine_kwargs = {
        "connect_args": connect_args,
        "pool_pre_ping": True,
        "pool_recycle": 280,
        "pool_size": 10,
        "max_overflow": 20,
        "pool_timeout": 10
    }
else:
    engine_kwargs = {
        "connect_args": connect_args,
        "pool_pre_ping": True,
        "pool_recycle": 300,
        "pool_size": 10,
        "max_overflow": 20,
        "pool_timeout": 10
    }

engine = create_engine(
    db_url,
    **engine_kwargs
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
