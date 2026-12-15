import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import PlainTextResponse
from fastapi.staticfiles import StaticFiles

from app.database import engine, Base, SessionLocal
from app.config import settings
from app.initial_data import seed_database, auto_migrate
from app.routers import auth, catalogue, orders, measurements, wishlist, payments, admin, addresses, chat

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create all DB tables
    Base.metadata.create_all(bind=engine)
    
    # Auto-migrate any missing columns
    auto_migrate(engine)
    
    # Run data seeding
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield

app = FastAPI(
    title="Custom Blouse Designing and Stitching Platform API",
    version="1.0.0",
    lifespan=lifespan
)

# Enable CORS for frontend clients and GZip for smaller JSON payloads
app.add_middleware(GZipMiddleware, minimum_size=1000)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/", response_class=PlainTextResponse)
def home():
    return "Custom Blouse Designing and Stitching Platform API is running!"

@app.get("/api/ping")
@app.get("/ping")
def ping():
    raw_url = (settings.DATABASE_URL or "").strip().lower()
    if raw_url.startswith("psql "):
        raw_url = raw_url[5:].strip()
    raw_url = raw_url.strip("'\"")
    if "mysql" in raw_url.split("://", 1)[0]:
        db_type = "mysql"
    elif "postgres" in raw_url.split("://", 1)[0]:
        db_type = "postgresql"
    else:
        db_type = "sqlite_ephemeral"
    is_persistent_db = db_type != "sqlite_ephemeral"
    return {
        "status": "ok",
        "service": "Ammaji Fashions API",
        "database": db_type,
        "persistent": is_persistent_db,
        "razorpayEnabled": bool(settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET),
    }

# Mount routers
app.include_router(auth.router)
app.include_router(catalogue.router)
app.include_router(orders.router)
app.include_router(measurements.router)
app.include_router(addresses.router)
app.include_router(wishlist.router)
app.include_router(payments.router)
app.include_router(admin.router)
app.include_router(chat.router)

# Serve backend static & uploaded images
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
STATIC_DIR = os.path.join(BASE_DIR, "static")
UPLOADS_DIR = os.path.join(BASE_DIR, "uploads")
os.makedirs(STATIC_DIR, exist_ok=True)
os.makedirs(UPLOADS_DIR, exist_ok=True)
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
app.mount("/uploads", StaticFiles(directory=UPLOADS_DIR), name="uploads")

if __name__ == "__main__":
    import uvicorn
    import os
    port = int(os.getenv("PORT", "8080"))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=True)
