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

# MongoDB connection - with fallback for development
try:
    mongo_url = os.environ.get('MONGO_URL', 'mongodb://localhost:27017')
    client = AsyncIOMotorClient(mongo_url)
    db = client[os.environ.get('DB_NAME', 'test_database')]
    # Test connection
    # client.admin.ping()  # Commented out for offline mode
    print("MongoDB connection ready")
except Exception as e:
    print(f"MongoDB not available, running in offline mode: {e}")
    client = None
    db = None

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
    # Food & drinks - מאכלים ומשקאות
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
    {"ko":"맥주","he":"בירה","rom":"maekju","cat":"food"},
    {"ko":"소주","he":"סוג׳ו (אלכוהול קוריאני)","rom":"soju","cat":"food"},
    {"ko":"와인","he":"יין","rom":"wain","cat":"food"},
    {"ko":"주스","he":"מיץ","rom":"juseu","cat":"food"},
    {"ko":"사과","he":"תפוח","rom":"sagwa","cat":"food"},
    {"ko":"바나나","he":"בננה","rom":"banana","cat":"food"},
    {"ko":"딸기","he":"תות","rom":"ttalgi","cat":"food"},
    {"ko":"포도","he":"ענבים","rom":"podo","cat":"food"},
    {"ko":"오렌지","he":"תפוז","rom":"orenji","cat":"food"},
    {"ko":"토마토","he":"עגבנייה","rom":"tomato","cat":"food"},
    {"ko":"양파","he":"בצל","rom":"yangpa","cat":"food"},
    {"ko":"마늘","he":"שום","rom":"maneul","cat":"food"},
    {"ko":"당근","he":"גזר","rom":"danggeun","cat":"food"},
    {"ko":"감자","he":"תפוח אדמה","rom":"gamja","cat":"food"},
    {"ko":"양배추","he":"כרוב","rom":"yangbaechu","cat":"food"},
    {"ko":"고추","he":"פלפל חריף","rom":"gochu","cat":"food"},
    {"ko":"소금","he":"מלח","rom":"sogeum","cat":"food"},
    {"ko":"설탕","he":"סוכר","rom":"seoltang","cat":"food"},
    {"ko":"기름","he":"שמן","rom":"gireum","cat":"food"},
    {"ko":"된장","he":"מיזו קוריאני","rom":"doenjang","cat":"food"},
    {"ko":"간장","he":"רוטב סויה","rom":"ganjang","cat":"food"},
    {"ko":"고춧가루","he":"אבקת צ׳ילי","rom":"gochugaru","cat":"food"},
    {"ko":"참기름","he":"שמן שומשום","rom":"chamgireum","cat":"food"},
    {"ko":"밀가루","he":"קמח","rom":"milgaru","cat":"food"},
    {"ko":"쌀","he":"אורז (גלם)","rom":"ssal","cat":"food"},
    
    # Places & transport - מקומות ותחבורה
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
    {"ko":"공항","he":"שדה תעופה","rom":"gonghang","cat":"place"},
    {"ko":"은행","he":"בנק","rom":"eunhaeng","cat":"place"},
    {"ko":"우체국","he":"דואר","rom":"ucheguk","cat":"place"},
    {"ko":"약국","he":"בית מרקחת","rom":"yakguk","cat":"place"},
    {"ko":"백화점","he":"כלבו","rom":"baekhwajeom","cat":"place"},
    {"ko":"마트","he":"סופרמרקט","rom":"mateu","cat":"place"},
    {"ko":"호텔","he":"מלון","rom":"hotel","cat":"place"},
    {"ko":"모텔","he":"מוטל","rom":"motel","cat":"place"},
    {"ko":"극장","he":"קולנוע","rom":"geukjang","cat":"place"},
    {"ko":"노래방","he":"קריוקי","rom":"noraebang","cat":"place"},
    {"ko":"PC방","he":"מקום מחשבים","rom":"PC-bang","cat":"place"},
    {"ko":"헬스장","he":"חדר כושר","rom":"helseu-jang","cat":"place"},
    {"ko":"수영장","he":"בריכת שחייה","rom":"suyeongjang","cat":"place"},
    {"ko":"해변","he":"חוף ים","rom":"haebyeon","cat":"place"},
    {"ko":"산","he":"הר","rom":"san","cat":"place"},
    {"ko":"강","he":"נהר","rom":"gang","cat":"place"},
    {"ko":"바다","he":"ים","rom":"bada","cat":"place"},
    {"ko":"섬","he":"אי","rom":"seom","cat":"place"},
    {"ko":"다리","he":"גשר","rom":"dari","cat":"place"},
    {"ko":"길","he":"כביש/דרך","rom":"gil","cat":"place"},
    {"ko":"골목","he":"סמטה","rom":"golmok","cat":"place"},
    
    # People & relationships - אנשים ויחסים
    {"ko":"친구","he":"חבר","rom":"chingu","cat":"people"},
    {"ko":"가족","he":"משפחה","rom":"gajok","cat":"people"},
    {"ko":"선생님","he":"מורה","rom":"seonsaengnim","cat":"people"},
    {"ko":"학생","he":"תלמיד","rom":"haksaeng","cat":"people"},
    {"ko":"아빠","he":"אבא","rom":"appa","cat":"people"},
    {"ko":"엄마","he":"אמא","rom":"eomma","cat":"people"},
    {"ko":"할아버지","he":"סבא","rom":"harabeoji","cat":"people"},
    {"ko":"할머니","he":"סבתא","rom":"halmeoni","cat":"people"},
    {"ko":"형","he":"אח גדול (לגבר)","rom":"hyeong","cat":"people"},
    {"ko":"누나","he":"אחות גדולה (לגבר)","rom":"nuna","cat":"people"},
    {"ko":"오빠","he":"אח גדול (לאישה)","rom":"oppa","cat":"people"},
    {"ko":"언니","he":"אחות גדולה (לאישה)","rom":"eonni","cat":"people"},
    {"ko":"동생","he":"אח/אחות צעיר/ה","rom":"dongsaeng","cat":"people"},
    {"ko":"남편","he":"בעל","rom":"nampyeon","cat":"people"},
    {"ko":"아내","he":"אישה","rom":"anae","cat":"people"},
    {"ko":"아들","he":"בן","rom":"adeul","cat":"people"},
    {"ko":"딸","he":"בת","rom":"ttal","cat":"people"},
    {"ko":"삼촌","he":"דוד","rom":"samchon","cat":"people"},
    {"ko":"이모","he":"דודה","rom":"imo","cat":"people"},
    {"ko":"사장님","he":"בוס","rom":"sajangnim","cat":"people"},
    {"ko":"직원","he":"עובד","rom":"jigwon","cat":"people"},
    {"ko":"의사","he":"רופא","rom":"uisa","cat":"people"},
    {"ko":"간호사","he":"אח/ות","rom":"ganhosa","cat":"people"},
    {"ko":"경찰","he":"שוטר","rom":"gyeongchal","cat":"people"},
    {"ko":"운전사","he":"נהג","rom":"unjeonsa","cat":"people"},
    {"ko":"요리사","he":"טבח","rom":"yorisa","cat":"people"},
    
    # Social expressions & phrases - ביטויים חברתיים
    {"ko":"사랑","he":"אהבה","rom":"sarang","cat":"social"},
    {"ko":"미안해요","he":"סליחה","rom":"mianhaeyo","cat":"social"},
    {"ko":"감사합니다","he":"תודה","rom":"gamsahamnida","cat":"social"},
    {"ko":"주세요","he":"בבקשה תן/י","rom":"juseyo","cat":"social"},
    {"ko":"좋아요","he":"מעולה","rom":"joayo","cat":"social"},
    {"ko":"싫어요","he":"לא אוהב","rom":"silheoyo","cat":"social"},
    {"ko":"괜찮아요","he":"בסדר","rom":"gwaenchanayo","cat":"social"},
    {"ko":"맞아요","he":"נכון","rom":"majayo","cat":"social"},
    {"ko":"아니요","he":"לא","rom":"aniyo","cat":"social"},
    {"ko":"네","he":"כן","rom":"ne","cat":"social"},
    {"ko":"안녕하세요","he":"שלום","rom":"annyeonghaseyo","cat":"social"},
    {"ko":"안녕히 가세요","he":"להתראות","rom":"annyeonghi gaseyo","cat":"social"},
    {"ko":"처음 뵙겠습니다","he":"נעים להכיר","rom":"cheoeum boepgetseumnida","cat":"social"},
    {"ko":"잘 부탁드립니다","he":"אנא דאגו לי","rom":"jal butakdeurimnida","cat":"social"},
    {"ko":"수고하셨습니다","he":"עבדת קשה","rom":"sugohasheotseumnida","cat":"social"},
    {"ko":"축하합니다","he":"ברכות","rom":"chukahaemnida","cat":"social"},
    {"ko":"생일 축하해요","he":"יום הולדת שמח","rom":"saengil chukahe","cat":"social"},
    {"ko":"새해 복 많이 받으세요","he":"שנה טובה","rom":"saehae bok manhi badeuseyo","cat":"social"},
    {"ko":"건배","he":"לחיים","rom":"geonbae","cat":"social"},
    {"ko":"잠깐만요","he":"רגע בבקשה","rom":"jamkkanman","cat":"social"},
    {"ko":"도와주세요","he":"עזרו לי בבקשה","rom":"dowajuseyo","cat":"social"},
    {"ko":"모르겠어요","he":"אני לא יודע","rom":"moreugesseoyo","cat":"social"},
    {"ko":"알겠습니다","he":"הבנתי","rom":"algetseumnida","cat":"social"},
    {"ko":"실례합니다","he":"סליחה (כשעוברים)","rom":"sillyehabnida","cat":"social"},
    
    # Shopping & money - קניות וכסף
    {"ko":"얼마예요","he":"כמה זה?","rom":"eolmayeyo","cat":"shopping"},
    {"ko":"돈","he":"כסף","rom":"don","cat":"shopping"},
    {"ko":"비싸요","he":"יקר","rom":"bissayo","cat":"shopping"},
    {"ko":"싸요","he":"זול","rom":"ssayo","cat":"shopping"},
    {"ko":"할인","he":"הנחה","rom":"harin","cat":"shopping"},
    {"ko":"신용카드","he":"כרטיס אשראי","rom":"sinyongkadeu","cat":"shopping"},
    {"ko":"현금","he":"מזומן","rom":"hyeongeum","cat":"shopping"},
    {"ko":"계산","he":"חישוב/תשלום","rom":"gyesan","cat":"shopping"},
    {"ko":"영수증","he":"קבלה","rom":"yeongsujeung","cat":"shopping"},
    {"ko":"포장","he":"אריזה","rom":"pojang","cat":"shopping"},
    {"ko":"배달","he":"משלוח","rom":"baedal","cat":"shopping"},
    {"ko":"주문","he":"הזמנה","rom":"jumun","cat":"shopping"},
    {"ko":"메뉴","he":"תפריט","rom":"menyu","cat":"shopping"},
    {"ko":"음식","he":"אוכל","rom":"eumsik","cat":"shopping"},
    
    # Objects & daily items - חפצים ופריטים יומיומיים
    {"ko":"전화","he":"טלפון","rom":"jeonhwa","cat":"daily"},
    {"ko":"책","he":"ספר","rom":"chaek","cat":"daily"},
    {"ko":"컴퓨터","he":"מחשב","rom":"keompyuteo","cat":"daily"},
    {"ko":"음악","he":"מוסיקה","rom":"eumak","cat":"daily"},
    {"ko":"영화","he":"סרט","rom":"yeonghwa","cat":"daily"},
    {"ko":"사진","he":"תמונה","rom":"sajin","cat":"daily"},
    {"ko":"게임","he":"משחק","rom":"geim","cat":"daily"},
    {"ko":"운동","he":"ספורט","rom":"undong","cat":"daily"},
    {"ko":"여행","he":"טיול","rom":"yeohaeng","cat":"daily"},
    {"ko":"핸드폰","he":"נייד","rom":"haendeupeon","cat":"daily"},
    {"ko":"노트북","he":"לפטופ","rom":"noteubuk","cat":"daily"},
    {"ko":"텔레비전","he":"טלוויזיה","rom":"tellebijeon","cat":"daily"},
    {"ko":"라디오","he":"רדיו","rom":"radio","cat":"daily"},
    {"ko":"시계","he":"שעון","rom":"sigye","cat":"daily"},
    {"ko":"가방","he":"תיק","rom":"gabang","cat":"daily"},
    {"ko":"지갑","he":"ארנק","rom":"jigap","cat":"daily"},
    {"ko":"열쇠","he":"מפתח","rom":"yeolsoe","cat":"daily"},
    {"ko":"안경","he":"משקפיים","rom":"angyeong","cat":"daily"},
    {"ko":"모자","he":"כובע","rom":"moja","cat":"daily"},
    {"ko":"신발","he":"נעליים","rom":"sinbal","cat":"daily"},
    {"ko":"옷","he":"בגדים","rom":"ot","cat":"daily"},
    {"ko":"바지","he":"מכנסיים","rom":"baji","cat":"daily"},
    {"ko":"치마","he":"חצאית","rom":"chima","cat":"daily"},
    {"ko":"셔츠","he":"חולצה","rom":"syeocheu","cat":"daily"},
    {"ko":"재킷","he":"ז׳קט","rom":"jaekit","cat":"daily"},
    {"ko":"코트","he":"מעיל","rom":"koteu","cat":"daily"},
    {"ko":"양말","he":"גרביים","rom":"yangmal","cat":"daily"},
    {"ko":"속옷","he":"תחתונים","rom":"sogot","cat":"daily"},
    {"ko":"수건","he":"מגבת","rom":"sugeon","cat":"daily"},
    {"ko":"비누","he":"סבון","rom":"binu","cat":"daily"},
    {"ko":"샴푸","he":"שמפו","rom":"syampu","cat":"daily"},
    {"ko":"칫솔","he":"מברשת שיניים","rom":"chitsol","cat":"daily"},
    {"ko":"치약","he":"משחת שיניים","rom":"chiyak","cat":"daily"},
    
    # Time & dates - זמן ותאריכים
    {"ko":"시간","he":"זמן","rom":"sigan","cat":"time"},
    {"ko":"오늘","he":"היום","rom":"oneul","cat":"time"},
    {"ko":"내일","he":"מחר","rom":"naeil","cat":"time"},
    {"ko":"어제","he":"אתמול","rom":"eoje","cat":"time"},
    {"ko":"오전","he":"בוקר","rom":"ojeon","cat":"time"},
    {"ko":"오후","he":"אחר הצהריים","rom":"ohu","cat":"time"},
    {"ko":"저녁","he":"ערב","rom":"jeonyeok","cat":"time"},
    {"ko":"밤","he":"לילה","rom":"bam","cat":"time"},
    {"ko":"새벽","he":"לפנות בוקר","rom":"saebyeok","cat":"time"},
    {"ko":"주말","he":"סוף שבוע","rom":"jumal","cat":"time"},
    {"ko":"월요일","he":"יום שני","rom":"woryoil","cat":"time"},
    {"ko":"화요일","he":"יום שלישי","rom":"hwayoil","cat":"time"},
    {"ko":"수요일","he":"יום רביעי","rom":"suyoil","cat":"time"},
    {"ko":"목요일","he":"יום חמישי","rom":"mogyoil","cat":"time"},
    {"ko":"금요일","he":"יום שישי","rom":"geumyoil","cat":"time"},
    {"ko":"토요일","he":"שבת","rom":"toyoil","cat":"time"},
    {"ko":"일요일","he":"יום ראשון","rom":"iryoil","cat":"time"},
    {"ko":"년","he":"שנה","rom":"nyeon","cat":"time"},
    {"ko":"월","he":"חודש","rom":"wol","cat":"time"},
    {"ko":"일","he":"יום","rom":"il","cat":"time"},
    {"ko":"시","he":"שעה","rom":"si","cat":"time"},
    {"ko":"분","he":"דקה","rom":"bun","cat":"time"},
    {"ko":"초","he":"שנייה","rom":"cho","cat":"time"},
    
    # Weather & seasons - מזג אויר ועונות
    {"ko":"날씨","he":"מזג אויר","rom":"nalssi","cat":"weather"},
    {"ko":"비","he":"גשם","rom":"bi","cat":"weather"},
    {"ko":"눈","he":"שלג","rom":"nun","cat":"weather"},
    {"ko":"바람","he":"רוח","rom":"baram","cat":"weather"},
    {"ko":"해","he":"שמש","rom":"hae","cat":"weather"},
    {"ko":"구름","he":"עננים","rom":"gureum","cat":"weather"},
    {"ko":"덥다","he":"חם","rom":"deopda","cat":"weather"},
    {"ko":"춥다","he":"קר","rom":"chupda","cat":"weather"},
    {"ko":"따뜻하다","he":"חמים","rom":"ttatteuthada","cat":"weather"},
    {"ko":"시원하다","he":"מגניב/קריר","rom":"siwonhada","cat":"weather"},
    {"ko":"봄","he":"אביב","rom":"bom","cat":"weather"},
    {"ko":"여름","he":"קיץ","rom":"yeoreum","cat":"weather"},
    {"ko":"가을","he":"סתיו","rom":"gaeul","cat":"weather"},
    {"ko":"겨울","he":"חורף","rom":"gyeoul","cat":"weather"},
    
    # Colors - צבעים
    {"ko":"색깔","he":"צבע","rom":"saekkal","cat":"color"},
    {"ko":"빨간색","he":"אדום","rom":"ppalgansaek","cat":"color"},
    {"ko":"파란색","he":"כחול","rom":"paransaek","cat":"color"},
    {"ko":"노란색","he":"צהוב","rom":"noransaek","cat":"color"},
    {"ko":"초록색","he":"ירוק","rom":"choroksaek","cat":"color"},
    {"ko":"검은색","he":"שחור","rom":"geomeunsaek","cat":"color"},
    {"ko":"흰색","he":"לבן","rom":"huinsaek","cat":"color"},
    {"ko":"회색","he":"אפור","rom":"hoesaek","cat":"color"},
    {"ko":"갈색","he":"חום","rom":"galsaek","cat":"color"},
    {"ko":"분홍색","he":"ורוד","rom":"bunhongsaek","cat":"color"},
    {"ko":"주황색","he":"כתום","rom":"juhangsaek","cat":"color"},
    {"ko":"보라색","he":"סגול","rom":"borasaek","cat":"color"},
    
    # Numbers - מספרים
    {"ko":"하나","he":"אחד","rom":"hana","cat":"number"},
    {"ko":"둘","he":"שניים","rom":"dul","cat":"number"},
    {"ko":"셋","he":"שלושה","rom":"set","cat":"number"},
    {"ko":"넷","he":"ארבעה","rom":"net","cat":"number"},
    {"ko":"다섯","he":"חמישה","rom":"daseot","cat":"number"},
    {"ko":"여섯","he":"שישה","rom":"yeoseot","cat":"number"},
    {"ko":"일곱","he":"שבעה","rom":"ilgop","cat":"number"},
    {"ko":"여덟","he":"שמונה","rom":"yeodeol","cat":"number"},
    {"ko":"아홉","he":"תשעה","rom":"ahop","cat":"number"},
    {"ko":"열","he":"עשרה","rom":"yeol","cat":"number"},
    
    # Emotions & feelings - רגשות
    {"ko":"행복하다","he":"מאושר","rom":"haengbokhada","cat":"emotion"},
    {"ko":"슬프다","he":"עצוב","rom":"seulpeuda","cat":"emotion"},
    {"ko":"화나다","he":"כועס","rom":"hwanada","cat":"emotion"},
    {"ko":"무섭다","he":"מפחיד","rom":"museopda","cat":"emotion"},
    {"ko":"재미있다","he":"מעניין/כיפי","rom":"jaemiitda","cat":"emotion"},
    {"ko":"지루하다","he":"משעמם","rom":"jiruhada","cat":"emotion"},
    {"ko":"피곤하다","he":"עייף","rom":"pigonhada","cat":"emotion"},
    {"ko":"아프다","he":"כואב","rom":"apeuda","cat":"emotion"},
    {"ko":"건강하다","he":"בריא","rom":"geonganghada","cat":"emotion"},
    {"ko":"배고프다","he":"רעב","rom":"baegopeuda","cat":"emotion"},
    {"ko":"목마르다","he":"צמא","rom":"mokmareuda","cat":"emotion"},
    {"ko":"졸리다","he":"מנומנם","rom":"jollida","cat":"emotion"},
    
    # Actions & verbs - פעולות ופעלים
    {"ko":"가다","he":"ללכת","rom":"gada","cat":"verb"},
    {"ko":"오다","he":"לבוא","rom":"oda","cat":"verb"},
    {"ko":"보다","he":"לראות","rom":"boda","cat":"verb"},
    {"ko":"듣다","he":"לשמוע","rom":"deutda","cat":"verb"},
    {"ko":"말하다","he":"לדבר","rom":"malhada","cat":"verb"},
    {"ko":"먹다","he":"לאכול","rom":"meokda","cat":"verb"},
    {"ko":"마시다","he":"לשתות","rom":"masida","cat":"verb"},
    {"ko":"자다","he":"לישון","rom":"jada","cat":"verb"},
    {"ko":"일어나다","he":"להתעורר","rom":"ireonada","cat":"verb"},
    {"ko":"앉다","he":"לשבת","rom":"anjda","cat":"verb"},
    {"ko":"서다","he":"לעמוד","rom":"seoda","cat":"verb"},
    {"ko":"걷다","he":"ללכת רגלית","rom":"geotda","cat":"verb"},
    {"ko":"뛰다","he":"לרוץ","rom":"ttwida","cat":"verb"},
    {"ko":"쓰다","he":"לכתוב","rom":"sseuda","cat":"verb"},
    {"ko":"읽다","he":"לקרוא","rom":"ikda","cat":"verb"},
    {"ko":"공부하다","he":"ללמוד","rom":"gongbuhada","cat":"verb"},
    {"ko":"일하다","he":"לעבוד","rom":"ilhada","cat":"verb"},
    {"ko":"놀다","he":"לשחק","rom":"nolda","cat":"verb"},
    {"ko":"웃다","he":"לצחוק","rom":"utda","cat":"verb"},
    {"ko":"울다","he":"לבכות","rom":"ulda","cat":"verb"},
    {"ko":"사다","he":"לקנות","rom":"sada","cat":"verb"},
    {"ko":"팔다","he":"למכור","rom":"palda","cat":"verb"},
    {"ko":"만들다","he":"ליצור","rom":"mandeulda","cat":"verb"},
    {"ko":"요리하다","he":"לבשל","rom":"yorihada","cat":"verb"},
    {"ko":"청소하다","he":"לנקות","rom":"cheongsohada","cat":"verb"},
    {"ko":"씻다","he":"לרחוץ","rom":"ssitda","cat":"verb"},
    {"ko":"입다","he":"ללבוש","rom":"ipda","cat":"verb"},
    {"ko":"벗다","he":"להוריד (בגדים)","rom":"beotda","cat":"verb"},
    
    # Body parts - חלקי גוף
    {"ko":"머리","he":"ראש","rom":"meori","cat":"body"},
    {"ko":"얼굴","he":"פנים","rom":"eolgul","cat":"body"},
    {"ko":"눈","he":"עין","rom":"nun","cat":"body"},
    {"ko":"코","he":"אף","rom":"ko","cat":"body"},
    {"ko":"입","he":"פה","rom":"ip","cat":"body"},
    {"ko":"귀","he":"אוזן","rom":"gwi","cat":"body"},
    {"ko":"손","he":"יד","rom":"son","cat":"body"},
    {"ko":"발","he":"כף רגל","rom":"bal","cat":"body"},
    {"ko":"다리","he":"רגל","rom":"dari","cat":"body"},
    {"ko":"배","he":"בטן","rom":"bae","cat":"body"},
    {"ko":"등","he":"גב","rom":"deung","cat":"body"},
    {"ko":"목","he":"צוואר","rom":"mok","cat":"body"},
    {"ko":"어깨","he":"כתף","rom":"eokkae","cat":"body"},
    {"ko":"팔","he":"זרוע","rom":"pal","cat":"body"},
    {"ko":"손가락","he":"אצבע","rom":"son-garak","cat":"body"},
    {"ko":"발가락","he":"אצבע רגל","rom":"bal-garak","cat":"body"},
    
    # Common phrases - ביטויים נפוצים
    {"ko":"괜찮습니다","he":"זה בסדר","rom":"gwaenchanseumnida","cat":"phrase"},
    {"ko":"죄송합니다","he":"אני מצטער","rom":"joesonghamnida","cat":"phrase"},
    {"ko":"천천히 말해주세요","he":"דבר לאט בבקשה","rom":"cheoncheonhi malhaejuseyo","cat":"phrase"},
    {"ko":"다시 한 번 말해주세요","he":"אמור שוב בבקשה","rom":"dasi han beon malhaejuseyo","cat":"phrase"},
    {"ko":"한국어 할 줄 알아요?","he":"אתה יודע קוריאנית?","rom":"hangugeo hal jul arayo?","cat":"phrase"},
    {"ko":"영어 할 수 있어요?","he":"אתה יכול אנגלית?","rom":"yeongeo hal su isseoyo?","cat":"phrase"},
    {"ko":"이거 뭐예요?","he":"מה זה?","rom":"igeo mwoyeyo?","cat":"phrase"},
    {"ko":"어디 가세요?","he":"לאן אתה הולך?","rom":"eodi gaseyo?","cat":"phrase"},
    {"ko":"언제 와요?","he":"מתי אתה בא?","rom":"eonje wayo?","cat":"phrase"},
    {"ko":"왜요?","he":"למה?","rom":"waeyo?","cat":"phrase"},
    {"ko":"어떻게 가요?","he":"איך הולכים?","rom":"eotteoke gayo?","cat":"phrase"},
    {"ko":"얼마나 걸려요?","he":"כמה זמן זה לוקח?","rom":"eolmana geollyeoyo?","cat":"phrase"},
    {"ko":"도와주실래요?","he":"תוכל לעזור?","rom":"dowajusillaeyo?","cat":"phrase"},
    {"ko":"어서 오세요","he":"ברוכים הבאים","rom":"eoseo oseyo","cat":"phrase"},
    {"ko":"잘 지내세요","he":"תהיה בטוב","rom":"jal jinaeseyo","cat":"phrase"},
    {"ko":"오랜만이에요","he":"הרבה זמן","rom":"oraenmanieyo","cat":"phrase"},
    {"ko":"맛있게 드세요","he":"אכלו בתיאבון","rom":"masitge deuseyo","cat":"phrase"},
    {"ko":"잘 먹겠습니다","he":"אני אוכל טוב (לפני ארוחה)","rom":"jal meokgetseumnida","cat":"phrase"},
    {"ko":"잘 먹었습니다","he":"אכלתי טוב (אחרי ארוחה)","rom":"jal meogeotseumnida","cat":"phrase"},
    {"ko":"화이팅","he":"בהצלחה!","rom":"hwaiting","cat":"phrase"},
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

