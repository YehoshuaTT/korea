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
  try {
    const u = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const koVoice = voices.find(v => v.lang && v.lang.toLowerCase().startsWith("ko"));
    if (koVoice) u.voice = koVoice;
    u.lang = "ko-KR";
    u.rate = 1.0;
    window.speechSynthesis.speak(u);
  } catch (e) {
    console.warn("Speech synthesis not available", e);
  }
};

/******************** Mini Lesson (existing) ********************/
const koreanLesson = {
  key: "greetings_intro",
  title: "ברוכים הבאים: היכרויות וברכות",
  items: [
    { ko: "안녕하세요", he: "שלום (מנומס)", rom: "annyeonghaseyo", tip: "אומרים למבוגרים או לאנשים שלא מכירים" },
    { ko: "감사합니다", he: "תודה רבה", rom: "gamsahamnida", tip: "פורמלי ומנומס" },
    { ko: "죄송합니다", he: "סליחה / מצטער", rom: "joesonghamnida", tip: "כשאתם מתנצלים" },
    { ko: "안녕히 가세요", he: "להתראות (למי שהולך)", rom: "annyeonghi gaseyo", tip: "לאדם שעוזב" },
  ],
};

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
  const [step, setStep] = useState(0);
  const [choices, setChoices] = useState([]);
  const [selected, setSelected] = useState(null);
  const [correct, setCorrect] = useState(null);
  const [xp, setXp] = useState(0);
  const [progress, setProgress] = useState({ total_xp: 0, total_stars: 0, badges: [] });
  const current = koreanLesson.items[step];

  useEffect(() => {
    const load = async () => {
      if (!userId) return;
      try { const res = await axios.get(`${API}/progress/${userId}`); setProgress(res.data); } catch {}
    };
    load();
  }, [userId]);

  useEffect(() => {
    const others = koreanLesson.items.filter((_, idx) => idx !== step).map(i => i.he);
    const shuffled = others.sort(() => 0.5 - Math.random()).slice(0, 2);
    const opts = [...shuffled, current.he].sort(() => 0.5 - Math.random());
    setChoices(opts); setSelected(null); setCorrect(null);
  }, [step]);

  const onCheck = async (opt) => {
    setSelected(opt);
    const isCorrect = opt === current.he;
    setCorrect(isCorrect);
    const delta = isCorrect ? 10 : 0;
    setXp((prev) => prev + delta);
    if (isCorrect) {
      await axios.post(`${API}/progress/award`, { user_id: userId, xp_delta: delta, stars: 1, lesson_key: koreanLesson.key });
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
          await axios.post(`${API}/progress/award`, { user_id: userId, xp_delta: 50, stars: 2, lesson_key: koreanLesson.key, badge: "Perfect Speaker" });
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

  const nextStep = () => { if (step < koreanLesson.items.length - 1) setStep(step + 1); };
  const prevStep = () => { if (step > 0) setStep(step - 1); };

  return (
    <div className="kf-bg kf-rtl">
      <div className="kf-container">
        <Header />
        <header className="flex items-center justify-between kf-fade-in mt-6">
          <div>
            <h1 className="kf-title text-3xl md:text-5xl">KoreFun – ללמוד קוריאנית בדרך כיפית</h1>
            <p className="kf-sub mt-2">נושא: {koreanLesson.title} • שלב {step + 1}/{koreanLesson.items.length}</p>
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
            <Button className="kf-cta" onClick={nextStep} disabled={step===koreanLesson.items.length-1}>הבא</Button>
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

/******************** Card Deck Game (new) ********************/
const wordBank = [
  { ko: "물", he: "מים", rom: "mul" },
  { ko: "학교", he: "בית ספר", rom: "hakgyo" },
  { ko: "버스", he: "אוטובוס", rom: "beoseu" },
  { ko: "음식", he: "אוכל", rom: "eumsik" },
  { ko: "친구", he: "חבר", rom: "chingu" },
  { ko: "사랑", he: "אהבה", rom: "sarang" },
  { ko: "커피", he: "קפה", rom: "keopi" },
  { ko: "책", he: "ספר", rom: "chaek" },
];

const CardDeckGame = () => {
  const userId = useUserId();
  const [idx, setIdx] = useState(0);
  const [choices, setChoices] = useState([]);
  const [selected, setSelected] = useState(null);
  const [correct, setCorrect] = useState(null);
  const [score, setScore] = useState(0);
  const [progress, setProgress] = useState({ total_xp: 0, total_stars: 0, badges: [] });

  const current = wordBank[idx];

  useEffect(() => {
    const load = async () => {
      const uid = userId; if (!uid) return;
      try { const res = await axios.get(`${API}/progress/${uid}`); setProgress(res.data); } catch {}
    };
    load();
  }, [userId]);

  useEffect(() => {
    // generate 3 options
    const others = wordBank.filter((_, i) => i !== idx).map(w => w.he);
    const opts = [current.he, ...others.sort(() => 0.5 - Math.random()).slice(0, 2)];
    setChoices(opts.sort(() => 0.5 - Math.random()));
    setSelected(null); setCorrect(null);
  }, [idx]);

  const onPlay = () => speak(current.ko);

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

  const next = () => { if (idx < wordBank.length - 1) setIdx(i => i + 1); };
  const prev = () => { if (idx > 0) setIdx(i => i - 1); };

  const percent = Math.round(((idx + 1) / wordBank.length) * 100);

  return (
    <div className="kf-bg kf-rtl">
      <div className="kf-container">
        <Header />
        <header className="flex items-center justify-between mt-6">
          <div>
            <h1 className="kf-title text-3xl md:text-5xl">משחק קלפים: מילה → משמעות</h1>
            <p className="kf-sub mt-2">שמעו את המילה הקוריאנית ובחרו את התשובה הנכונה</p>
          </div>
          <div className="text-right">
            <div className="text-white/90 text-sm">XP כולל: <strong>{progress.total_xp}</strong></div>
            <div className="text-white/70 text-xs">ציון סשן: {score}/{wordBank.length}</div>
          </div>
        </header>

        <div className="kf-glass kf-card p-6 mt-8 kf-fade-in">
          <div className="flex items-center justify-between">
            <div className="text-white/85">
              <div className="text-sm">כרטיס {idx+1} מתוך {wordBank.length}</div>
              <div className="text-4xl md:text-5xl mt-2" style={{fontFamily: 'Noto Sans KR, Heebo, sans-serif'}}>{current.ko}</div>
              <div className="text-white/70 mt-1">({current.rom})</div>
            </div>
            <button className="kf-play" onClick={onPlay}><Play size={18} /> נגן</button>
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
              <Button className="kf-cta" onClick={next} disabled={idx===wordBank.length-1}>הבא</Button>
            </div>
            <div className="text-white/70 text-sm">התקדמות: {percent}%</div>
          </div>
        </div>

        <div className="mt-8">
          <Achievements progress={progress} />
        </div>
      </div>
    </div>
  );
};

/******************** Letters Game (A+B modes) ********************/
const letters = [
  { ch: 'ㄱ', he: 'ג/ק', rom: 'g/k', samples: ['가','거','고'] },
  { ch: 'ㄴ', he: 'נ', rom: 'n', samples: ['나','너','노'] },
  { ch: 'ㄷ', he: 'ד/ט', rom: 'd/t', samples: ['다','더','도'] },
  { ch: 'ㄹ', he: 'ר/ל', rom: 'r/l', samples: ['라','러','로'] },
  { ch: 'ㅁ', he: 'מ', rom: 'm', samples: ['마','머','모'] },
  { ch: 'ㅂ', he: 'ב/פ', rom: 'b/p', samples: ['바','버','보'] },
  { ch: 'ㅅ', he: 'ס', rom: 's', samples: ['사','서','소'] },
  { ch: 'ㅇ', he: '—/נג', rom: 'ng/silent', samples: ['아','어','오'] },
  { ch: 'ㅈ', he: 'ג׳', rom: 'j', samples: ['자','저','조'] },
  { ch: 'ㅊ', he: 'צ׳', rom: 'ch', samples: ['차','처','초'] },
  { ch: 'ㅋ', he: 'ק קשה', rom: 'k', samples: ['카','커','코'] },
  { ch: 'ㅌ', he: 'ט קשה', rom: 't', samples: ['타','터','토'] },
  { ch: 'ㅍ', he: 'פ קשה', rom: 'p', samples: ['파','퍼','포'] },
  { ch: 'ㅎ', he: 'ה', rom: 'h', samples: ['하','허','호'] },
];

const LettersGame = () => {
  const userId = useUserId();
  const [mode, setMode] = useState('A'); // A: אות→צליל, B: צליל→אות
  const [idx, setIdx] = useState(0);
  const [choices, setChoices] = useState([]);
  const [selected, setSelected] = useState(null);
  const [correct, setCorrect] = useState(null);
  const [played, setPlayed] = useState('');
  const [progress, setProgress] = useState({ total_xp: 0, total_stars: 0, badges: [] });

  const current = letters[idx];

  useEffect(() => {
    const load = async () => {
      if (!userId) return;
      try { const res = await axios.get(`${API}/progress/${userId}`); setProgress(res.data); } catch {}
    };
    load();
  }, [userId]);

  const buildChoices = () => {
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

  useEffect(() => { buildChoices(); }, [idx, mode]);

  const speakSamples = () => {
    // speak 2-3 samples quickly
    const list = current.samples;
    list.forEach((syll, i) => setTimeout(() => speak(syll), i * 500));
    setPlayed(list[0]);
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
              <div className="text-sm">אות {idx+1} מתוך {letters.length}</div>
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