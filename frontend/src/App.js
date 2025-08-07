import { useEffect, useState, useRef } from "react";
import "./App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import axios from "axios";
import { Button } from "./components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "./components/ui/card";
import { Badge } from "./components/ui/badge";
import { Volume2, Mic, Sparkles, Trophy, Star } from "lucide-react";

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

const speak = (text) => {
  try {
    const u = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const koVoice = voices.find(v => v.lang && v.lang.toLowerCase().startsWith("ko"));
    if (koVoice) u.voice = koVoice;
    u.lang = "ko-KR";
    u.rate = 0.95;
    window.speechSynthesis.speak(u);
  } catch (e) {
    console.warn("Speech synthesis not available", e);
  }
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
      try {
        const res = await axios.get(`${API}/progress/${userId}`);
        setProgress(res.data);
      } catch (e) { /* ignore */ }
    };
    load();
  }, [userId]);

  useEffect(() => {
    const others = koreanLesson.items.filter((_, idx) => idx !== step).map(i => i.he);
    const shuffled = others.sort(() => 0.5 - Math.random()).slice(0, 2);
    const opts = [...shuffled, current.he].sort(() => 0.5 - Math.random());
    setChoices(opts);
    setSelected(null);
    setCorrect(null);
  }, [step]);

  const onCheck = async (opt) => {
    setSelected(opt);
    const isCorrect = opt === current.he;
    setCorrect(isCorrect);
    const delta = isCorrect ? 10 : 0;
    setXp((prev) => prev + delta);
    if (isCorrect) {
      await axios.post(`${API}/progress/award`, {
        user_id: userId,
        xp_delta: delta,
        stars: 1,
        lesson_key: koreanLesson.key,
      });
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
          await axios.post(`${API}/progress/award`, {
            user_id: userId,
            xp_delta: 50,
            stars: 2,
            lesson_key: koreanLesson.key,
            badge: "Perfect Speaker",
          });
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

  const nextStep = () => {
    if (step < koreanLesson.items.length - 1) setStep(step + 1);
  };
  const prevStep = () => {
    if (step > 0) setStep(step - 1);
  };

  return (
    <div className="kf-bg p-6 md:p-10">
      <div className="max-w-5xl mx-auto">
        <header className="flex items-center justify-between kf-fade-in">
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
          <Card className="kf-glass kf-fade-in">
            <CardHeader>
              <CardTitle className="kf-card-title">האזן ובחר</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <Button onClick={onSpeak} className="kf-cta"><Volume2 size={18} /> נגן קוריאנית</Button>
                <span className="text-white/80">{current.ko} &nbsp;({current.rom})</span>
              </div>
              <div className="grid gap-3">
                {choices.map((opt) => (
                  <Button
                    key={opt}
                    onClick={() => onCheck(opt)}
                    variant="secondary"
                    className={`justify-start ${selected===opt ? (correct ? 'bg-emerald-500 text-black' : 'bg-red-400 text-black') : ''}`}
                  >
                    {opt}
                  </Button>
                ))}
              </div>
              <div className="pt-2 text-white/80 text-sm">טיפ תרבותי: {current.tip}</div>
            </CardContent>
          </Card>

          <Card className="kf-glass kf-fade-in">
            <CardHeader>
              <CardTitle className="kf-card-title">תגידו את זה</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3 text-white/85">
                <Badge variant="secondary">יעד: חזרו בדיוק על הביטוי</Badge>
              </div>
              <Button onClick={onSayIt} disabled={!supported} className="kf-cta">
                <Mic size={18} /> התחל הקלטה
              </Button>
              {!supported && <div className="text-white/70 text-sm">זיהוי דיבור לא נתמך בדפדפן זה. נסו כרום/סקדיה נייד.</div>}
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
            <Sparkles size={18} color="#b7f4de" /> XP בסשן: {xp}
          </div>
        </div>

        <div className="mt-10 kf-glass rounded-xl p-6 kf-fade-in">
          <h3 className="kf-card-title flex items-center gap-2"><Trophy size={20} color="#ffd6bf" /> הישגים</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            {progress.badges && progress.badges.length > 0 ? (
              progress.badges.map((b)=> <Badge key={b} className="bg-white/10 text-white">{b}</Badge>)
            ) : (
              <div className="text-white/70 text-sm">עוד אין באדג׳ים – קבלו "Perfect Speaker" על הגייה מושלמת!</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const Home = () => {
  return <MiniLesson />;
};

function App() {
  return (
    <div>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;