# Enhanced Lessons
LESSONS = [
    {
        "key": "greetings_intro",
        "title": "ברוכים הבאים: היכרויות וברכות",
        "description": "ביטויים בסיסיים לפגישות ראשונות",
        "items": [
            {"ko": "안녕하세요", "he": "שלום (מנומס)", "rom": "annyeonghaseyo", "tip": "הברכה הכי נפוצה - מתאים לכל מצב"},
            {"ko": "처음 뵙겠습니다", "he": "נעים להכיר", "rom": "cheoeum boepgetseumnida", "tip": "כשפוגשים מישהו בפעם הראשונה"},
            {"ko": "감사합니다", "he": "תודה רבה", "rom": "gamsahamnida", "tip": "תודה פורמלית ומנומסת"},
            {"ko": "죄송합니다", "he": "סליחה / מצטער", "rom": "joesonghamnida", "tip": "התנצלות פורמלית"},
            {"ko": "안녕히 가세요", "he": "להתראות (למי שהולך)", "rom": "annyeonghi gaseyo", "tip": "אומרים למי שעוזב"},
            {"ko": "안녕히 계세요", "he": "להתראות (למי שנשאר)", "rom": "annyeonghi gyeseyo", "tip": "אומרים כשאתם עוזבים"},
        ]
    },
    {
        "key": "daily_conversation",
        "title": "שיחת יומיום: איך אתה?",
        "description": "ביטויים לשיחות יומיומיות",
        "items": [
            {"ko": "어떻게 지내세요?", "he": "איך אתה?", "rom": "eotteoke jinaeseyo?", "tip": "שאלה נימוסית על מצב הרוח"},
            {"ko": "잘 지내요", "he": "אני בסדר", "rom": "jal jinaeyo", "tip": "תשובה חיובית"},
            {"ko": "괜찮아요", "he": "זה בסדר", "rom": "gwaenchanayo", "tip": "הכל בסדר, לא רע"},
            {"ko": "피곤해요", "he": "אני עייף", "rom": "pigonhaeyo", "tip": "כשאתם עייפים"},
            {"ko": "바빠요", "he": "אני עסוק", "rom": "bappayo", "tip": "כשיש הרבה עבודה"},
            {"ko": "시간 있어요?", "he": "יש לך זמן?", "rom": "sigan isseoyo?", "tip": "כשרוצים לבקש משהו"},
        ]
    },
    {
        "key": "food_ordering",
        "title": "הזמנת אוכל: במסעדה",
        "description": "ביטויים חיוניים לאכילה בחוץ",
        "items": [
            {"ko": "메뉴 주세요", "he": "תפריט בבקשה", "rom": "menyu juseyo", "tip": "הביטוי הראשון במסעדה"},
            {"ko": "이거 주세요", "he": "את זה בבקשה", "rom": "igeo juseyo", "tip": "כשמצביעים על פריט בתפריט"},
            {"ko": "맛있어요", "he": "זה טעים", "rom": "masisseoyo", "tip": "כשהאוכל טוב"},
            {"ko": "잘 먹겠습니다", "he": "אני אוכל טוב", "rom": "jal meokgetseumnida", "tip": "אומרים לפני הארוחה"},
            {"ko": "잘 먹었습니다", "he": "אכלתי טוב", "rom": "jal meogeotseumnida", "tip": "אומרים אחרי הארוחה"},
            {"ko": "계산서 주세요", "he": "החשבון בבקשה", "rom": "gyesanseo juseyo", "tip": "כשרוצים לשלם"},
        ]
    },
    {
        "key": "shopping_basics",
        "title": "קניות: במרכז המסחר",
        "description": "מילים וביטויים לקניות יומיומיות",
        "items": [
            {"ko": "얼마예요?", "he": "כמה זה עולה?", "rom": "eolmayeyo?", "tip": "השאלה החשובה ביותר בקניות"},
            {"ko": "비싸요", "he": "זה יקר", "rom": "bissayo", "tip": "כשהמחיר גבוה"},
            {"ko": "싸요", "he": "זה זול", "rom": "ssayo", "tip": "כשזה מחיר טוב"},
            {"ko": "할인해요?", "he": "יש הנחה?", "rom": "harinhaeyo?", "tip": "לנסות להוזיל את המחיר"},
            {"ko": "신용카드 돼요?", "he": "אפשר כרטיס אשראי?", "rom": "sinyongkadeu dwaeyo?", "tip": "לשאול על אפשרות תשלום"},
            {"ko": "포장해 주세요", "he": "אריזו לי בבקשה", "rom": "pojanghae juseyo", "tip": "לבקש לארוז"},
        ]
    },
]

