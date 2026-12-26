'use client';

import { SmilePlus } from 'lucide-react';

import { Card } from '@/components/ui/card';
import { cn } from '@/core/utils';

const REACTION_PRESETS: Array<{ emoji: string; text: string }> = [
  { emoji: '😂', text: 'Cười xỉu' },
  { emoji: '🔥', text: 'Cháy quá!' },
  { emoji: '👏', text: 'Hay lắm!' },
  { emoji: '🤯', text: 'Ảo ma!' },
  { emoji: '😱', text: 'Trời ơi!' },
  { emoji: '🤔', text: 'Suy nghĩ...' },
  { emoji: '💪', text: 'Cố lên!' },
  { emoji: '🍵', text: 'Từ từ uống nước' },
];

interface QuickReactionsProps {
  onReact: (emoji: string, text: string) => void;
  className?: string;
}

export function QuickReactions({ onReact, className }: QuickReactionsProps) {
  return (
    <Card className={cn('shrink-0 border-[#e6dfd2]', className)}>
      <div className="px-3.5 py-2.5">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-extrabold text-foreground">
            <SmilePlus className="size-3.5 text-primary" />
            Reaction nhanh
          </span>
          <span className="text-[10px] font-medium text-muted-foreground">Ai cũng thả được · kể cả khán giả</span>
        </div>
        <div className="grid grid-cols-8 gap-1" role="group" aria-label="Reaction nhanh">
          {REACTION_PRESETS.map((preset) => (
            <button
              key={preset.emoji}
              type="button"
              onClick={() => onReact(preset.emoji, preset.text)}
              title={`${preset.emoji} ${preset.text}`}
              className="grid h-10 place-items-center rounded-xl border border-[#e4dccf] bg-white/60 text-lg leading-none transition hover:-translate-y-0.5 hover:border-primary/40 hover:bg-white focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none active:translate-y-0 active:scale-95"
              aria-label={`Gửi reaction ${preset.emoji} ${preset.text}`}
            >
              <span aria-hidden="true">{preset.emoji}</span>
            </button>
          ))}
        </div>
      </div>
    </Card>
  );
}
