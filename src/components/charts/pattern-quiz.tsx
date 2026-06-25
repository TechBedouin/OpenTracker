"use client";

import * as React from "react";
import { Check, Loader2, Sparkles, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface QuizQuestion {
  screenshotId: string;
  question: string;
  options: string[];
  correctAnswer: string;
  width: number;
  height: number;
  originalKey: string;
  sessionId: string | null;
}

interface PatternQuizProps {
  className?: string;
  onComplete?: (summary: { correct: number; total: number }) => void;
}

interface QuizAttemptRecord {
  correct: boolean;
  selected: string;
  answer: string;
  screenshotId: string;
  responseMs: number;
}

const QUESTION_COUNT = 10;

export function PatternQuiz({ className, onComplete }: PatternQuizProps) {
  const [sessionId, setSessionId] = React.useState<string | null>(null);
  const [question, setQuestion] = React.useState<QuizQuestion | null>(null);
  const [selected, setSelected] = React.useState<string | null>(null);
  const [revealed, setRevealed] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [attempts, setAttempts] = React.useState<QuizAttemptRecord[]>([]);
  const [startedAt, setStartedAt] = React.useState<number>(0);
  const [complete, setComplete] = React.useState(false);

  async function startSession() {
    setLoading(true);
    try {
      const startRes = await fetch("/api/charts/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "BOS_VS_CHOCH",
          totalQuestions: QUESTION_COUNT,
        }),
      });
      if (!startRes.ok) {
        throw new Error("Could not start quiz");
      }
      const data = (await startRes.json()) as { session: { id: string } };
      setSessionId(data.session.id);
      await nextQuestion(data.session.id, true);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Quiz failed";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  async function nextQuestion(sid: string, isFirst: boolean) {
    setLoading(true);
    setSelected(null);
    setRevealed(false);
    try {
      const url = new URL("/api/charts/quiz", window.location.origin);
      url.searchParams.set("type", "BOS_VS_CHOCH");
      if (!isFirst) url.searchParams.set("sessionId", sid);
      const res = await fetch(url.toString());
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(err?.error ?? "Could not load question");
      }
      const data = (await res.json()) as Partial<QuizQuestion> & { message?: string };
      if (!data.screenshotId) {
        toast.error(data.message ?? "No charts available");
        return;
      }
      setQuestion({
        screenshotId: data.screenshotId!,
        question: data.question ?? "What pattern is this?",
        options: data.options ?? [],
        correctAnswer: data.correctAnswer ?? "",
        width: data.width ?? 1200,
        height: data.height ?? 800,
        originalKey: data.originalKey ?? "",
        sessionId: data.sessionId ?? sid,
      });
      setStartedAt(Date.now());
    } catch (err) {
      const message = err instanceof Error ? err.message : "Quiz failed";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  async function submit(answer: string) {
    if (!question) return;
    setSelected(answer);
    setRevealed(true);
    const isCorrect = answer === question.correctAnswer;
    const responseMs = Date.now() - startedAt;
    setAttempts((prev) => [
      ...prev,
      {
        correct: isCorrect,
        selected: answer,
        answer: question.correctAnswer,
        screenshotId: question.screenshotId,
        responseMs,
      },
    ]);
    if (sessionId) {
      try {
        await fetch("/api/charts/quiz", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId,
            attempt: {
              sessionId,
              screenshotId: question.screenshotId,
              questionType: "BOS_VS_CHOCH",
              userAnswer: answer,
              correctAnswer: question.correctAnswer,
              isCorrect,
              responseMs,
            },
            totalQuestions: QUESTION_COUNT,
          }),
        });
      } catch {
        // ignore network errors for stats
      }
    }
  }

  function next() {
    if (!sessionId) return;
    if (attempts.length >= QUESTION_COUNT) {
      setComplete(true);
      const correct = attempts.filter((a) => a.correct).length;
      onComplete?.({ correct, total: QUESTION_COUNT });
      return;
    }
    void nextQuestion(sessionId, false);
  }

  function reset() {
    setSessionId(null);
    setQuestion(null);
    setSelected(null);
    setRevealed(false);
    setAttempts([]);
    setComplete(false);
  }

  if (complete) {
    const correct = attempts.filter((a) => a.correct).length;
    const accuracy = (correct / Math.max(1, attempts.length)) * 100;
    return (
      <div className={cn("rounded-2xl border border-white/[0.06] bg-zinc-950/40 p-6", className)}>
        <div className="text-center">
          <Sparkles className="mx-auto h-8 w-8 text-primary" aria-hidden />
          <h3 className="mt-2 text-lg font-semibold">Quiz complete</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            You got {correct} of {attempts.length} correct · {accuracy.toFixed(0)}% accuracy
          </p>
        </div>
        <ul className="mt-4 space-y-1.5">
          {attempts.map((a, i) => (
            <li
              key={`${a.screenshotId}-${i}`}
              className="flex items-center justify-between rounded-md border border-white/10 bg-white/[0.02] px-3 py-2 text-sm"
            >
              <span>
                Q{i + 1} · {a.selected}
              </span>
              <span
                className={cn(
                  "text-xs font-numeric",
                  a.correct ? "text-emerald-400" : "text-destructive"
                )}
              >
                {a.correct ? "Correct" : `Was ${a.answer}`}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex justify-center gap-2">
          <Button type="button" onClick={reset}>
            Start new quiz
          </Button>
        </div>
      </div>
    );
  }

  if (!question) {
    return (
      <div className={cn("rounded-2xl border border-white/[0.06] bg-zinc-950/40 p-6 text-center", className)}>
        <Sparkles className="mx-auto h-8 w-8 text-primary" aria-hidden />
        <h3 className="mt-2 text-lg font-semibold">Pattern Quiz</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Train your eye. {QUESTION_COUNT} questions on your own charts. Track accuracy over time.
        </p>
        <Button
          type="button"
          className="mt-4"
          onClick={() => void startSession()}
          disabled={loading}
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
          ) : (
            <Sparkles className="h-3.5 w-3.5" aria-hidden />
          )}
          Start quiz
        </Button>
      </div>
    );
  }

  const progress = attempts.length;
  const ratio = question.width && question.height ? question.width / question.height : 16 / 9;
  const aspect = ratio > 1.5 ? "aspect-[16/9]" : ratio > 1.2 ? "aspect-[4/3]" : "aspect-square";

  return (
    <div className={cn("space-y-4 rounded-2xl border border-white/[0.06] bg-zinc-950/40 p-4", className)}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
            Question {progress + 1} of {QUESTION_COUNT}
          </p>
          <h3 className="text-base font-semibold">{question.question}</h3>
        </div>
        <Badge variant="info" size="sm">
          {attempts.filter((a) => a.correct).length} / {attempts.length}
        </Badge>
      </div>
      <div className={cn("relative overflow-hidden rounded-xl border border-white/[0.06] bg-zinc-900/60", aspect)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={question.originalKey}
          alt="Quiz chart"
          className="h-full w-full object-contain"
        />
        {revealed ? (
          <div className="absolute right-2 top-2">
            <Badge variant={selected === question.correctAnswer ? "success" : "destructive"}>
              {selected === question.correctAnswer ? "Correct" : `Was ${question.correctAnswer}`}
            </Badge>
          </div>
        ) : null}
      </div>
      {revealed ? (
        <div className="flex justify-end gap-2">
          <Button type="button" onClick={next}>
            {progress + 1 >= QUESTION_COUNT ? "Finish" : "Next question"}
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {question.options.map((opt) => (
            <Button
              key={opt}
              type="button"
              variant="outline"
              onClick={() => void submit(opt)}
              disabled={loading}
              className="h-12 text-sm"
            >
              {opt}
            </Button>
          ))}
        </div>
      )}
      <div className="flex h-1.5 overflow-hidden rounded-full bg-white/[0.04]">
        <div
          className="bg-primary transition-all"
          style={{ width: `${(progress / QUESTION_COUNT) * 100}%` }}
        />
      </div>
    </div>
  );
}

export function CheckIcon() {
  return <Check className="h-3.5 w-3.5" aria-hidden />;
}

export function XIcon() {
  return <X className="h-3.5 w-3.5" aria-hidden />;
}
