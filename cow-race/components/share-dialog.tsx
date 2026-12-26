'use client';

import { Check, Copy, Link2, Sparkles, Users } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

interface ShareDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shareUrl: string;
  seed: number;
  copied: boolean;
  onCopy: () => void;
}

export function ShareDialog({ open, onOpenChange, shareUrl, seed, copied, onCopy }: ShareDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl sm:max-w-xl">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-[#d4efff] text-[#1b6fa8] shadow-[0_3px_0_#a6d5f2]">
              <Link2 className="size-5" />
            </span>
            <div>
              <DialogTitle>Link chia sẻ đường đua</DialogTitle>
              <DialogDescription className="mt-0.5">
                Gửi link này cho hội bạn — mở lên là thấy đúng danh sách, đúng chú bò và cùng kết quả với bạn!
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 px-6 pb-2">
          <div className="flex items-center gap-2 rounded-2xl border-2 border-[#ecd9b8] bg-[#fffaf0] px-3.5 py-2.5">
            <Sparkles className="size-4 shrink-0 text-[#d97706]" />
            <p className="text-xs font-bold leading-relaxed text-brand-brown-soft">
              Link đã kèm <span className="font-extrabold text-brand-brown">mã may mắn #{seed}</span> và toàn bộ danh sách.
              Ai mở cũng đua đúng một kịch bản — không sợ “bò nhà người ta chạy nhanh hơn”!
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-brand-brown">Đường link của bạn</span>
              <Badge variant="sky" className="normal-case tracking-normal">
                <Users className="size-3" /> Cùng đua, cùng vui
              </Badge>
            </div>
            <div className="flex gap-2">
              <Input
                readOnly
                value={shareUrl}
                onFocus={(event) => event.currentTarget.select()}
                className="h-11 flex-1 font-mono text-[11.5px] font-semibold"
                aria-label="Đường link chia sẻ"
              />
              <Button type="button" variant={copied ? 'default' : 'accent'} onClick={onCopy} className="h-11 shrink-0 px-4">
                {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                {copied ? 'Đã chép' : 'Sao chép link'}
              </Button>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="sm:min-w-28">
            Đóng
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
