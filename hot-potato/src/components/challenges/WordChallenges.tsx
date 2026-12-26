'use client';

import { useState } from 'react';

import { Prompt, SubHint, choiceButtonClass, type ChallengeViewProps } from './shared';
import { Badge } from '@/components/ui/badge';
import type {
  CategoryImposterChallenge,
  LetterCountChallenge,
  NoToneTrapChallenge,
  PairMatchChallenge,
  RapidTrueFalseChallenge,
} from '@/lib/types';
import { cn } from '@/lib/utils';

/* 26. rapid_true_false ----------------------------------------------- */

export function RapidTrueFalseView({ data, onPass, onWrong }: ChallengeViewProps<RapidTrueFalseChallenge>) {
  const [missed, setMissed] = useState<boolean | null>(null);
  const [showExplain, setShowExplain] = useState(false);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border-2 border-[#ff9a3d]/30 bg-[#0d1230]/85 px-4 py-5 text-center">
        <p className="font-display text-xl leading-snug font-extrabold text-foreground sm:text-2xl">{data.statement}</p>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => {
            if (data.correct) {
              onPass();
            } else {
              setMissed(true);
              setShowExplain(true);
              onWrong();
              window.setTimeout(() => setMissed(null), 360);
            }
          }}
          className={cn(
            'flex h-16 min-h-12 items-center justify-center gap-2 rounded-2xl border-2 border-emerald-300/50 bg-gradient-to-b from-emerald-400 to-emerald-600 text-xl font-extrabold text-emerald-950 shadow-[0_5px_0_0_#14532d] transition hover:brightness-105 active:translate-y-[2px] active:shadow-none',
            missed === true && 'ring-4 ring-red-400/70 brightness-90',
          )}
        >
          ✅ ĐÚNG
        </button>
        <button
          type="button"
          onClick={() => {
            if (!data.correct) {
              onPass();
            } else {
              setMissed(false);
              setShowExplain(true);
              onWrong();
              window.setTimeout(() => setMissed(null), 360);
            }
          }}
          className={cn(
            'flex h-16 min-h-12 items-center justify-center gap-2 rounded-2xl border-2 border-red-300/50 bg-gradient-to-b from-red-400 to-red-600 text-xl font-extrabold text-white shadow-[0_5px_0_0_#7f1d1d] transition hover:brightness-105 active:translate-y-[2px] active:shadow-none',
            missed === false && 'ring-4 ring-white/70 brightness-90',
          )}
        >
          ❌ SAI
        </button>
      </div>
      {showExplain && (
        <div className="animate-pop rounded-xl border border-[#ffd23f]/30 bg-[#ffd23f]/10 px-3 py-2 text-center text-xs font-bold text-[#ffe27a]">
          💡 {data.explain}
        </div>
      )}
      <SubHint>Đúng hay Sai — chọn liều đi, bom không chờ đâu!</SubHint>
    </div>
  );
}

/* 27. pair_match ----------------------------------------------------- */

export function PairMatchView({ data, onPass, onWrong }: ChallengeViewProps<PairMatchChallenge>) {
  const [wrongIndex, setWrongIndex] = useState<number | null>(null);

  return (
    <div className="space-y-4">
      <Prompt>Cái gì đi cùng với nhau cho chuẩn bài?</Prompt>
      <div className="flex items-center justify-center gap-3">
        <span className="rounded-2xl border-2 border-[#ff9a3d]/45 bg-[#ff7a1a]/15 px-5 py-3 text-2xl font-extrabold text-[#ffd9b0] shadow-ember">
          {data.prompt}
        </span>
        <span className="text-2xl font-extrabold text-muted-foreground">+</span>
        <span className="grid h-11 w-16 place-items-center rounded-2xl border-2 border-dashed border-white/25 text-2xl font-extrabold text-muted-foreground">
          ?
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {data.choices.map((choice, index) => (
          <button
            key={choice}
            type="button"
            onClick={() => {
              if (index === data.correctIndex) {
                onPass();
              } else {
                setWrongIndex(index);
                onWrong();
                window.setTimeout(() => setWrongIndex((current) => (current === index ? null : current)), 360);
              }
            }}
            className={cn(
              choiceButtonClass,
              'min-h-14 py-3 text-base sm:text-lg',
              wrongIndex === index && 'border-red-400/80 bg-red-500/20 text-red-100',
            )}
          >
            {choice}
          </button>
        ))}
      </div>
    </div>
  );
}

/* 28. no_tone_trap --------------------------------------------------- */

