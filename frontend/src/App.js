import { useEffect, useState, useRef } from "react";
import "./App.css";
import { BrowserRouter, Routes, Route, Link, useLocation } from "react-router-dom";
import axios from "axios";
import { Button } from "./components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "./components/ui/card";
import { Badge } from "./components/ui/badge";
import { Progress } from "./components/ui/progress";
import { Volume2, Mic, Sparkles, Trophy, Star, Play, Type } from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const useUserId = () => {
  const [userId, setUserId] = useState("");
  useEffect(() => {
    let existing = localStorage.getItem("kf_user_id");
    if (!existing) {
      existing = crypto.randomUUID();
      localStorage.setItem("kf_user_id", existing);
    }
    setUserId(existing);
  }, []);
  return userId;
};

const speak = (text) => {
  console.log('Trying to speak:', text);
  try {
    // בדיקה אם Speech Synthesis זמין
    if (!window.speechSynthesis) {
      console.error('Speech synthesis not supported');
      alert('הקראה קולית לא נתמכת בדפדפן זה');
      return;
    }

    // עצירת הקראה קודמת
    window.speechSynthesis.cancel();
    
    // המתנה קצרה אחרי ביטול כדי להימנע מ-interrupted
    setTimeout(() => {
      const u = new SpeechSynthesisUtterance(text);
      
      // טעינת הקולות (לפעמים צריך זמן)
      const loadVoices = () => {
        const voices = window.speechSynthesis.getVoices();
        console.log('Available voices:', voices.length);
        
        const koVoice = voices.find(v => v.lang && v.lang.toLowerCase().startsWith("ko"));
        console.log('Korean voice found:', koVoice ? koVoice.name : 'None');
        
        if (koVoice) {
          u.voice = koVoice;
        }
        
        u.lang = "ko-KR";
        u.rate = 0.9; // קצת יותר לאט
        u.pitch = 1.0;
        u.volume = 1.0;
        
        // event listeners לבדיקה
        u.onstart = () => console.log('Speech started successfully');
        u.onend = () => console.log('Speech ended successfully');
        u.onerror = (e) => {
          console.error('Speech error:', e.error, e);
          if (e.error === 'interrupted') {
            console.log('Speech was interrupted, trying again...');
            // נסיון נוסף אחרי המתנה קצרה
            setTimeout(() => {
              window.speechSynthesis.speak(u);
            }, 100);
          }
        };
        
        // בדיקה אם Speech Synthesis לא עסוק
        if (!window.speechSynthesis.speaking && !window.speechSynthesis.pending) {
          window.speechSynthesis.speak(u);
          console.log('Speech synthesis initiated successfully');
        } else {
          console.log('Speech synthesis is busy, waiting...');
          setTimeout(() => window.speechSynthesis.speak(u), 200);
        }
      };

      // אם הקולות עדיין לא נטענו, חכה לטעינה
      if (window.speechSynthesis.getVoices().length === 0) {
        window.speechSynthesis.onvoiceschanged = loadVoices;
      } else {
        loadVoices();
      }
    }, 100); // המתנה של 100ms
    
  } catch (e) {
    console.error("Speech synthesis error:", e);
    alert('שגיאה בהקראה קולית: ' + e.message);
  }
};

