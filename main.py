from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from apscheduler.schedulers.asyncio import AsyncIOScheduler

from database import engine, Base
from routers.auth import router as auth_router
from routers.tasks import router as tasks_router
from routers.notifications import router as notif_router, check_and_send_alarms
from core.config import get_settings

settings = get_settings()

# ── Scheduler (fires alarm emails every 60 seconds) ───────────────────────────
scheduler = AsyncIOScheduler()


# ── Lifespan: runs on startup and shutdown ────────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create all DB tables if they don't exist
    async with engine.begin() as conn:
        # Import models so SQLAlchemy knows about them
        from models.user import User  # noqa: F401
        from models.task import Task  # noqa: F401
        await conn.run_sync(Base.metadata.create_all)

    # Start background alarm scheduler
    scheduler.add_job(check_and_send_alarms, "interval", seconds=60, id="alarm_checker")
    scheduler.start()
    print("✅ task.io backend started — alarm scheduler running")

    yield  # app runs here

    # Shutdown
    scheduler.shutdown(wait=False)
    await engine.dispose()
    print("🛑 task.io backend shut down")


# ── App ───────────────────────────────────────────────────────────────────────
app = FastAPI(
    title       = settings.APP_NAME,
    description = "Backend API for task.io — to-do app with alarms and email notifications",
    version     = "1.0.0",
    lifespan    = lifespan,
)

# ── CORS — allow your frontend origin ────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins    = [settings.FRONTEND_URL, "http://127.0.0.1:5500"],
    allow_credentials= True,
    allow_methods    = ["*"],
    allow_headers    = ["*"],
)

# ── Routers ───────────────────────────────────────────────────────────────────
app.include_router(auth_router)
app.include_router(tasks_router)
app.include_router(notif_router)


# ── Health check ──────────────────────────────────────────────────────────────
@app.get("/", tags=["Health"])
async def root():
    return {"status": "ok", "app": settings.APP_NAME}
