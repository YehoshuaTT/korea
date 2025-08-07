from fastapi import FastAPI, APIRouter, HTTPException, Query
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
import random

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
# Static/Generated Content (CREDIT-FREE)
# -----------------
# Words bank (curated basic everyday vocab). Category helps future filtering.
WORDS: List[Dict[str, str]] = [
    # Food & drinks
    {"ko":"김치","he":"קימצ׳י","rom":"gimchi","cat":"food"},
    {"ko":"비빔밥","he":"ביבימבאפ","rom":"bibimbap","cat":"food"},
    {"ko":"불고기","he":"בולגוגי","rom":"bulgogi","cat":"food"},
    {"ko":"라면","he":"ראמן","rom":"ramyeon","cat":"food"},
    {"ko":"떡볶이","he":"טוקבוקי","rom":"tteokbokki","cat":"food"},
    {"ko":"물","he":"מים","rom":"mul","cat":"food"},
    {"ko":"우유","he":"חלב","rom":"uyu","cat":"food"},
    {"ko":"커피","he":"קפה","rom":"keopi","cat":"food"},
    {"ko":"차","he":"תה","rom":"cha","cat":"food"},
    {"ko":"밥","he":"אורז/ארוחה","rom":"bap","cat":"food"},
    {"ko":"고기","he":"בשר","rom":"gogi","cat":"food"},
    {"ko":"과일","he":"פירות","rom":"gwail","cat":"food"},
    {"ko":"빵","he":"לחם","rom":"ppang","cat":"food"},
    {"ko":"계란","he":"ביצה","rom":"gyeran","cat":"food"},
    {"ko":"치즈","he":"גבינה","rom":"chijeu","cat":"food"},
    {"ko":"샐러드","he":"סלט","rom":"saelleodeu","cat":"food"},
    # Places & transport
    {"ko":"학교","he":"בית ספר","rom":"hakgyo","cat":"place"},
    {"ko":"집","he":"בית","rom":"jip","cat":"place"},
    {"ko":"도서관","he":"ספריה","rom":"doseogwan","cat":"place"},
    {"ko":"병원","he":"בית חולים","rom":"byeongwon","cat":"place"},
    {"ko":"공원","he":"פארק","rom":"gongwon","cat":"place"},
    {"ko":"식당","he":"מסעדה","rom":"sikdang","cat":"place"},
    {"ko":"카페","he":"קפה (בית קפה)","rom":"kape","cat":"place"},
    {"ko":"시장","he":"שוק","rom":"sijang","cat":"place"},
    {"ko":"편의점","he":"מכולת 24/7","rom":"pyeonuijeom","cat":"place"},
    {"ko":"지하철","he":"מטרו","rom":"jihacheol","cat":"transport"},
    {"ko":"버스","he":"אוטובוס","rom":"beoseu","cat":"transport"},
    {"ko":"역","he":"תחנה","rom":"yeok","cat":"transport"},
    # People & social
    {"ko":"친구","he":"חבר","rom":"chingu","cat":"people"},
    {"ko":"가족","he":"משפחה","rom":"gajok","cat":"people"},
    {"ko":"선생님","he":"מורה","rom":"seonsaengnim","cat":"people"},
    {"ko":"학생","he":"תלמיד","rom":"haksaeng","cat":"people"},
    {"ko":"사랑","he":"אהבה","rom":"sarang","cat":"social"},
    {"ko":"미안해요","he":"סליחה","rom":"mianhaeyo","cat":"social"},
    {"ko":"감사합니다","he":"תודה","rom":"gamsahamnida","cat":"social"},
    {"ko":"주세요","he":"בבקשה תן/י","rom":"juseyo","cat":"social"},
    {"ko":"얼마예요","he":"כמה זה?","rom":"eolmayeyo","cat":"shopping"},
    {"ko":"좋아요","he":"מעולה","rom":"joayo","cat":"social"},
    {"ko":"싫어요","he":"לא אוהב","rom":"silheoyo","cat":"social"},
    {"ko":"괜찮아요","he":"בסדר","rom":"gwaenchanayo","cat":"social"},
    {"ko":"맞아요","he":"נכון","rom":"majayo","cat":"social"},
    {"ko":"아니요","he":"לא","rom":"aniyo","cat":"social"},
    {"ko":"네","he":"כן","rom":"ne","cat":"social"},
    {"ko":"안녕하세요","he":"שלום","rom":"annyeonghaseyo","cat":"social"},
    {"ko":"안녕히 가세요","he":"להתראות","rom":"annyeonghi gaseyo","cat":"social"},
    # Objects & daily
    {"ko":"전화","he":"טלפון","rom":"jeonhwa","cat":"daily"},
    {"ko":"책","he":"ספר","rom":"chaek","cat":"daily"},
    {"ko":"컴퓨터","he":"מחשב","rom":"keompyuteo","cat":"daily"},
    {"ko":"음악","he":"מוסיקה","rom":"eumak","cat":"daily"},
    {"ko":"영화","he":"סרט","rom":"yeonghwa","cat":"daily"},
    {"ko":"사진","he":"תמונה","rom":"sajin","cat":"daily"},
    {"ko":"게임","he":"משחק","rom":"geim","cat":"daily"},
    {"ko":"운동","he":"ספורט","rom":"undong","cat":"daily"},
    {"ko":"여행","he":"טיול","rom":"yeohaeng","cat":"daily"},
    {"ko":"시간","he":"זמן","rom":"sigan","cat":"daily"},
    {"ko":"오늘","he":"היום","rom":"oneul","cat":"daily"},
    {"ko":"내일","he":"מחר","rom":"naeil","cat":"daily"},
    {"ko":"어제","he":"אתמול","rom":"eoje","cat":"daily"},
    {"ko":"오전","he":"בוקר","rom":"ojeon","cat":"daily"},
    {"ko":"오후","he":"אחר הצהריים","rom":"ohu","cat":"daily"},
]

