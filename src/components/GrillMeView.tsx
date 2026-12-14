"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight, Brain, Flame, RotateCcw, Trophy } from "lucide-react";

type Category = "GENERAL" | "EMOTION" | "MUSIC" | "RELATIONSHIP";

const QUESTIONS: Record<Category, string[]> = {
  GENERAL: [
    "Beş yıl sonra kendini nasıl biri olarak görmek istiyorsun?",
    "Geriye dönüp değiştirmediğin bir kararın bedeli ne oldu?",
    "Başkalarının sende gördüğü ama senin görmediğin en güçlü özellik ne?",
    "Bugünkü hayatının en çok kaçırdığı şey hangisi?",
  ],
  EMOTION: [
    "Hangi duyguyu en çok saklıyorsun ve neden?",
    "Seni gerçekten rahatsız eden şeyi kaçınılmaz hale getiren düşünce nedir?",
    "Affetmek ile unutmak arasındaki farkı sen ne biçimde yaşarsın?",
    "Bir konuda kendine verdiğin en sert karar neydi?",
  ],
  MUSIC: [
    "Bir şarkıyı dinlerken zamanında yaşadığın duyguyu yeniden hissediyor musun?",
    "Hangi şarkı seni olduğundan daha dürüst hissettiriyor?",
    "Şu an hayatına eşlik eden şarkı olsaydı hangisi olurdu?",
    "Bir müzik dönemini tamamen değiştirebilseydin neyi değiştirirdin?",
  ],
  RELATIONSHIP: [
    "Birinin sana değer verdiğini nasıl anlarsın?",
    "Bir ilişkide en büyük sınırın hangisi?",
    "Seni en çok sinirlendiren ama haklı olabileceğin eleştiri ne?",
    "Yakın birine söylemekten korktuğun ama demen gereken cümle ne?",
  ],
};

const CATEGORY_LABELS: Record<Category, string> = {
  GENERAL: "Genel",
  EMOTION: "Duygu",
  MUSIC: "Müzik",
  RELATIONSHIP: "İlişki",
};

const FOLLOW_UPS: Record<Category, string[]> = {
  GENERAL: [
    "Bunu korkutucu mı yoksa umutlandırıcı mı buluyorsun?",
    "İçinde değişen karar neye dayanıyor?",
    "Başkasına anlatırken bunu nasıl açıklarsın?",
  ],
  EMOTION: [
    "Bu duyguyu saklamana ne zorlama yaptı?",
    "Duyguyu kabullenmek için ilk adımın ne olmalı?",
    "Bu hissi yaratan kişinin seninle ilişkisi ne?",
  ],
  MUSIC: [
    "O anı hatırlatan tek ayrıntı hangisi?",
    "Hangi duyguyu bu şarkıda daha fazla istiyorsun?",
    "Bu müziği bugün yeniden dinlesen ne hissedersin?",
  ],
  RELATIONSHIP: [
    "Bu sınır karşı taraf tarafından anlaşılmadığında ne yaparsın?",
    "Bunu söyleseydin en kötü sonuç ne olurdu?",
    "İlişkide sana güven veren en küçük davranış hangisi?",
  ],
};