/******************** Enhanced Lessons ********************/
const koreanLessons = [
  {
    key: "greetings_intro",
    title: "ברוכים הבאים: היכרויות וברכות",
    description: "ביטויים בסיסיים לפגישות ראשונות",
    items: [
      { ko: "안녕하세요", he: "שלום (מנומס)", rom: "annyeonghaseyo", tip: "הברכה הכי נפוצה - מתאים לכל מצב" },
      { ko: "처음 뵙겠습니다", he: "נעים להכיר", rom: "cheoeum boepgetseumnida", tip: "כשפוגשים מישהו בפעם הראשונה" },
      { ko: "감사합니다", he: "תודה רבה", rom: "gamsahamnida", tip: "תודה פורמלית ומנומסת" },
      { ko: "죄송합니다", he: "סליחה / מצטער", rom: "joesonghamnida", tip: "התנצלות פורמלית" },
      { ko: "안녕히 가세요", he: "להתראות (למי שהולך)", rom: "annyeonghi gaseyo", tip: "אומרים למי שעוזב" },
      { ko: "안녕히 계세요", he: "להתראות (למי שנשאר)", rom: "annyeonghi gyeseyo", tip: "אומרים כשאתם עוזבים" },
    ],
  },
  {
    key: "daily_conversation",
    title: "שיחת יומיום: איך אתה?",
    description: "ביטויים לשיחות יומיומיות",
    items: [
      { ko: "어떻게 지내세요?", he: "איך אתה?", rom: "eotteoke jinaeseyo?", tip: "שאלה נימוסית על מצב הרוח" },
      { ko: "잘 지내요", he: "אני בסדר", rom: "jal jinaeyo", tip: "תשובה חיובית" },
      { ko: "괜찮아요", he: "זה בסדר", rom: "gwaenchanayo", tip: "הכל בסדר, לא רע" },
      { ko: "피곤해요", he: "אני עייף", rom: "pigonhaeyo", tip: "כשאתם עייפים" },
      { ko: "바빠요", he: "אני עסוק", rom: "bappayo", tip: "כשיש הרבה עבודה" },
      { ko: "시간 있어요?", he: "יש לך זמן?", rom: "sigan isseoyo?", tip: "כשרוצים לבקש משהו" },
    ],
  },
  {
    key: "food_ordering",
    title: "הזמנת אוכל: במסעדה",
    description: "ביטויים חיוניים לאכילה בחוץ",
    items: [
      { ko: "메뉴 주세요", he: "תפריט בבקשה", rom: "menyu juseyo", tip: "הביטוי הראשון במסעדה" },
      { ko: "이거 주세요", he: "את זה בבקשה", rom: "igeo juseyo", tip: "כשמצביעים על פריט בתפריט" },
      { ko: "맛있어요", he: "זה טעים", rom: "masisseoyo", tip: "כשהאוכל טוב" },
      { ko: "잘 먹겠습니다", he: "אני אוכל טוב", rom: "jal meokgetseumnida", tip: "אומרים לפני הארוחה" },
      { ko: "잘 먹었습니다", he: "אכלתי טוב", rom: "jal meogeotseumnida", tip: "אומרים אחרי הארוחה" },
      { ko: "계산서 주세요", he: "החשבון בבקשה", rom: "gyesanseo juseyo", tip: "כשרוצים לשלם" },
    ],
  },
  {
    key: "shopping_basics",
    title: "קניות: במרכז המסחר",
    description: "מילים וביטויים לקניות יומיומיות",
    items: [
      { ko: "얼마예요?", he: "כמה זה עולה?", rom: "eolmayeyo?", tip: "השאלה החשובה ביותר בקניות" },
      { ko: "비싸요", he: "זה יקר", rom: "bissayo", tip: "כשהמחיר גבוה" },
      { ko: "싸요", he: "זה זול", rom: "ssayo", tip: "כשזה מחיר טוב" },
      { ko: "할인해요?", he: "יש הנחה?", rom: "harinhaeyo?", tip: "לנסות להוזיל את המחיר" },
      { ko: "신용카드 돼요?", he: "אפשר כרטיס אשראי?", rom: "sinyongkadeu dwaeyo?", tip: "לשאול על אפשרות תשלום" },
      { ko: "포장해 주세요", he: "אריזו לי בבקשה", rom: "pojanghae juseyo", tip: "לבקש לארוז" },
    ],
  },
  {
    key: "directions_travel",
    title: "כיוונים וטיולים: איפה זה?",
    description: "ניווט בעיר ושאילת כיוונים",
    items: [
      { ko: "어디예요?", he: "איפה זה?", rom: "eodiyeyo?", tip: "שאלה בסיסית למיקום" },
      { ko: "지하철역이 어디예요?", he: "איפה תחנת המטרו?", rom: "jihacheol-yeogi eodiyeyo?", tip: "למצוא תחבורה ציבורית" },
      { ko: "멀어요?", he: "זה רחוק?", rom: "meoreoyo?", tip: "לשאול על מרחק" },
      { ko: "가까워요", he: "זה קרוב", rom: "gakkawoyo", tip: "כשהמקום בקרבת מקום" },
      { ko: "직진하세요", he: "ישר קדימה", rom: "jikjinhaseyo", tip: "הוראה לכיוון" },
      { ko: "왼쪽으로 가세요", he: "לכו שמאלה", rom: "oenjjoge gaseyo", tip: "פנייה שמאלה" },
      { ko: "오른쪽으로 가세요", he: "לכו ימינה", rom: "oreunjjoge gaseyo", tip: "פנייה ימינה" },
    ],
  },
  {
    key: "time_schedule",
    title: "זמן ומועדים: מתי נפגש?",
    description: "דיבור על זמן, שעות ותכניות",
    items: [
      { ko: "지금 몇 시예요?", he: "כמה השעה עכשיו?", rom: "jigeum myeot siyeyo?", tip: "לשאול את השעה" },
      { ko: "언제 와요?", he: "מתי אתה בא?", rom: "eonje wayo?", tip: "לשאול על זמן הגעה" },
      { ko: "내일 뭐 해요?", he: "מה אתה עושה מחר?", rom: "naeil mwo haeyo?", tip: "לשאול על תוכניות" },
      { ko: "시간 있어요?", he: "יש לך זמן?", rom: "sigan isseoyo?", tip: "לבדוק זמינות" },
      { ko: "늦었어요", he: "איחרתי", rom: "neujeotsseoyo", tip: "כשמגיעים מאוחר" },
      { ko: "빨리 와요", he: "בואו מהר", rom: "ppalli wayo", tip: "לבקש להזדרז" },
    ],
  },
  {
    key: "weather_feelings",
    title: "מזג אויר ורגשות: איך מרגישים?",
    description: "דיבור על מזג האויר והרגשות",
    items: [
      { ko: "날씨가 좋아요", he: "מזג האויר יפה", rom: "nalssiga joayo", tip: "ביום שמשי ונעים" },
      { ko: "추워요", he: "קר", rom: "chuwoyo", tip: "כשהטמפרטורה נמוכה" },
      { ko: "더워요", he: "חם", rom: "deowoyo", tip: "כשהטמפרטורה גבוהה" },
      { ko: "비가 와요", he: "יורד גשם", rom: "biga wayo", tip: "לתאר מזג אויר גשום" },
      { ko: "행복해요", he: "אני מאושר", rom: "haengbokhaeyo", tip: "כשמרגישים טוב" },
      { ko: "슬퍼요", he: "אני עצוב", rom: "seulpeoyo", tip: "כשמרגישים רע" },
    ],
  },
  {
    key: "family_relationships",
    title: "משפחה וקרובים: מי זה?",
    description: "דיבור על בני משפחה וקרובים",
    items: [
      { ko: "가족이 몇 명이에요?", he: "כמה אנשים במשפחה?", rom: "gajogi myeot myeongieyo?", tip: "שאלה על גודל המשפחה" },
      { ko: "엄마예요", he: "זאת אמא שלי", rom: "eommayeyo", tip: "להציג את האמא" },
      { ko: "아빠예요", he: "זה אבא שלי", rom: "appayeyo", tip: "להציג את האבא" },
      { ko: "형이 있어요", he: "יש לי אח גדול", rom: "hyeongi isseoyo", tip: "גבר מדבר על אח גדול" },
      { ko: "언니가 있어요", he: "יש לי אחות גדולה", rom: "eonniga isseoyo", tip: "אישה מדברת על אחות גדולה" },
      { ko: "동생이 있어요", he: "יש לי אח/אחות צעיר/ה", rom: "dongsaengi isseoyo", tip: "על אח או אחות צעירים" },
    ],
  }
];

