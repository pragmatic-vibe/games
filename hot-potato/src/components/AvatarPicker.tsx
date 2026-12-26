'use client';

import { useState } from 'react';
import { Pencil } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { AVATARS } from '@/lib/types';
import { cn } from '@/lib/utils';

interface AvatarPickerProps {
  value: string;
  onChange: (avatar: string) => void;
  name?: string;
  className?: string;
}

export function AvatarPicker({ value, onChange, name, className }: AvatarPickerProps) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label={name ? `Đổi avatar cho ${name}` : 'Chọn avatar'}
          className={cn(
            'group relative grid size-16 shrink-0 place-items-center rounded-2xl border-2 border-[#3f4a8a] bg-[#0d1230] text-4xl shadow-[0_4px_0_0_#232a5a] transition hover:-translate-y-0.5 hover:border-[#ff9a3d] focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:outline-none active:translate-y-0.5 active:shadow-none',
            className,
          )}
        >
          <span aria-hidden="true">{value}</span>
          <span className="absolute -right-2 -bottom-2 grid size-6 place-items-center rounded-full border-2 border-[#141a3c] bg-[#ff7a1a] text-[#250d02] shadow-sm transition group-hover:scale-110">
            <Pencil className="size-3" />
          </span>
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-md sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Chọn avatar nào!</DialogTitle>
          <DialogDescription>Chọn một emoji hợp với “chất” của bạn trong phòng.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-4 gap-2.5 px-6 pt-4 pb-6">
          {AVATARS.map((avatar) => {
            const selected = avatar === value;
            return (
              <Button
                key={avatar}
                type="button"
                variant={selected ? 'accent' : 'outline'}
                onClick={() => {
                  onChange(avatar);
                  setOpen(false);
                }}
                aria-label={`Chọn avatar ${avatar}`}
                aria-pressed={selected}
                className={cn(
                  'h-16 min-h-16 rounded-2xl p-0 text-3xl',
                  selected ? 'scale-105' : 'border-white/10 bg-white/5 hover:border-[#ff9a3d]/60',
                )}
              >
                <span aria-hidden="true">{avatar}</span>
              </Button>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