# -----------------
# Routes
# -----------------
@api_router.get("/")
async def root():
    return {"message": "KoreFun API ready"}

@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(input: StatusCheckCreate):
    status_obj = StatusCheck(**input.model_dump())
    if db is not None:
        await db.status_checks.insert_one(status_obj.model_dump())
    return status_obj

@api_router.get("/status", response_model=List[StatusCheck])
async def get_status_checks():
    if db is not None:
        status_checks = await db.status_checks.find().to_list(100)
        return [StatusCheck(**{k: v for k, v in sc.items() if k != "_id"}) for sc in status_checks]
    else:
        # Return empty list when MongoDB is not available
        return []

# In-memory storage for offline mode
progress_storage = {}
lesson_completions_storage = []

@api_router.post("/progress/award", response_model=Progress)
async def award_progress(payload: ProgressCreate):
    if db is not None:
        # Use MongoDB if available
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
    else:
        # Use in-memory storage for offline mode
        if payload.user_id in progress_storage:
            progress = progress_storage[payload.user_id]
        else:
            progress = Progress(user_id=payload.user_id)

        progress.total_xp += max(0, payload.xp_delta)
        progress.total_stars += max(0, payload.stars)
        if payload.badge and payload.badge not in progress.badges:
            progress.badges.append(payload.badge)
        progress.last_active = datetime.utcnow()

        progress_storage[payload.user_id] = progress

        if payload.lesson_key:
            lc = LessonCompletion(user_id=payload.user_id, lesson_key=payload.lesson_key, stars=max(0, payload.stars), xp_earned=max(0, payload.xp_delta))
            lesson_completions_storage.append(lc.model_dump())

        return progress

@api_router.get("/progress/{user_id}", response_model=Progress)
async def get_progress(user_id: str):
    if db is not None:
        # Use MongoDB if available
        existing = await db.progress.find_one({"user_id": user_id})
        if not existing:
            progress = Progress(user_id=user_id)
            await db.progress.insert_one(progress.model_dump())
            return progress
        existing.pop("_id", None)
        return Progress(**existing)
    else:
        # Use in-memory storage for offline mode
        if user_id not in progress_storage:
            progress_storage[user_id] = Progress(user_id=user_id)
        return progress_storage[user_id]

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

@api_router.get("/content/lessons")
async def get_lessons():
    """Get all available lessons"""
    return {"count": len(LESSONS), "items": LESSONS}

@api_router.get("/content/lessons/{lesson_key}")
async def get_lesson(lesson_key: str):
    """Get a specific lesson by key"""
    lesson = next((l for l in LESSONS if l["key"] == lesson_key), None)
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    return lesson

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
    if client is not None:
        client.close()

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("server:app", host="0.0.0.0", port=8000, reload=True)