// Default to first lesson for backward compatibility
const koreanLesson = koreanLessons[0];

const useSpeechRecognition = () => {
  const [supported, setSupported] = useState(false);
  const recRef = useRef(null);
  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SR) {
      const rec = new SR();
      rec.lang = "ko-KR";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      recRef.current = rec;
      setSupported(true);
    }
  }, []);
  return { supported, recRef };
};

const MiniLesson = () => {
  const userId = useUserId();
  const { supported, recRef } = useSpeechRecognition();
  const [selectedLessonIndex, setSelectedLessonIndex] = useState(0);
  const [step, setStep] = useState(0);
  const [choices, setChoices] = useState([]);
  const [selected, setSelected] = useState(null);
  const [correct, setCorrect] = useState(null);
  const [xp, setXp] = useState(0);
  const [progress, setProgress] = useState({ total_xp: 0, total_stars: 0, badges: [] });
  const [showLessonSelect, setShowLessonSelect] = useState(false);
  
  const currentLesson = koreanLessons[selectedLessonIndex];
  const current = currentLesson.items[step];

  useEffect(() => {
    const load = async () => {
      if (!userId) return;
      try { const res = await axios.get(`${API}/progress/${userId}`); setProgress(res.data); } catch {}
    };
    load();
  }, [userId]);

  useEffect(() => {
    const others = currentLesson.items.filter((_, idx) => idx !== step).map(i => i.he);
    const shuffled = others.sort(() => 0.5 - Math.random()).slice(0, 2);
    const opts = [...shuffled, current.he].sort(() => 0.5 - Math.random());
    setChoices(opts); setSelected(null); setCorrect(null);
  }, [step, selectedLessonIndex]);

  const onCheck = async (opt) => {
    setSelected(opt);
    const isCorrect = opt === current.he;
    setCorrect(isCorrect);
    const delta = isCorrect ? 10 : 0;
    setXp((prev) => prev + delta);
    if (isCorrect) {
      await axios.post(`${API}/progress/award`, { user_id: userId, xp_delta: delta, stars: 1, lesson_key: currentLesson.key });
      const p = await axios.get(`${API}/progress/${userId}`);
      setProgress(p.data);
    }
  };

  const onSpeak = () => speak(current.ko);

  const onSayIt = async () => {
    if (!supported || !recRef.current) return;
    const rec = recRef.current;
    return new Promise((resolve) => {
      rec.onresult = async (ev) => {
        const said = ev.results[0][0].transcript;
        const ok = said && said.replace(/\s/g, "") === current.ko.replace(/\s/g, "");
        setCorrect(ok);
        if (ok) {
          await axios.post(`${API}/progress/award`, { user_id: userId, xp_delta: 50, stars: 2, lesson_key: currentLesson.key, badge: "Perfect Speaker" });
          const p = await axios.get(`${API}/progress/${userId}`);
          setProgress(p.data);
        }
        resolve(ok);
      };
      rec.onerror = () => resolve(false);
      rec.onend = () => {};
      rec.start();
    });
  };

  const nextStep = () => { if (step < currentLesson.items.length - 1) setStep(step + 1); };
  const prevStep = () => { if (step > 0) setStep(step - 1); };

  const changeLesson = (index) => {
    setSelectedLessonIndex(index);
    setStep(0);
    setShowLessonSelect(false);
    setSelected(null);
    setCorrect(null);
  };

  if (showLessonSelect) {
    return (
      <div className="kf-bg kf-rtl">
        <div className="kf-container">
          <Header />
          <div className="mt-8">
            <h2 className="kf-title text-2xl mb-6">בחרו שיעור ללימוד:</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {koreanLessons.map((lesson, index) => (
                <Card key={lesson.key} className="kf-card kf-glass cursor-pointer hover:scale-105 transition-transform" onClick={() => changeLesson(index)}>
                  <CardHeader>
                    <CardTitle className="kf-card-title text-lg">{lesson.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-white/80 text-sm">{lesson.description}</p>
                    <p className="text-white/60 text-xs mt-2">{lesson.items.length} ביטויים</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="kf-bg kf-rtl">
      <div className="kf-container">
        <Header />
        <header className="flex items-center justify-between kf-fade-in mt-6">
          <div>
            <h1 className="kf-title text-3xl md:text-5xl">KoreFun – ללמוד קוריאנית בדרך כיפית</h1>
            <p className="kf-sub mt-2">{currentLesson.title} • שלב {step + 1}/{currentLesson.items.length}</p>
            <Button variant="secondary" className="mt-2" onClick={() => setShowLessonSelect(true)}>
              שנה שיעור
            </Button>
          </div>
          <div className="text-right">
            <div className="text-white/90 text-sm">XP כולל: <strong>{progress.total_xp}</strong></div>
            <div className="text-white/70 text-xs">כוכבים: {progress.total_stars} {Array.from({length: Math.min(5, progress.total_stars % 5)}).map((_,i)=> <Star key={i} className="inline-block" size={14} color="#ffd166" />)}</div>
          </div>
        </header>

        <div className="grid md:grid-cols-2 gap-6 mt-8">
          <Card className="kf-card kf-glass kf-fade-in">
            <CardHeader>
              <CardTitle className="kf-card-title">האזן ובחר</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <button className="kf-play" onClick={onSpeak}><Volume2 size={18} /> נגן קוריאנית</button>
                <span className="text-white/80">{current.ko} &nbsp;({current.rom})</span>
              </div>
              <div className="grid gap-3">
                {choices.map((opt) => (
                  <Button
                    key={opt}
                    onClick={() => onCheck(opt)}
                    variant="secondary"
                    className={`justify-start kf-choice ${selected===opt ? (correct ? 'bg-emerald-500 text-black' : 'bg-red-400 text-black') : ''}`}
                  >
                    {opt}
                  </Button>
                ))}
              </div>
              <div className="pt-2 text-white/80 text-sm">טיפ תרבותי: {current.tip}</div>
            </CardContent>
          </Card>

          <Card className="kf-card kf-glass kf-fade-in">
            <CardHeader>
              <CardTitle className="kf-card-title">תגידו את זה</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3 text-white/85">
                <Badge variant="secondary">יעד: חזרו בדיוק על הביטוי</Badge>
              </div>
              <Button onClick={onSayIt} className="kf-cta">
                <Mic size={18} /> התחל הקלטה
              </Button>
              {correct !== null && (
                <div className={`text-sm ${correct ? 'text-emerald-300' : 'text-red-300'}`}>
                  {correct ? 'ביצוע מושלם! קיבלתם +50 XP ו-2 כוכבים' : 'כמעט! נסו שוב, הקשיבו להטעמה'}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="mt-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="secondary" onClick={prevStep} disabled={step===0}>הקודם</Button>
            <Button className="kf-cta" onClick={nextStep} disabled={step===currentLesson.items.length-1}>הבא</Button>
          </div>
          <div className="flex items-center gap-2 text-white/80">
            <Sparkles size={18} color="#b7f3e0" /> XP בסשן: {xp}
          </div>
        </div>

        <Achievements progress={progress} />
      </div>
    </div>
  );
};

/******************** Card Deck Game (now fetches from backend) ********************/
const CardDeckGame = () => {
  const userId = useUserId();
  const difficultyRef = useRef(null);
  const startButtonRef = useRef(null);
  const [items, setItems] = useState([]);
  const [idx, setIdx] = useState(0);
  const [choices, setChoices] = useState([]);
  const [selected, setSelected] = useState(null);
  const [correct, setCorrect] = useState(null);
  const [score, setScore] = useState(0);
  const [progress, setProgress] = useState({ total_xp: 0, total_stars: 0, badges: [] });
  const [gameMode, setGameMode] = useState('setup'); // 'setup', 'playing', 'completed'
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedDifficulty, setSelectedDifficulty] = useState('easy');
  const [showDifficulty, setShowDifficulty] = useState(false);
  const [showStartButton, setShowStartButton] = useState(false);
  
  // Available categories
  const categories = [
    { id: 'all', name: 'כל הקטגוריות', icon: '🌟' },
    { id: 'food', name: 'מאכלים ומשקאות', icon: '🍜' },
    { id: 'place', name: 'מקומות ותחבורה', icon: '🏫' },
    { id: 'people', name: 'אנשים ומשפחה', icon: '👨‍👩‍👧‍👦' },
    { id: 'social', name: 'ביטויים חברתיים', icon: '💬' },
    { id: 'shopping', name: 'קניות וכסף', icon: '💰' },
    { id: 'daily', name: 'חפצים יומיומיים', icon: '📱' },
    { id: 'time', name: 'זמן ותאריכים', icon: '⏰' },
    { id: 'weather', name: 'מזג אויר ועונות', icon: '☀️' },
    { id: 'color', name: 'צבעים', icon: '🎨' },
    { id: 'number', name: 'מספרים', icon: '🔢' },
    { id: 'emotion', name: 'רגשות', icon: '😊' },
    { id: 'verb', name: 'פעולות ופעלים', icon: '🏃' },
    { id: 'body', name: 'חלקי גוף', icon: '👤' },
    { id: 'phrase', name: 'ביטויים נפוצים', icon: '💭' }
  ];

  // Difficulty levels
  const difficulties = [
    { id: 'easy', name: 'קל (10 קלפים)', count: 10, description: 'מילים בסיסיות' },
    { id: 'medium', name: 'בינוני (20 קלפים)', count: 20, description: 'מילים נפוצות' },
    { id: 'hard', name: 'קשה (40 קלפים)', count: 40, description: 'מילים מתקדמות' },
    { id: 'expert', name: 'מומחה (כל המילים)', count: 200, description: 'כל המילים בקטגוריה' }
  ];

  const current = items[idx] || {ko:'', he:'', rom:''};

  useEffect(() => {
    const load = async () => {
      if (gameMode !== 'playing') return;
      console.log('Loading cards for game mode:', gameMode, 'category:', selectedCategory, 'difficulty:', selectedDifficulty);
      try {
        const difficulty = difficulties.find(d => d.id === selectedDifficulty);
        const category = selectedCategory === 'all' ? undefined : selectedCategory;
        const url = `${API}/content/cards?limit=${difficulty.count}${category ? `&category=${category}` : ''}`;
        console.log('API URL:', url);
        console.log('BACKEND_URL:', BACKEND_URL, 'API:', API);
        const res = await axios.get(url);
        console.log('API Response:', res.data);
        setItems(res.data.items || []);
        setIdx(0);
        setScore(0);
        console.log(`נטענו ${res.data.count} קלפים מקטגוריה: ${categories.find(c => c.id === selectedCategory)?.name || 'כל הקטגוריות'}`);
        
        // הודעה למשתמש אם יש פחות קלפים מהמבוקש
        if (res.data.count < difficulty.count) {
          console.log(`שימו לב: בקטגוריה זו יש רק ${res.data.count} מילים במקום ${difficulty.count} שביקשתם`);
        }
      } catch (e) {
        console.error("שגיאה בטעינת קלפים:", e);
        console.error("Error details:", e.response?.data, e.response?.status);
      }
    };
    load();
  }, [gameMode, selectedCategory, selectedDifficulty]);

  useEffect(() => {
    const loadP = async () => {
      if (!userId) return;
      try { const res = await axios.get(`${API}/progress/${userId}`); setProgress(res.data); } catch {}
    };
    loadP();
  }, [userId]);

  useEffect(() => {
    if (!items.length) return;
    const others = items.filter((_, i) => i !== idx).map(w => w.he);
    const opts = [current.he, ...others.sort(() => 0.5 - Math.random()).slice(0, 2)];
    setChoices(opts.sort(() => 0.5 - Math.random()));
    setSelected(null); setCorrect(null);
  }, [idx, items]);

  const onPlay = () => {
    console.log('Play button clicked, current word:', current.ko);
    speak(current.ko);
  };

  // פונקציה חלופית להקראה
  const playSimple = () => {
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(current.ko);
      utterance.lang = 'ko-KR';
      utterance.rate = 0.8;
      window.speechSynthesis.speak(utterance);
      console.log('Simple speech initiated');
    } catch (e) {
      console.error('Simple speech failed:', e);
    }
  };

  const answer = async (opt) => {
    setSelected(opt);
    const ok = opt === current.he;
    setCorrect(ok);
    if (ok) {
      setScore(s => s + 1);
      try {
        await axios.post(`${API}/progress/award`, { user_id: userId, xp_delta: 10, stars: 1, lesson_key: "cards_basic" });
        const p = await axios.get(`${API}/progress/${userId}`);
        setProgress(p.data);
      } catch {}
    }
  };

  const next = () => { 
    if (idx < items.length - 1) {
      setIdx(i => i + 1);
    } else {
      // Game completed!
      setGameMode('completed');
    }
  };
  const prev = () => { if (idx > 0) setIdx(i => i - 1); };

  const startNewGame = () => {
    setGameMode('playing');
  };

  const backToSetup = () => {
    setGameMode('setup');
    setItems([]);
    setIdx(0);
    setScore(0);
    setShowDifficulty(false);
    setShowStartButton(false);
  };

  const percent = items.length ? Math.round(((idx + 1) / items.length) * 100) : 0;

  return (
    <div className="kf-bg kf-rtl">
      <div className="kf-container">
        <Header />
        
        {/* Game Setup Screen */}
        {gameMode === 'setup' && (
          <div className="mt-6">
            <header className="text-center mb-8">
              <h1 className="kf-title text-3xl md:text-5xl">משחק קלפים קוריאני</h1>
              <p className="kf-sub mt-2">בחרו קטגוריה ורמת קושי להתחיל 🎯</p>
            </header>

            <div className="grid gap-6 max-w-4xl mx-auto">
              {/* Category Selection */}
              <div className="kf-glass kf-card p-6">
                <h2 className="text-xl font-bold text-white mb-4">📚 בחירת קטגוריה</h2>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => {
                        console.log('Category clicked:', cat.id, cat.name);
                        setSelectedCategory(cat.id);
                        setShowDifficulty(true);
                        // גלילה לרמת הקושי אחרי delay קטן
                        setTimeout(() => {
                          difficultyRef.current?.scrollIntoView({ 
                            behavior: 'smooth', 
                            block: 'center' 
                          });
                        }, 300);
                      }}
                      className={`p-3 rounded-lg text-sm transition-all duration-300 transform hover:scale-105 ${
                        selectedCategory === cat.id 
                          ? 'bg-purple-600 text-white ring-2 ring-purple-300 shadow-lg shadow-purple-500/25'
                          : 'bg-white/10 text-white/90 hover:bg-white/20 hover:shadow-lg'
                      }`}
                    >
                      <div className="text-lg mb-1">{cat.icon}</div>
                      <div className="font-medium">{cat.name}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Difficulty Selection */}
              {showDifficulty && (
                <div 
                  ref={difficultyRef}
                  className="kf-glass kf-card p-6 animate-[fadeInUp_0.5s_ease-out] transform transition-all duration-300"
                >
                  <h2 className="text-xl font-bold text-white mb-4">🎯 רמת קושי</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {difficulties.map((diff) => (
                      <button
                        key={diff.id}
                        onClick={() => {
                          console.log('Difficulty clicked:', diff.id, diff.name);
                          setSelectedDifficulty(diff.id);
                          setShowStartButton(true);
                          // גלילה לכפתור ההתחלה אחרי delay קטן
                          setTimeout(() => {
                            startButtonRef.current?.scrollIntoView({ 
                              behavior: 'smooth', 
                              block: 'center' 
                            });
                          }, 300);
                        }}
                        className={`p-4 rounded-lg text-right transition-all duration-300 transform hover:scale-105 ${
                          selectedDifficulty === diff.id
                            ? 'bg-emerald-600 text-white ring-2 ring-emerald-300 shadow-lg shadow-emerald-500/25'
                            : 'bg-white/10 text-white/90 hover:bg-white/20 hover:shadow-lg'
                        }`}
                      >
                        <div className="font-bold text-lg">{diff.name}</div>
                        <div className="text-sm opacity-80">{diff.description}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Start Button */}
              {showStartButton && (
                <div 
                  ref={startButtonRef}
                  className="text-center animate-[fadeInUp_0.5s_ease-out] transform transition-all duration-300"
                >
                  <Button 
                    onClick={() => {
                      console.log('Start game clicked! Category:', selectedCategory, 'Difficulty:', selectedDifficulty);
                      startNewGame();
                    }} 
                    className="kf-cta px-8 py-3 text-lg animate-pulse hover:animate-none transition-all duration-300 transform hover:scale-105"
                  >
                    🚀 התחל משחק
                  </Button>
                  <div className="mt-2 text-white/70 text-sm animate-[fadeIn_1s_ease-out_0.5s_both]">
                    משחק עם {difficulties.find(d => d.id === selectedDifficulty)?.count} קלפים
                    מקטגוריה: {categories.find(c => c.id === selectedCategory)?.name}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Playing Screen */}
        {gameMode === 'playing' && (
          <div className="mt-6">
            <header className="flex items-center justify-between">
              <div>
                <h1 className="kf-title text-2xl md:text-4xl">
                  {categories.find(c => c.id === selectedCategory)?.icon} {categories.find(c => c.id === selectedCategory)?.name}
                </h1>
                <p className="kf-sub mt-1">
                  {difficulties.find(d => d.id === selectedDifficulty)?.name} - שמעו ובחרו תשובה נכונה
                </p>
              </div>
              <div className="text-right">
                <div className="text-white/90 text-sm">XP כולל: <strong>{progress.total_xp}</strong></div>
                <div className="text-white/70 text-xs">ציון: {score}/{items.length || 0}</div>
                <Button onClick={backToSetup} variant="secondary" className="mt-2 text-xs px-2 py-1">
                  שנה הגדרות
                </Button>
              </div>
            </header>

            <div className="kf-glass kf-card p-6 mt-6 kf-fade-in">
              <div className="flex items-center justify-between">
                <div className="text-white/85">
                  <div className="text-sm">כרטיס {items.length ? idx+1 : 0} מתוך {items.length}</div>
                  <div className="text-4xl md:text-5xl mt-2" style={{fontFamily: 'Noto Sans KR, Heebo, sans-serif'}}>{current.ko}</div>
                  <div className="text-white/70 mt-1">({current.rom})</div>
                </div>
                <div className="flex gap-2">
                  <button className="kf-play" onClick={onPlay}><Play size={18} /> נגן</button>
                  <button className="kf-play bg-blue-500/20" onClick={playSimple}><Volume2 size={18} /> חלופי</button>
                </div>
              </div>

              <div className="mt-6 grid md:grid-cols-3 gap-3">
                {choices.map((opt) => (
                  <Button key={opt} onClick={() => answer(opt)} variant="secondary" className={`justify-center ${selected===opt ? (correct ? 'bg-emerald-500 text-black' : 'bg-red-400 text-black') : ''}`}>
                    {opt}
                  </Button>
                ))}
              </div>

              <div className="mt-4">
                <Progress value={percent} />
              </div>

              {correct !== null && (
                <div className={`mt-3 text-sm ${correct ? 'text-emerald-300' : 'text-red-300'}`}>
                  {correct ? 'נכון! +10 XP' : 'לא מדויק — נסו שוב'}
                </div>
              )}

              <div className="flex items-center justify-between mt-6">
                <div className="flex gap-2">
                  <Button variant="secondary" onClick={prev} disabled={idx===0}>הקודם</Button>
                  <Button className="kf-cta" onClick={next}>
                    {idx === items.length - 1 ? 'סיים משחק' : 'הבא'}
                  </Button>
                </div>
                <div className="text-white/70 text-sm">התקדמות: {percent}%</div>
              </div>
            </div>

            <div className="mt-8">
              <Achievements progress={progress} />
            </div>
          </div>
        )}

        {/* Game Completed Screen */}
        {gameMode === 'completed' && (
          <div className="mt-6">
            <div className="kf-glass kf-card p-8 text-center max-w-2xl mx-auto">
              <div className="text-6xl mb-4">🎉</div>
              <h1 className="kf-title text-3xl md:text-4xl mb-4">כל הכבוד!</h1>
              <p className="text-white/90 text-lg mb-4">
                סיימת את המשחק עם ציון של <strong>{score}</strong> מתוך <strong>{items.length}</strong>
              </p>
              <p className="text-white/70 mb-6">
                אחוז הצלחה: <strong>{Math.round((score / items.length) * 100)}%</strong>
              </p>
              
              <div className="flex flex-col md:flex-row gap-4 justify-center">
                <Button onClick={startNewGame} className="kf-cta">
                  🔄 שחק שוב עם אותן הגדרות
                </Button>
                <Button onClick={backToSetup} variant="secondary">
                  ⚙️ שנה הגדרות ושחק שוב
                </Button>
              </div>
              
              <div className="mt-6 p-4 bg-white/10 rounded-lg">
                <p className="text-white/80 text-sm">
                  💡 <strong>רוצה אתגר חדש?</strong><br/>
                  נסו קטגוריה אחרת או רמת קושי גבוהה יותר!
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/******************** Letters Game (fetch letters & vowels) ********************/
const LettersGame = () => {
  const userId = useUserId();
  const [mode, setMode] = useState('A'); // A: אות→צליל, B: צליל→אות
  const [idx, setIdx] = useState(0);
  const [letters, setLetters] = useState([]);
  const [vowels, setVowels] = useState([]);
  const [choices, setChoices] = useState([]);
  const [selected, setSelected] = useState(null);
  const [correct, setCorrect] = useState(null);
  const [played, setPlayed] = useState('');
  const [progress, setProgress] = useState({ total_xp: 0, total_stars: 0, badges: [] });

  const current = letters[idx] || {ch:'', he:'', rom:'', samples:[]};

  useEffect(() => {
    const load = async () => {
      try {
        const res = await axios.get(`${API}/content/letters`);
        setLetters(res.data.letters || []);
        setVowels(res.data.vowels || []);
      } catch {}
    };
    load();
  }, []);

  useEffect(() => {
    const loadP = async () => {
      if (!userId) return;
      try { const res = await axios.get(`${API}/progress/${userId}`); setProgress(res.data); } catch {}
    };
    loadP();
  }, [userId]);

  const buildChoices = () => {
    if (!letters.length) return;
    if (mode === 'A') {
      const pool = letters.filter((_, i) => i !== idx).map(l => l.he);
      const opts = [current.he, ...pool.sort(() => 0.5 - Math.random()).slice(0, 2)];
      setChoices(opts.sort(() => 0.5 - Math.random()));
    } else {
      const pool = letters.filter((_, i) => i !== idx).map(l => l.ch);
      const opts = [current.ch, ...pool.sort(() => 0.5 - Math.random()).slice(0, 2)];
      setChoices(opts.sort(() => 0.5 - Math.random()));
    }
    setSelected(null); setCorrect(null);
  };

  useEffect(() => { buildChoices(); }, [idx, mode, letters]);

  const speakSamples = () => {
    const list = (current.samples || []).slice(0,3);
    list.forEach((syll, i) => setTimeout(() => speak(syll), i * 500));
    setPlayed(list[0] || '');
  };

  const answer = async (opt) => {
    setSelected(opt);
    const ok = mode === 'A' ? (opt === current.he) : (opt === current.ch);
    setCorrect(ok);
    if (ok) {
      try {
        await axios.post(`${API}/progress/award`, { user_id: userId, xp_delta: 10, stars: 1, lesson_key: 'letters_basic' });
        const p = await axios.get(`${API}/progress/${userId}`);
        setProgress(p.data);
      } catch {}
    }
  };

  const next = () => { if (idx < letters.length - 1) setIdx(i => i + 1); };
  const prev = () => { if (idx > 0) setIdx(i => i - 1); };

  return (
    <div className="kf-bg kf-rtl">
      <div className="kf-container">
        <Header />
        <header className="flex items-center justify-between mt-6">
          <div>
            <h1 className="kf-title text-3xl md:text-5xl">אותיות האנגול – מצבי תרגול</h1>
            <p className="kf-sub mt-2">A: אות→צליל | B: צליל→אות</p>
          </div>
          <div className="text-right">
            <div className="text-white/90 text-sm">XP כולל: <strong>{progress.total_xp}</strong></div>
          </div>
        </header>

        <div className="mt-4 kf-seg">
          <button className={mode==='A' ? 'active' : ''} onClick={() => setMode('A')}>A אות→צליל</button>
          <button className={mode==='B' ? 'active' : ''} onClick={() => setMode('B')}>B צליל→אות</button>
        </div>

        <div className="kf-glass kf-card p-6 mt-6 kf-fade-in">
          <div className="flex items-center justify-between">
            <div className="text-white/85">
              <div className="text-sm">אות {letters.length ? idx+1 : 0} מתוך {letters.length}</div>
              <div className="text-5xl md:text-6xl mt-2 flex items-center gap-3" style={{fontFamily: 'Noto Sans KR, Heebo, sans-serif'}}>
                <Type size={24} /> {current.ch}
              </div>
              <div className="text-white/70 mt-1">({current.rom})</div>
            </div>
            <button className="kf-play" onClick={speakSamples}><Play size={18} /> נגן דוגמאות</button>
          </div>

          <div className="mt-6 grid md:grid-cols-3 gap-3">
            {choices.map((opt) => (
              <Button key={opt} onClick={() => answer(opt)} variant="secondary" className={`justify-center ${selected===opt ? (correct ? 'bg-emerald-500 text-black' : 'bg-red-400 text-black') : ''}`}>
                {opt}
              </Button>
            ))}
          </div>

          {played && <div className="text-white/60 text-sm mt-3">נוגן: {played}</div>}
          {correct !== null && (
            <div className={`mt-3 text-sm ${correct ? 'text-emerald-300' : 'text-red-300'}`}>
              {correct ? 'נכון! +10 XP' : 'לא מדויק — נסו שוב'}
            </div>
          )}

          <div className="flex items-center justify-between mt-6">
            <div className="flex gap-2">
              <Button variant="secondary" onClick={prev} disabled={idx===0}>הקודם</Button>
              <Button className="kf-cta" onClick={next} disabled={idx===letters.length-1}>הבא</Button>
            </div>
          </div>
        </div>

        <div className="mt-8">
          <Achievements progress={progress} />
        </div>
      </div>
    </div>
  );
};

/******************** Shared UI ********************/
const Achievements = ({progress}) => (
  <div className="kf-glass kf-card rounded-xl p-6 kf-fade-in">
    <h3 className="kf-card-title flex items-center gap-2"><Trophy size={20} color="#ffe0d1" /> הישגים</h3>
    <div className="mt-3 flex flex-wrap gap-2">
      {progress.badges && progress.badges.length > 0 ? (
        progress.badges.map((b)=> <Badge key={b} className="bg-white/10 text-white">{b}</Badge>)
      ) : (
        <div className="text-white/70 text-sm">עוד אין באדג׳ים – קבלו "Perfect Speaker" על הגייה מושלמת!</div>
      )}
    </div>
  </div>
);

const Header = () => {
  const location = useLocation();
  const isCards = location.pathname === "/" || location.pathname === "/cards";
  const isLesson = location.pathname === "/lesson";
  const isLetters = location.pathname === "/letters";
  return (
    <div className="kf-nav mt-2">
      <div className="kf-brand text-2xl">KoreFun</div>
      <div className="kf-tabs">
        <Link to="/cards" className={`kf-tab ${isCards ? 'active' : ''}`}>קלפים</Link>
        <Link to="/lesson" className={`kf-tab ${isLesson ? 'active' : ''}`}>שיעור</Link>
        <Link to="/letters" className={`kf-tab ${isLetters ? 'active' : ''}`}>אותיות</Link>
      </div>
    </div>
  );
};

/******************** App ********************/
const Home = () => <CardDeckGame />;

function App() {
  return (
    <div>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/cards" element={<CardDeckGame />} />
          <Route path="/lesson" element={<MiniLesson />} />
          <Route path="/letters" element={<LettersGame />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;