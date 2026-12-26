'use client';

import { Eye, Flame, Lock } from 'lucide-react';

import {
  EmojiCountView,
  FakeMathView,
  MathView,
  NumberOrderView,
  OddEmojiView,
  ReverseInstructionView,
  RunawayButtonView,
  StroopView,
  UnscrambleWordView,
  WireCutView,
} from '@/components/challenges/BrainChallenges';
import {
  AlarmSnoozeView,
  ChargeBatteryView,
  CleanMudView,
  ForcedRpsView,
  TargetPassView,
} from '@/components/challenges/ChaosChallenges';
import {
  FlashMemoryView,
  MissingItemView,
  QuickMazeView,
  ShadowMatchView,
  UpsideDownReadView,
} from '@/components/challenges/MemoryChallenges';
import {
  HoldButtonView,
  PanicSliderView,
  QuickTypingView,
  RapidTapView,
  ScratchRevealView,
} from '@/components/challenges/TapChallenges';
import {
  PumpBalloonView,
  SteadyTiltView,
  StopTheBarView,
  VaultDialView,
  WhackABugView,
} from '@/components/challenges/TimingChallenges';
import {
  CategoryImposterView,
  LetterCountView,
  NoToneTrapView,
  PairMatchView,
  RapidTrueFalseView,
} from '@/components/challenges/WordChallenges';
import { Badge } from '@/components/ui/badge';
import { CHALLENGE_CATALOG } from '@/lib/challenges';
import type { ChallengeData, ChallengeInstance, Player } from '@/lib/types';
import { cn } from '@/lib/utils';

export interface ChallengeCardProps {
  challenge: ChallengeInstance;
  players: Player[];
  holderId: string;
  holderName: string;
  /** True when the local user is allowed to interact (online holder, or local mode). */
  interactive: boolean;
  isLocal: boolean;
  onPass: (extra?: { targetId?: string }) => void;
  onWrong: () => void;
}

function renderChallenge(
  data: ChallengeData,
  players: Player[],
  holderId: string,
  onPass: ChallengeCardProps['onPass'],
  onWrong: ChallengeCardProps['onWrong'],
) {
  switch (data.type) {
    case 'math':
      return <MathView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'stroop':
      return <StroopView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'reverse_instruction':
      return (
        <ReverseInstructionView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />
      );
    case 'fake_math':
      return <FakeMathView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'runaway_button':
      return <RunawayButtonView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'emoji_count':
      return <EmojiCountView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'odd_emoji':
      return <OddEmojiView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'wire_cut':
      return <WireCutView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'number_order':
      return <NumberOrderView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'unscramble_word':
      return <UnscrambleWordView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'rapid_tap':
      return <RapidTapView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'panic_slider':
      return <PanicSliderView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'hold_button':
      return <HoldButtonView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'scratch_reveal':
      return <ScratchRevealView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'quick_typing':
      return <QuickTypingView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'stop_the_bar':
      return <StopTheBarView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'pump_balloon':
      return <PumpBalloonView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'whack_a_bug':
      return <WhackABugView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'vault_dial':
      return <VaultDialView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'steady_tilt':
      return <SteadyTiltView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'flash_memory':
      return <FlashMemoryView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'missing_item':
      return <MissingItemView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'quick_maze':
      return <QuickMazeView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'upside_down_read':
      return <UpsideDownReadView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'shadow_match':
      return <ShadowMatchView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'rapid_true_false':
      return <RapidTrueFalseView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'pair_match':
      return <PairMatchView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'no_tone_trap':
      return <NoToneTrapView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'category_imposter':
      return <CategoryImposterView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'letter_count':
      return <LetterCountView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'forced_rps':
      return <ForcedRpsView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'alarm_snooze':
      return <AlarmSnoozeView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'charge_battery':
      return <ChargeBatteryView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'target_pass':
      return <TargetPassView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
    case 'clean_mud':
      return <CleanMudView data={data} players={players} holderId={holderId} onPass={onPass} onWrong={onWrong} />;
  }
}

export function ChallengeCard({
  challenge,
  players,
  holderId,
  holderName,
  interactive,
  isLocal,
  onPass,
  onWrong,
}: ChallengeCardProps) {
  const meta = CHALLENGE_CATALOG[challenge.type];

  return (
    <div className="spotlight-card relative w-full overflow-hidden rounded-3xl border border-white/10 p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="ember" className="px-2.5 py-1 text-[10px] tracking-wider">
            Nhóm {meta.group} · {meta.groupName}
          </Badge>
          <Badge variant={meta.difficulty === 'easy' ? 'mint' : 'violet'} className="px-2.5 py-1 text-[10px]">
            {meta.difficulty === 'easy' ? 'Dễ' : 'Siêu lầy'}
          </Badge>
        </div>
        <div
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-extrabold',
            interactive
              ? 'border-[#ff7a1a]/50 bg-[#ff7a1a]/15 text-[#ffbe7d]'
              : 'border-white/12 bg-white/5 text-muted-foreground',
          )}
        >
          {interactive ? (
            <>
              <Flame className="size-3.5" /> {isLocal ? `Lượt của ${holderName}!` : 'Bạn đang giữ bom!'}
            </>
          ) : (
            <>
              <Lock className="size-3.5" /> Chỉ {holderName} được bấm
            </>
          )}
        </div>
      </div>

      <div className="mb-3 text-center">
        <h2 className="font-display text-2xl leading-tight font-extrabold text-foreground sm:text-[1.7rem]">
          {meta.name}
        </h2>
      </div>

      <div
        inert={!interactive ? true : undefined}
        aria-disabled={!interactive}
        className={cn('transition', !interactive && 'pointer-events-none opacity-75 select-none')}
      >
        {renderChallenge(challenge.data, players, holderId, onPass, onWrong)}
      </div>

      {!interactive && (
        <div className="mt-3 flex items-center justify-center gap-2 rounded-2xl border border-dashed border-white/15 bg-black/25 px-3 py-2 text-center text-xs font-bold text-muted-foreground">
          <Eye className="size-3.5 shrink-0" />
          Cả phòng đang cổ vũ {holderName} — ai giữ bom mới bấm được nha!
        </div>
      )}
    </div>
  );
}
