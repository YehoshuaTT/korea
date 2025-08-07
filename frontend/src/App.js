import { useEffect, useMemo, useState, useRef } from "react";
import "./App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import axios from "axios";
import { Button } from "./components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "./components/ui/card";
import { Progress } from "./components/ui/progress";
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
    // Prefer Korean voice if available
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
    // load progress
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
    // generate 3 choices (1 correct + 2 random Hebrew meanings)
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
    const delta = isCorrect ? 10 : 0; // XP for listen & choose
    setXp(xp + delta);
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
            xp_delta: 50, // big bonus for perfect pronunciation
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
    if (step &lt; koreanLesson.items.length - 1) setStep(step + 1);
  };
  const prevStep = () => {
    if (step &gt; 0) setStep(step - 1);
  };

  return (
    &lt;div className="kf-bg p-6 md:p-10"&gt;
      &lt;div className="max-w-5xl mx-auto"&gt;
        &lt;header className="flex items-center justify-between kf-fade-in"&gt;
          &lt;div&gt;
            &lt;h1 className="kf-title text-3xl md:text-5xl"&gt;KoreFun – ללמוד קוריאנית בדרך כיפית&lt;/h1&gt;
            &lt;p className="kf-sub mt-2"&gt;נושא: {koreanLesson.title} • שלב {step + 1}/{koreanLesson.items.length}&lt;/p&gt;
          &lt;/div&gt;
          &lt;div className="text-right"&gt;
            &lt;div className="text-white/90 text-sm"&gt;XP כולל: &lt;strong&gt;{progress.total_xp}&lt;/strong&gt;&lt;/div&gt;
            &lt;div className="text-white/70 text-xs"&gt;כוכבים: {progress.total_stars} {Array.from({length: Math.min(5, progress.total_stars % 5)}).map((_,i)=&gt; &lt;Star key={i} className="inline-block" size={14} color="#ffd166" /&gt;)}&lt;/div&gt;
          &lt;/div&gt;
        &lt;/header&gt;

        &lt;div className="grid md:grid-cols-2 gap-6 mt-8"&gt;
          &lt;Card className="kf-glass kf-fade-in"&gt;
            &lt;CardHeader&gt;
              &lt;CardTitle className="kf-card-title"&gt;האזן ובחר&lt;/CardTitle&gt;
            &lt;/CardHeader&gt;
            &lt;CardContent className="space-y-4"&gt;
              &lt;div className="flex items-center gap-3"&gt;
                &lt;Button onClick={onSpeak} className="kf-cta"&gt;&lt;Volume2 size={18} /&gt; נגן קוריאנית&lt;/Button&gt;
                &lt;span className="text-white/80"&gt;{current.ko} &nbsp;({current.rom})&lt;/span&gt;
              &lt;/div&gt;
              &lt;div className="grid gap-3"&gt;
                {choices.map((opt) =&gt; (
                  &lt;Button
                    key={opt}
                    onClick={() =&gt; onCheck(opt)}
                    variant="secondary"
                    className={`justify-start ${selected===opt ? (correct ? 'bg-emerald-500 text-black' : 'bg-red-400 text-black') : ''}`}
                  &gt;
                    {opt}
                  &lt;/Button&gt;
                ))}
              &lt;/div&gt;
              &lt;div className="pt-2 text-white/80 text-sm"&gt;טיפ תרבותי: {current.tip}&lt;/div&gt;
            &lt;/CardContent&gt;
          &lt;/Card&gt;

          &lt;Card className="kf-glass kf-fade-in"&gt;
            &lt;CardHeader&gt;
              &lt;CardTitle className="kf-card-title"&gt;תגידו את זה&lt;/CardTitle&gt;
            &lt;/CardHeader&gt;
            &lt;CardContent className="space-y-4"&gt;
              &lt;div className="flex items-center gap-3 text-white/85"&gt;
                &lt;Badge variant="secondary"&gt;יעד: חזרו בדיוק על הביטוי&lt;/Badge&gt;
              &lt;/div&gt;
              &lt;Button onClick={onSayIt} disabled={!supported} className="kf-cta"&gt;
                &lt;Mic size={18} /&gt; התחל הקלטה
              &lt;/Button&gt;
              {!supported &amp;&amp; &lt;div className="text-white/70 text-sm"&gt;זיהוי דיבור לא נתמך בדפדפן זה. נסו כרום/סקדיה נייד.&lt;/div&gt;}
              {correct !== null &amp;&amp; (
                &lt;div className={`text-sm ${correct ? 'text-emerald-300' : 'text-red-300'}`}&gt;
                  {correct ? 'ביצוע מושלם! קיבלתם +50 XP ו-2 כוכבים' : 'כמעט! נסו שוב, הקשיבו להטעמה'}
                &lt;/div&gt;
              )}
            &lt;/CardContent&gt;
          &lt;/Card&gt;
        &lt;/div&gt;

        &lt;div className="mt-8 flex items-center justify-between"&gt;
          &lt;div className="flex items-center gap-3"&gt;
            &lt;Button variant="secondary" onClick={prevStep} disabled={step===0}&gt;הקודם&lt;/Button&gt;
            &lt;Button className="kf-cta" onClick={nextStep} disabled={step===koreanLesson.items.length-1}&gt;הבא&lt;/Button&gt;
          &lt;/div&gt;
          &lt;div className="flex items-center gap-2 text-white/80"&gt;
            &lt;Sparkles size={18} color="#b7f4de" /&gt; XP בסשן: {xp}
          &lt;/div&gt;
        &lt;/div&gt;

        &lt;div className="mt-10 kf-glass rounded-xl p-6 kf-fade-in"&gt;
          &lt;h3 className="kf-card-title flex items-center gap-2"&gt;&lt;Trophy size={20} color="#ffd6bf" /&gt; הישגים&lt;/h3&gt;
          &lt;div className="mt-3 flex flex-wrap gap-2"&gt;
            {progress.badges &amp;&amp; progress.badges.length &gt; 0 ? (
              progress.badges.map((b)=&gt; &lt;Badge key={b} className="bg-white/10 text-white"&gt;{b}&lt;/Badge&gt;)
            ) : (
              &lt;div className="text-white/70 text-sm"&gt;עוד אין באדג׳ים – קבלו \"Perfect Speaker\" על הגייה מושלמת!&lt;/div&gt;
            )}
          &lt;/div&gt;
        &lt;/div&gt;
      &lt;/div&gt;
    &lt;/div&gt;
  );
};

const Home = () =&gt; {
  return &lt;MiniLesson /&gt;;
};

function App() {
  return (
    &lt;div&gt;
      &lt;BrowserRouter&gt;
        &lt;Routes&gt;
          &lt;Route path="/" element={&lt;Home /&gt;} /&gt;
        &lt;/Routes&gt;
      &lt;/BrowserRouter&gt;
    &lt;/div&gt;
  );
}

export default App;