# Base letters and vowels (initial set). We can algorithmically combine to create many syllables cheaply.
LETTERS = [
    {"ch":"ㄱ","he":"ג/ק","rom":"g/k"}, {"ch":"ㄴ","he":"נ","rom":"n"}, {"ch":"ㄷ","he":"ד/ט","rom":"d/t"},
    {"ch":"ㄹ","he":"ר/ל","rom":"r/l"}, {"ch":"ㅁ","he":"מ","rom":"m"}, {"ch":"ㅂ","he":"ב/פ","rom":"b/p"},
    {"ch":"ㅅ","he":"ס","rom":"s"}, {"ch":"ㅇ","he":"—/נג","rom":"ng/silent"}, {"ch":"ㅈ","he":"ג׳","rom":"j"},
    {"ch":"ㅊ","he":"צ׳","rom":"ch"}, {"ch":"ㅋ","he":"ק קשה","rom":"k"}, {"ch":"ㅌ","he":"ט קשה","rom":"t"},
    {"ch":"ㅍ","he":"פ קשה","rom":"p"}, {"ch":"ㅎ","he":"ה","rom":"h"}
]
VOWELS = [
    {"ch":"ㅏ","rom":"a"}, {"ch":"ㅓ","rom":"eo"}, {"ch":"ㅗ","rom":"o"}, {"ch":"ㅜ","rom":"u"},
    {"ch":"ㅡ","rom":"eu"}, {"ch":"ㅣ","rom":"i"}, {"ch":"ㅐ","rom":"ae"}, {"ch":"ㅔ","rom":"e"}
]

# Helper to generate sample syllables for a given consonant cheaply
VOWEL_FORMS = ["가","거","고","구","그","기","개","게"], ["나","너","노","누","느","니","내","네"], ["다","더","도","두","드","디","대","데"], ["라","러","로","루","르","리","래","레"], ["마","머","모","무","므","미","매","메"], ["바","버","보","부","브","비","배","베"], ["사","서","소","수","스","시","새","세"], ["아","어","오","우","으","이","애","에"], ["자","저","조","주","즈","지","재","제"], ["차","처","초","추","츠","치","채","체"], ["카","커","코","쿠","크","키","캐","케"], ["타","터","토","투","트","티","태","테"], ["파","퍼","포","푸","프","피","패","페"], ["하","허","호","후","흐","히","해","헤"]

# -----------------
# Routes
# -----------------
@api_router.get("/")
async def root():
    return {"message": "KoreFun API ready"}

@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(input: StatusCheckCreate):
    status_obj = StatusCheck(**input.model_dump())
    await db.status_checks.insert_one(status_obj.model_dump())
    return status_obj

@api_router.get("/status", response_model=List[StatusCheck])
async def get_status_checks():
    status_checks = await db.status_checks.find().to_list(100)
    return [StatusCheck(**{k: v for k, v in sc.items() if k != "_id"}) for sc in status_checks]

@api_router.post("/progress/award", response_model=Progress)
async def award_progress(payload: ProgressCreate):
    existing = await db.progress.find_one({"user_id": payload.user_id})
    if existing:
        existing.pop("_id", None)
        progress = Progress(**existing)
    else:
        progress = Progress(user_id=payload.user_id)

    progress.total_xp += max(0, payload.xp_delta)
    progress.total_stars += max(0, payload.stars)
    if payload.badge and payload.badge not in progress.badges:
        progress.badges.append(payload.badge)
    progress.last_active = datetime.utcnow()

    await db.progress.update_one({"user_id": progress.user_id}, {"$set": progress.model_dump()}, upsert=True)

    if payload.lesson_key:
        lc = LessonCompletion(user_id=payload.user_id, lesson_key=payload.lesson_key, stars=max(0, payload.stars), xp_earned=max(0, payload.xp_delta))
        await db.lesson_completions.insert_one(lc.model_dump())

    stored = await db.progress.find_one({"user_id": payload.user_id})
    if not stored:
        raise HTTPException(status_code=500, detail="Failed to persist progress")
    stored.pop("_id", None)
    return Progress(**stored)

@api_router.get("/progress/{user_id}", response_model=Progress)
async def get_progress(user_id: str):
    existing = await db.progress.find_one({"user_id": user_id})
    if not existing:
        progress = Progress(user_id=user_id)
        await db.progress.insert_one(progress.model_dump())
        return progress
    existing.pop("_id", None)
    return Progress(**existing)

# ------------- Content Endpoints (cheap, local, paginated) -------------
@api_router.get("/content/cards")
async def get_cards(limit: int = Query(24, ge=1, le=200), category: Optional[str] = None):
    items = WORDS
    if category and category != "all":
        items = [w for w in WORDS if w.get("cat") == category]
    # Random sample without exceeding length
    if limit >= len(items):
        sampled = items.copy()
        random.shuffle(sampled)
    else:
        sampled = random.sample(items, limit)
    return {"count": len(sampled), "items": sampled}

@api_router.get("/content/letters")
async def get_letters():
    # Provide letters and vowels; generate quick sample syllables per letter (first 3 forms)
    enriched = []
    for i, letter in enumerate(LETTERS):
        forms = VOWEL_FORMS[i % len(VOWEL_FORMS)]
        enriched.append({**letter, "samples": forms[:3]})
    return {"letters": enriched, "vowels": VOWELS}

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