from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# -----------------
# Models
# -----------------
class StatusCheck(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_name: str
    timestamp: datetime = Field(default_factory=datetime.utcnow)

class StatusCheckCreate(BaseModel):
    client_name: str

class ProgressCreate(BaseModel):
    user_id: str
    xp_delta: int = 0
    stars: int = 0
    badge: Optional[str] = None
    lesson_key: Optional[str] = None

class Progress(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    total_xp: int = 0
    total_stars: int = 0
    badges: List[str] = []
    streak_days: int = 0
    last_active: datetime = Field(default_factory=datetime.utcnow)

class LessonCompletion(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    lesson_key: str
    stars: int = 0
    xp_earned: int = 0
    created_at: datetime = Field(default_factory=datetime.utcnow)

# -----------------
# Routes
# -----------------
@api_router.get("/")
async def root():
    return {"message": "KoreFun API ready"}

@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(input: StatusCheckCreate):
    status_dict = input.dict()
    status_obj = StatusCheck(**status_dict)
    await db.status_checks.insert_one(status_obj.model_dump())
    return status_obj

@api_router.get("/status", response_model=List[StatusCheck])
async def get_status_checks():
    status_checks = await db.status_checks.find().to_list(100)
    return [StatusCheck(**{k: v for k, v in sc.items() if k != "_id"}) for sc in status_checks]

@api_router.post("/progress/award", response_model=Progress)
async def award_progress(payload: ProgressCreate):
    # Find or create progress for user
    existing = await db.progress.find_one({"user_id": payload.user_id})
    if existing:
        # Clean _id
        existing.pop("_id", None)
        progress = Progress(**existing)
    else:
        progress = Progress(user_id=payload.user_id)

    # Update accumulators
    progress.total_xp += max(0, payload.xp_delta)
    progress.total_stars += max(0, payload.stars)
    if payload.badge:
        if payload.badge not in progress.badges:
            progress.badges.append(payload.badge)
    progress.last_active = datetime.utcnow()

    # Upsert progress
    await db.progress.update_one(
        {"user_id": progress.user_id},
        {"$set": progress.model_dump()},
        upsert=True,
    )

    # Record lesson completion if provided
    if payload.lesson_key:
        lc = LessonCompletion(
            user_id=payload.user_id,
            lesson_key=payload.lesson_key,
            stars=max(0, payload.stars),
            xp_earned=max(0, payload.xp_delta),
        )
        await db.lesson_completions.insert_one(lc.model_dump())

    # Return updated progress
    stored = await db.progress.find_one({"user_id": payload.user_id})
    if not stored:
        raise HTTPException(status_code=500, detail="Failed to persist progress")
    stored.pop("_id", None)
    return Progress(**stored)

@api_router.get("/progress/{user_id}", response_model=Progress)
async def get_progress(user_id: str):
    existing = await db.progress.find_one({"user_id": user_id})
    if not existing:
        # Initialize on first fetch
        progress = Progress(user_id=user_id)
        await db.progress.insert_one(progress.model_dump())
        return progress
    existing.pop("_id", None)
    return Progress(**existing)

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()