export function GrillMeView() {
  const [category, setCategory] = useState<Category>("GENERAL");
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [conversation, setConversation] = useState<{ question: string; answer: string }[]>([]);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [seconds, setSeconds] = useState(45);
  const [running, setRunning] = useState(false);
  const [best, setBest] = useState(0);
  const [followUpPending, setFollowUpPending] = useState(false);

  const questions = QUESTIONS[category];
  const question = followUpPending
    ? FOLLOW_UPS[category][conversation.length % FOLLOW_UPS[category].length]
    : questions[questionIndex % questions.length];

  useEffect(() => {
    try {
      setBest(Number(localStorage.getItem("satir_arasi_grill_best_v1") || 0));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSeconds((value) => {
        if (value <= 1) {
          setRunning(false);
          setStreak(0);
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  const start = () => {
    setRunning(true);
    setSeconds(45);
  };

  const reset = () => {
    setRunning(false);
    setSeconds(45);
    setQuestionIndex(0);
    setAnswer("");
    setConversation([]);
    setFollowUpPending(false);
    setScore(0);
    setStreak(0);
  };

  const submitAnswer = () => {
    const clean = answer.trim();
    if (!clean) return;

    const wordBonus = Math.min(30, clean.split(/\s+/).length * 3);
    const timeBonus = seconds >= 20 ? 20 : seconds >= 10 ? 10 : 5;
    const nextStreak = streak + 1;
    const gained = 40 + wordBonus + timeBonus + nextStreak * 5;
    const nextScore = score + gained;

    setConversation((items) => [...items, { question, answer: clean }]);
    setScore(nextScore);
    setStreak(nextStreak);
    setAnswer("");
    setSeconds(45);
    setFollowUpPending((pending) => {
      if (pending) {
        setQuestionIndex((index) => index + 1);
      }
      return !pending;
    });

    if (nextScore > best) {
      setBest(nextScore);
      try {
        localStorage.setItem("satir_arasi_grill_best_v1", String(nextScore));
      } catch {
        // ignore
      }
    }
  };

  const selectCategory = (next: Category) => {
    setCategory(next);
    setQuestionIndex(0);
    setFollowUpPending(false);
    setConversation([]);
    setAnswer("");
    setRunning(false);
    setSeconds(45);
  };

  return (
    <div className="mx-auto max-w-3xl px-4 pt-18 pb-28 space-y-5">
      <div className="rounded-2xl border border-rose-500/20 bg-[#151821] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-rose-300">
              <Brain className="h-5 w-5" />
              <h1 className="text-lg font-bold text-white">Grill Me</h1>
            </div>
            <p className="mt-1 text-xs text-gray-400">
              Sana sorular sorarım, cevabına göre bir sonraki soruya derinleşirim.
            </p>
          </div>
          <div className="flex gap-2">
            <div className="rounded-xl border border-white/10 bg-[#0F1115] px-3 py-2 text-center">
              <div className="text-[10px] text-gray-500">Skor</div>
              <div className="text-sm font-bold text-white">{score}</div>
            </div>
            <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 py-2 text-center">
              <div className="text-[10px] text-amber-300/70">Seri</div>
              <div className="flex items-center gap-1 text-sm font-bold text-amber-300">
                <Flame className="h-3.5 w-3.5" /> {streak}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {(Object.keys(CATEGORY_LABELS) as Category[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => selectCategory(item)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                category === item
                  ? "bg-rose-500 text-white"
                  : "border border-white/10 bg-white/5 text-gray-300 hover:bg-white/10"
              }`}
            >
              {CATEGORY_LABELS[item]}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#151821] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="text-[10px] uppercase tracking-wider text-gray-500">
            Soru {(questionIndex % questions.length) + 1} / {questions.length}
          </div>
          <div className={`rounded-full px-2.5 py-1 text-xs font-bold ${seconds <= 10 ? "bg-rose-500/20 text-rose-300" : "bg-white/5 text-gray-300"}`}>
            0:{String(seconds).padStart(2, "0")}
          </div>
        </div>

        <h2 className="min-h-14 text-xl font-semibold leading-8 text-white">
          {question}
        </h2>

        {!running && conversation.length === 0 ? (
          <button
            type="button"
            onClick={start}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-rose-400"
          >
            <Flame className="h-4 w-4" />
            Soru Sor
          </button>
        ) : (
          <>
            <textarea
              value={answer}
              onChange={(event) => setAnswer(event.target.value)}
              onFocus={() => {
                if (!running && seconds > 0) start();
              }}
              placeholder="Cevabını buraya yaz..."
              rows={5}
              maxLength={600}
              className="w-full resize-none rounded-xl border border-white/10 bg-[#0F1115] px-4 py-3 text-sm text-white outline-none placeholder:text-gray-600 focus:border-rose-500/50"
            />
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={reset}
                className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs text-gray-400 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Yeniden
              </button>
              <button
                type="button"
                onClick={submitAnswer}
                disabled={!answer.trim() || seconds === 0}
                className="flex items-center gap-2 rounded-lg bg-rose-500 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-400 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Cevapla <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </>
        )}
      </div>

      {conversation.length > 0 && (
        <div className="rounded-2xl border border-white/10 bg-[#151821] p-5 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-gray-500">Konuşma Geçmişi</div>
          {conversation.slice(-6).map((item, index) => (
            <div key={`${index}-${item.answer}`} className="space-y-2 border-b border-white/5 pb-3 last:border-0 last:pb-0">
              <div className="text-xs text-rose-300">Soru: {item.question}</div>
              <div className="rounded-xl bg-white/[0.04] px-3 py-2 text-sm leading-6 text-gray-200">{item.answer}</div>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-white/10 bg-[#151821] p-4">
          <div className="flex items-center gap-2 text-amber-300">
            <Trophy className="h-4 w-4" />
            <span className="text-xs font-semibold">En İyi Skor</span>
          </div>
          <div className="mt-1 text-2xl font-bold text-white">{best}</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#151821] p-4">
          <div className="text-xs font-semibold text-gray-300">Toplam Cevap</div>
          <div className="mt-1 text-2xl font-bold text-white">{conversation.length}</div>
        </div>
      </div>
    </div>
  );
}