export function NoToneTrapView({ data, onPass, onWrong }: ChallengeViewProps<NoToneTrapChallenge>) {
  const [wrongIndex, setWrongIndex] = useState<number | null>(null);

  return (
    <div className="space-y-3.5">
      <Prompt>Dòng chữ không dấu này là gì?</Prompt>
      <div className="rounded-2xl border-2 border-dashed border-[#ffd23f]/40 bg-[#0b102c]/85 px-4 py-4 text-center">
        <p className="font-arcade text-3xl leading-none font-extrabold tracking-[0.16em] text-[#ffe27a] text-glow-gold sm:text-4xl">
          {data.raw}
        </p>
      </div>
      <div className="flex items-start gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5">
        <span className="text-base leading-none" aria-hidden="true">
          💡
        </span>
        <p className="text-xs leading-snug font-bold text-muted-foreground">{data.hint}</p>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {data.choices.map((choice, index) => (
          <button
            key={choice}
            type="button"
            onClick={() => {
              if (index === data.correctIndex) {
                onPass();
              } else {
                setWrongIndex(index);
                onWrong();
                window.setTimeout(() => setWrongIndex((current) => (current === index ? null : current)), 360);
              }
            }}
            className={cn(
              choiceButtonClass,
              'min-h-14 py-3 text-base',
              wrongIndex === index && 'border-red-400/80 bg-red-500/20 text-red-100',
            )}
          >
            {choice}
          </button>
        ))}
      </div>
    </div>
  );
}

/* 29. category_imposter ---------------------------------------------- */

export function CategoryImposterView({ data, onPass, onWrong }: ChallengeViewProps<CategoryImposterChallenge>) {
  const [wrongIndex, setWrongIndex] = useState<number | null>(null);
  const [showExplain, setShowExplain] = useState(false);

  return (
    <div className="space-y-3.5">
      <Prompt>Ba cái cùng phe — một kẻ khác loại. Chỉ ra kẻ khác loại!</Prompt>
      <div className="grid grid-cols-2 gap-2.5">
        {data.items.map((item, index) => (
          <button
            key={`${item}-${index}`}
            type="button"
            onClick={() => {
              if (index === data.oddIndex) {
                onPass();
              } else {
                setWrongIndex(index);
                setShowExplain(true);
                onWrong();
                window.setTimeout(() => setWrongIndex((current) => (current === index ? null : current)), 360);
              }
            }}
            className={cn(
              choiceButtonClass,
              'min-h-16 py-3 text-base sm:text-lg',
              wrongIndex === index && 'border-red-400/80 bg-red-500/20 text-red-100',
            )}
          >
            {item}
          </button>
        ))}
      </div>
      {showExplain && (
        <div className="animate-pop rounded-xl border border-[#ffd23f]/30 bg-[#ffd23f]/10 px-3 py-2 text-center text-xs font-bold text-[#ffe27a]">
          💡 {data.explain}
        </div>
      )}
      <SubHint>Tìm “kẻ đột nhập” không thuộc nhóm còn lại!</SubHint>
    </div>
  );
}

/* 30. letter_count --------------------------------------------------- */

export function LetterCountView({ data, onPass, onWrong }: ChallengeViewProps<LetterCountChallenge>) {
  const [wrongIndex, setWrongIndex] = useState<number | null>(null);

  return (
    <div className="space-y-3.5">
      <div className="rounded-2xl border-2 border-dashed border-[#ff9a3d]/35 bg-[#0b102c]/85 px-4 py-4 text-center">
        <p className="font-display text-xl leading-snug font-extrabold text-foreground sm:text-2xl">{data.phrase}</p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Badge variant="gold" className="px-3 py-1.5 text-sm tracking-normal normal-case">
          Đếm chữ:{' '}
          <span className="font-arcade text-xl leading-none text-[#ffe27a]">{data.letter}</span>
        </Badge>
        <span className="text-[11px] font-bold text-muted-foreground">{data.note}</span>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {data.choices.map((count, index) => (
          <button
            key={count}
            type="button"
            onClick={() => {
              if (index === data.correctIndex) {
                onPass();
              } else {
                setWrongIndex(index);
                onWrong();
                window.setTimeout(() => setWrongIndex((current) => (current === index ? null : current)), 360);
              }
            }}
            className={cn(
              choiceButtonClass,
              'h-13 text-2xl',
              wrongIndex === index && 'border-red-400/80 bg-red-500/20 text-red-100',
            )}
          >
            {count}
          </button>
        ))}
      </div>
      <SubHint>Đếm kỹ từng chữ một — đừng để dấu tiếng Việt đánh lừa!</SubHint>
    </div>
  );
}
