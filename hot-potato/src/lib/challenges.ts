import {
  CHALLENGE_IDS,
  type AlarmSnoozeChallenge,
  type CategoryImposterChallenge,
  type ChallengeData,
  type ChallengeDifficulty,
  type ChallengeGroupId,
  type ChallengeInstance,
  type ChallengeMode,
  type ChallengeType,
  type ChargeBatteryChallenge,
  type CleanMudChallenge,
  type ColorKey,
  type EmojiCountChallenge,
  type FakeMathChallenge,
  type FlashMemoryChallenge,
  type ForcedRpsChallenge,
  type HoldButtonChallenge,
  type LetterCountChallenge,
  type MathChallenge,
  type MissingItemChallenge,
  type NoToneTrapChallenge,
  type NumberOrderChallenge,
  type OddEmojiChallenge,
  type PairMatchChallenge,
  type PanicSliderChallenge,
  type PumpBalloonChallenge,
  type QuickMazeChallenge,
  type QuickTypingChallenge,
  type RapidTapChallenge,
  type RapidTrueFalseChallenge,
  type ReverseInstructionChallenge,
  type RpsMove,
  type RunawayButtonChallenge,
  type ScratchRevealChallenge,
  type ShadowMatchChallenge,
  type SteadyTiltChallenge,
  type StopTheBarChallenge,
  type StroopChallenge,
  type TargetPassChallenge,
  type ToneKey,
  type UnscrambleWordChallenge,
  type UpsideDownReadChallenge,
  type VaultDialChallenge,
  type WhackABugChallenge,
  type WireColor,
  type WireCutChallenge,
} from './types';

type Rng = () => number;

/* ------------------------------------------------------------------ */
/* Small RNG helpers                                                   */
/* ------------------------------------------------------------------ */

function randInt(rng: Rng, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function pick<T>(rng: Rng, list: readonly T[]): T {
  return list[Math.floor(rng() * list.length)];
}

export function shuffleWithRng<T>(rng: Rng, list: readonly T[]): T[] {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function pickDistinct<T>(rng: Rng, list: readonly T[], count: number, exclude: readonly T[] = []): T[] {
  const pool = list.filter((item) => !exclude.includes(item));
  return shuffleWithRng(rng, pool).slice(0, count);
}

function buildChoices<T>(rng: Rng, correct: T, distractors: readonly T[]): { choices: T[]; correctIndex: number } {
  const choices = shuffleWithRng(rng, [correct, ...distractors]);
  return { choices, correctIndex: choices.indexOf(correct) };
}

export function stripDiacritics(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

/* ------------------------------------------------------------------ */
/* Shared display metadata (used by the UI)                            */
/* ------------------------------------------------------------------ */

export const COLOR_META: Record<ColorKey, { label: string; hex: string; text: string }> = {
  red: { label: 'ĐỎ', hex: '#ef4444', text: '#ffffff' },
  blue: { label: 'XANH DƯƠNG', hex: '#3b82f6', text: '#ffffff' },
  green: { label: 'XANH LÁ', hex: '#22c55e', text: '#052e16' },
  yellow: { label: 'VÀNG', hex: '#facc15', text: '#422006' },
  purple: { label: 'TÍM', hex: '#a855f7', text: '#ffffff' },
  pink: { label: 'HỒNG', hex: '#ec4899', text: '#ffffff' },
  orange: { label: 'CAM', hex: '#f97316', text: '#ffffff' },
  white: { label: 'TRẮNG', hex: '#f8fafc', text: '#0f172a' },
  black: { label: 'ĐEN', hex: '#111827', text: '#ffffff' },
};

export const WIRE_META: Record<WireColor, { label: string; hex: string }> = {
  red: { label: 'ĐỎ', hex: '#ef4444' },
  blue: { label: 'XANH DƯƠNG', hex: '#3b82f6' },
  yellow: { label: 'VÀNG', hex: '#facc15' },
};

export const RPS_META: Record<RpsMove, { label: string; emoji: string; beats: RpsMove }> = {
  rock: { label: 'BÚA', emoji: '🪨', beats: 'scissors' },
  paper: { label: 'BAO', emoji: '📄', beats: 'rock' },
  scissors: { label: 'KÉO', emoji: '✂️', beats: 'paper' },
};

export const TONE_STYLES: Record<ToneKey, string> = {
  red: 'bg-red-500 hover:bg-red-400 text-white border-red-300',
  blue: 'bg-blue-500 hover:bg-blue-400 text-white border-blue-300',
  green: 'bg-green-500 hover:bg-green-400 text-emerald-950 border-green-300',
  yellow: 'bg-yellow-400 hover:bg-yellow-300 text-yellow-950 border-yellow-200',
  purple: 'bg-purple-500 hover:bg-purple-400 text-white border-purple-300',
  orange: 'bg-orange-500 hover:bg-orange-400 text-white border-orange-300',
};

/* ------------------------------------------------------------------ */
/* Catalog                                                             */
/* ------------------------------------------------------------------ */

export interface ChallengeMeta {
  type: ChallengeType;
  name: string;
  group: ChallengeGroupId;
  groupName: string;
  difficulty: ChallengeDifficulty;
}

export const GROUP_NAMES: Record<ChallengeGroupId, string> = {
  A: 'Não bộ & Phản xạ',
  B: 'Bấm & Chạm',
  C: 'Khéo tay & Canh giờ',
  D: 'Trí nhớ & Mắt soi',
  E: 'Chữ nghĩa & Kiến thức',
  F: 'Hỗn loạn xã hội',
};

const CATALOG_ROWS: Array<[ChallengeType, string, ChallengeGroupId, ChallengeDifficulty]> = [
  ['math', 'Toán tốc độ', 'A', 'easy'],
  ['stroop', 'Bẫy màu sắc', 'A', 'easy'],
  ['reverse_instruction', 'Đọc kỹ nha!', 'A', 'wild'],
  ['fake_math', 'Câu đố lừa tình', 'A', 'easy'],
  ['runaway_button', 'Nút chạy trốn', 'A', 'wild'],
  ['emoji_count', 'Đếm emoji', 'A', 'easy'],
  ['odd_emoji', 'Kẻ giả mạo', 'A', 'easy'],
  ['wire_cut', 'Cắt dây an toàn', 'A', 'easy'],
  ['number_order', 'Xếp số nhanh', 'A', 'easy'],
  ['unscramble_word', 'Ghép chữ', 'A', 'easy'],
  ['rapid_tap', 'Đập bom liên hoàn', 'B', 'easy'],
  ['panic_slider', 'Thanh trượt hoảng loạn', 'B', 'easy'],
  ['hold_button', 'Giữ vững tay', 'B', 'easy'],
  ['scratch_reveal', 'Cào lớp băng', 'B', 'wild'],
  ['quick_typing', 'Gõ phím thần tốc', 'B', 'wild'],
  ['stop_the_bar', 'Dừng đúng lúc', 'C', 'easy'],
  ['pump_balloon', 'Bơm bóng bay', 'C', 'wild'],
  ['whack_a_bug', 'Đập côn trùng', 'C', 'wild'],
  ['vault_dial', 'Khóa số xoay xở', 'C', 'wild'],
  ['steady_tilt', 'Giữ trứng thăng bằng', 'C', 'wild'],
  ['flash_memory', 'Nhớ 4 số', 'D', 'easy'],
  ['missing_item', 'Cái gì biến mất?', 'D', 'easy'],
  ['quick_maze', 'Mê cung chớp nhoáng', 'D', 'wild'],
  ['upside_down_read', 'Đọc ngược', 'D', 'easy'],
  ['shadow_match', 'Bóng đen bí ẩn', 'D', 'easy'],
  ['rapid_true_false', 'Đúng hay Sai?', 'E', 'easy'],
  ['pair_match', 'Ghép cặp chuẩn', 'E', 'easy'],
  ['no_tone_trap', 'Bẫy không dấu', 'E', 'easy'],
  ['category_imposter', 'Kẻ khác loại', 'E', 'easy'],
  ['letter_count', 'Đếm chữ cái', 'E', 'easy'],
  ['forced_rps', 'Oẳn tù tì ngược', 'F', 'wild'],
  ['alarm_snooze', 'Tắt báo thức', 'F', 'wild'],
  ['charge_battery', 'Sạc pin gấp', 'F', 'wild'],
  ['target_pass', 'Ném thẳng mục tiêu', 'F', 'wild'],
  ['clean_mud', 'Lau sạch bùn', 'F', 'wild'],
];

export const CHALLENGE_CATALOG = Object.fromEntries(
  CATALOG_ROWS.map(([type, name, group, difficulty]) => [
    type,
    { type, name, group, groupName: GROUP_NAMES[group], difficulty } satisfies ChallengeMeta,
  ]),
) as Record<ChallengeType, ChallengeMeta>;

export function challengePool(mode: ChallengeMode): ChallengeType[] {
  if (mode === 'easy') return CHALLENGE_IDS.filter((id) => CHALLENGE_CATALOG[id].difficulty === 'easy');
  if (mode === 'wild') return CHALLENGE_IDS.filter((id) => CHALLENGE_CATALOG[id].difficulty === 'wild');
  return [...CHALLENGE_IDS];
}

/* ------------------------------------------------------------------ */
/* Data pools (15–25 items for trivia / word / emoji challenges)       */
/* ------------------------------------------------------------------ */

export const REVERSE_POOL: Array<{
  mainText: string;
  finePrint: string;
  options: { label: string; tone: ToneKey }[];
  correctLabel: string;
}> = [
  {
    mainText: 'ĐỪNG bấm nút ĐỎ!',
    finePrint: '…mà thật ra hãy bấm nút XANH LÁ nhé 😉',
    options: [
      { label: 'ĐỎ', tone: 'red' },
      { label: 'XANH LÁ', tone: 'green' },
      { label: 'VÀNG', tone: 'yellow' },
      { label: 'TÍM', tone: 'purple' },
    ],
    correctLabel: 'XANH LÁ',
  },
  {
    mainText: 'TUYỆT ĐỐI không bấm VÀNG!',
    finePrint: 'Nếu đã đọc tới đây, bấm XANH DƯƠNG giùm cái 🙏',
    options: [
      { label: 'VÀNG', tone: 'yellow' },
      { label: 'XANH DƯƠNG', tone: 'blue' },
      { label: 'ĐỎ', tone: 'red' },
      { label: 'CAM', tone: 'orange' },
    ],
    correctLabel: 'XANH DƯƠNG',
  },
  {
    mainText: 'Bấm nút XANH DƯƠNG ngay!',
    finePrint: 'Lêu lêu, đùa thôi — bấm nút ĐỎ mới đúng 😜',
    options: [
      { label: 'XANH DƯƠNG', tone: 'blue' },
      { label: 'ĐỎ', tone: 'red' },
      { label: 'VÀNG', tone: 'yellow' },
      { label: 'XANH LÁ', tone: 'green' },
    ],
    correctLabel: 'ĐỎ',
  },
  {
    mainText: 'Ai bấm TÍM là thua!',
    finePrint: 'Nhưng bấm CAM thì được tha — bấm CAM đi!',
    options: [
      { label: 'TÍM', tone: 'purple' },
      { label: 'CAM', tone: 'orange' },
      { label: 'ĐỎ', tone: 'red' },
      { label: 'XANH LÁ', tone: 'green' },
    ],
    correctLabel: 'CAM',
  },
  {
    mainText: 'Chỉ bấm nút màu TRẮNG!',
    finePrint: '…trừ khi bạn thấy dòng chữ nhỏ này: hãy bấm ĐEN.',
    options: [
      { label: 'TRẮNG', tone: 'blue' },
      { label: 'ĐEN', tone: 'purple' },
      { label: 'ĐỎ', tone: 'red' },
      { label: 'XANH DƯƠNG', tone: 'blue' },
    ],
    correctLabel: 'ĐEN',
  },
  {
    mainText: 'Nhắm mắt bấm bừa nút HỒNG!',
    finePrint: 'Mở mắt ra đi — đáp án đúng là VÀNG cơ 😌',
    options: [
      { label: 'HỒNG', tone: 'purple' },
      { label: 'VÀNG', tone: 'yellow' },
      { label: 'XANH LÁ', tone: 'green' },
      { label: 'TÍM', tone: 'purple' },
    ],
    correctLabel: 'VÀNG',
  },
  {
    mainText: 'Đừng bao giờ bấm nút CAM!',
    finePrint: 'Bấm nút XANH LÁ đi, tin tui đi mà 🥺',
    options: [
      { label: 'CAM', tone: 'orange' },
      { label: 'XANH LÁ', tone: 'green' },
      { label: 'ĐỎ', tone: 'red' },
      { label: 'HỒNG', tone: 'purple' },
    ],
    correctLabel: 'XANH LÁ',
  },
  {
    mainText: 'Nút ĐỎ là nút may mắn — bấm đi!',
    finePrint: 'May mắn rước họa đó — bấm TÍM mới chuẩn bài 😎',
    options: [
      { label: 'ĐỎ', tone: 'red' },
      { label: 'TÍM', tone: 'purple' },
      { label: 'VÀNG', tone: 'yellow' },
      { label: 'XANH DƯƠNG', tone: 'blue' },
    ],
    correctLabel: 'TÍM',
  },
  {
    mainText: 'Không được bấm nút VÀNG dù chỉ 1 lần!',
    finePrint: 'Thôi được rồi, ngoại lệ hôm nay: bấm VÀNG đi 😆',
    options: [
      { label: 'VÀNG', tone: 'yellow' },
      { label: 'ĐỎ', tone: 'red' },
      { label: 'XANH LÁ', tone: 'green' },
      { label: 'CAM', tone: 'orange' },
    ],
    correctLabel: 'VÀNG',
  },
  {
    mainText: 'Bấm nút XANH LÁ để nhận quà!',
    finePrint: 'Quà là… bấm nhầm rồi, đúng ra phải bấm HỒNG 😭',
    options: [
      { label: 'XANH LÁ', tone: 'green' },
      { label: 'HỒNG', tone: 'purple' },
      { label: 'TÍM', tone: 'purple' },
      { label: 'ĐỎ', tone: 'red' },
    ],
    correctLabel: 'HỒNG',
  },
  {
    mainText: 'Tuyệt đối cấm bấm ĐEN!',
    finePrint: 'Ai bấm TRẮNG sẽ được cứu — nhanh lên!',
    options: [
      { label: 'ĐEN', tone: 'purple' },
      { label: 'TRẮNG', tone: 'blue' },
      { label: 'CAM', tone: 'orange' },
      { label: 'XANH DƯƠNG', tone: 'blue' },
    ],
    correctLabel: 'TRẮNG',
  },
  {
    mainText: 'Bấm nút CAM cho nóng!',
    finePrint: 'Nóng quá cháy tay rồi — bấm XANH DƯƠNG cho mát nhé 🧊',
    options: [
      { label: 'CAM', tone: 'orange' },
      { label: 'XANH DƯƠNG', tone: 'blue' },
      { label: 'VÀNG', tone: 'yellow' },
      { label: 'ĐỎ', tone: 'red' },
    ],
    correctLabel: 'XANH DƯƠNG',
  },
  {
    mainText: 'Đừng bấm HỒNG, bấm TÍM cơ!',
    finePrint: 'Hình như tui viết ngược… đúng ra là bấm HỒNG đó 🤡',
    options: [
      { label: 'HỒNG', tone: 'purple' },
      { label: 'TÍM', tone: 'purple' },
      { label: 'XANH LÁ', tone: 'green' },
      { label: 'VÀNG', tone: 'yellow' },
    ],
    correctLabel: 'HỒNG',
  },
  {
    mainText: 'Chọn nút ĐỎ hoặc… thôi chọn gì cũng được!',
    finePrint: 'Bình tĩnh nào — thật ra bấm XANH LÁ mới sống sót 😇',
    options: [
      { label: 'ĐỎ', tone: 'red' },
      { label: 'XANH LÁ', tone: 'green' },
      { label: 'ĐEN', tone: 'purple' },
      { label: 'CAM', tone: 'orange' },
    ],
    correctLabel: 'XANH LÁ',
  },
  {
    mainText: 'Bấm nút VÀNG là đúng nhất!',
    finePrint: 'Sai bét! Đáp án thật sự là XANH DƯƠNG nha 😏',
    options: [
      { label: 'VÀNG', tone: 'yellow' },
      { label: 'XANH DƯƠNG', tone: 'blue' },
      { label: 'ĐỎ', tone: 'red' },
      { label: 'TÍM', tone: 'purple' },
    ],
    correctLabel: 'XANH DƯƠNG',
  },
];

export const FAKE_MATH_POOL: Array<{
  question: string;
  choices: string[];
  correct: string;
  explain: string;
}> = [
  { question: '1kg bông gòn và 1kg sắt, cái nào nặng hơn?', choices: ['Bông gòn', 'Sắt', 'Bằng nhau', 'Tùy trời'], correct: 'Bằng nhau', explain: 'Cùng 1kg thì nặng bằng nhau — bẫy kinh điển!' },
  { question: 'Trong hộp có 3 quả táo. Bạn lấy ra 2 quả, hỏi bạn đang giữ mấy quả?', choices: ['1 quả', '2 quả', '3 quả', '0 quả'], correct: '2 quả', explain: 'Bạn lấy ra 2 quả thì bạn đang giữ 2 quả!' },
  { question: 'Một bàn tay có 5 ngón. Hỏi 10 bàn tay có bao nhiêu ngón?', choices: ['40', '45', '50', '100'], correct: '50', explain: '10 × 5 = 50 ngón!' },
  { question: 'Một cây gậy có 2 đầu. Hỏi 2 cây gậy có mấy đầu?', choices: ['2', '3', '4', '5'], correct: '4', explain: '2 × 2 = 4 đầu.' },
  { question: 'Tàu điện chạy về phía Bắc, gió thổi về phía Nam. Khói tàu bay hướng nào?', choices: ['Bắc', 'Nam', 'Đông', 'Không có khói'], correct: 'Không có khói', explain: 'Tàu điện làm gì có khói!' },
  { question: '1 + 1 × 0 = ?', choices: ['2', '0', '1', '3'], correct: '1', explain: 'Nhân chia trước, cộng trừ sau: 1 + 0 = 1!' },
  { question: 'Có 10 con chim trên cành, bắn trúng 1 con. Trên cành còn mấy con?', choices: ['9 con', '1 con', '0 con', '10 con'], correct: '0 con', explain: 'Chim sợ quá bay hết rồi!' },
  { question: '1 người may 1 cái áo mất 5 phút. 5 người cùng may 5 cái áo mất bao lâu?', choices: ['25 phút', '5 phút', '1 phút', '10 phút'], correct: '5 phút', explain: 'Mỗi người may 1 cái song song nên vẫn 5 phút!' },
  { question: 'Ốc sên bò lên cây cao 10m, ngày bò 3m, đêm tụt 2m. Mấy ngày tới đỉnh?', choices: ['10 ngày', '8 ngày', '7 ngày', '9 ngày'], correct: '8 ngày', explain: 'Ngày thứ 8 nó bò thêm 3m là chạm đỉnh luôn!' },
  { question: 'Cây có 5 cành, mỗi cành 5 nhánh, mỗi nhánh 5 quả. Hỏi có bao nhiêu quả?', choices: ['25', '75', '125', '100'], correct: '125', explain: '5 × 5 × 5 = 125 quả!' },
  { question: 'Bạn chạy đua và vượt qua người thứ 2. Bạn đang ở vị trí thứ mấy?', choices: ['Thứ 1', 'Thứ 2', 'Thứ 3', 'Thứ 4'], correct: 'Thứ 2', explain: 'Vượt người thứ 2 thì bạn chiếm luôn vị trí thứ 2!' },
  { question: 'Ông bố có 4 con trai, mỗi con trai có 1 em gái. Hỏi ông có bao nhiêu người con?', choices: ['4', '5', '8', '9'], correct: '5', explain: 'Cô em gái út dùng chung cho cả 4 anh trai!' },
  { question: 'Bác nông dân có 17 con cừu, trừ đi 9 con còn mấy con?', choices: ['8', '9', '7', '10'], correct: '8', explain: '17 − 9 = 8 con.' },
  { question: '2 người đào 1 cái hố mất 2 giờ. 4 người đào cùng cái hố đó mất bao lâu?', choices: ['1 giờ', '2 giờ', '4 giờ', '30 phút'], correct: '2 giờ', explain: 'Hố chỉ có 1 cái, đông người hơn cũng vậy thôi 😆' },
  { question: 'Nếu hôm qua là thứ Hai thì ngày mai là thứ mấy?', choices: ['Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Chủ Nhật'], correct: 'Thứ Tư', explain: 'Hôm qua thứ Hai → hôm nay thứ Ba → mai thứ Tư!' },
  { question: 'Vịt đi trước 2 con, đi sau 2 con, đi giữa 2 con. Hỏi có mấy con?', choices: ['3 con', '4 con', '5 con', '2 con'], correct: '3 con', explain: '3 con xếp hàng dọc là đủ hết!' },
  { question: 'Có 5 con bò và 12 con gà. Hỏi tổng cộng có bao nhiêu chân?', choices: ['40', '42', '44', '46'], correct: '44', explain: '5×4 + 12×2 = 20 + 24 = 44 chân!' },
  { question: 'Một con tem giá 500 đồng. Hỏi 1 tá tem giá bao nhiêu?', choices: ['5.000đ', '6.000đ', '5.500đ', '7.000đ'], correct: '6.000đ', explain: '1 tá = 12 con → 12 × 500 = 6.000đ!' },
];

export const RUNAWAY_POOL: Array<{ prompt: string; label: string; hint: string }> = [
  { prompt: 'Nút này hơi nhát gan — chạm thử xem!', label: 'TRUYỀN BOM!', hint: 'Nó né 2 lần rồi mới cho bấm đó 😏' },
  { prompt: 'Bắt lấy cái nút đang run lẩy bẩy này!', label: 'BẤM ĐÂY!', hint: 'Nhanh tay lên, nó chuẩn bị chạy tiếp kìa!' },
  { prompt: 'Có một cái nút sợ bạn đấy, thử chạm xem!', label: 'TÓM BOM!', hint: 'Đừng bỏ cuộc, lần 3 là bắt được!' },
  { prompt: 'Cái nút này trốn giỏi lắm — thử xem ai nhanh hơn!', label: 'NÉ ĐÂU!', hint: 'Kiên nhẫn nào, nó chỉ né 2 lần thôi.' },
  { prompt: 'Chạm vào nút để tống khứ quả bom này!', label: 'TỐNG ĐI!', hint: 'Nó sẽ nhảy 2 lần trước khi chịu yên.' },
  { prompt: 'Nút nhảy như châu chấu, thử bấm trúng xem!', label: 'ĐẬP BOM!', hint: 'Canh kỹ rồi chạm dứt khoát nhé!' },
  { prompt: 'Đuổi theo nút này 3 lần là thắng!', label: 'BẮT LẤY!', hint: 'Hai lần đầu nó né, lần ba bấm là xong!' },
  { prompt: 'Cái nút đang khiêu khích bạn kìa!', label: 'CHẠM THỬ!', hint: 'Nó trốn 2 lần, bạn kiên trì nhé!' },
  { prompt: 'Ai bảo nút dễ bấm? Thử đi rồi biết!', label: 'QUĂNG BOM!', hint: 'Đừng tức, cứ bấm lại lần nữa nào.' },
  { prompt: 'Bắt con bướm… à nhầm, bắt cái nút này!', label: 'BẮT BOM!', hint: 'Nó né 2 lần rồi đứng im cho bạn bấm.' },
  { prompt: 'Cái nút này chạy nhanh hơn bạn nghĩ đó!', label: 'TÓM NGAY!', hint: 'Chạm 3 lần là chắc chắn trúng!' },
  { prompt: 'Nút đang trốn sau màn hình — lôi nó ra!', label: 'LÔI RA!', hint: 'Nó chỉ né được 2 lần đầu thôi!' },
  { prompt: 'Thử vận may với cái nút hay lẩn trốn này!', label: 'CHỌP BOM!', hint: 'Bình tĩnh, lần 3 là trúng!' },
  { prompt: 'Nút này nhạy lắm — chạm nhẹ thôi cũng né!', label: 'ĐẨY ĐI!', hint: 'Cứ đuổi theo, nó hết đường trốn ngay.' },
  { prompt: 'Cái nút nhát cáy đang đợi bạn đó!', label: 'CHỐP LẤY!', hint: 'Hai lần né, lần ba là của bạn!' },
];

export const EMOJI_FAMILIES: Array<[string, string]> = [
  ['🍎', '🍏'],
  ['😀', '😃'],
  ['😄', '😁'],
  ['🍜', '🍲'],
  ['🐶', '🐺'],
  ['🐱', '🐯'],
  ['🌝', '🌕'],
  ['🍊', '🍋'],
  ['🐸', '🐢'],
  ['🌸', '🌺'],
  ['⭐', '🌟'],
  ['🐟', '🐠'],
  ['🍇', '🫐'],
  ['🥑', '🍐'],
  ['😎', '🤓'],
  ['🐝', '🪰'],
  ['🍉', '🍈'],
  ['🐧', '🐦'],
  ['😭', '😢'],
  ['🙂', '🙃'],
];

export const ODD_EMOJI_PAIRS: Array<[string, string]> = [
  ['😀', '😃'],
  ['😄', '😁'],
  ['🍜', '🍲'],
  ['🐶', '🐺'],
  ['🐱', '🐯'],
  ['🌝', '🌕'],
  ['🍎', '🍏'],
  ['🍊', '🍋'],
  ['🌸', '🌺'],
  ['⭐', '🌟'],
  ['🐟', '🐠'],
  ['🍇', '🫐'],
  ['😎', '🤓'],
  ['🐝', '🪰'],
  ['🍉', '🍈'],
  ['🐧', '🐦'],
  ['🥑', '🍐'],
  ['😭', '😢'],
  ['🙂', '🙃'],
  ['😬', '😁'],
];

export const WIRE_POOL: Array<{ riddle: string; safeColor: WireColor }> = [
  { riddle: 'Sợi dây màu của trái tim tan vỡ 💔 — cắt nó đi!', safeColor: 'red' },
  { riddle: 'Sợi dây màu bầu trời quang đãng không gợn mây ☁️', safeColor: 'blue' },
  { riddle: 'Sợi dây màu nắng sớm lung linh ☀️', safeColor: 'yellow' },
  { riddle: 'Sợi dây màu quả dâu tây chín mọng 🍓', safeColor: 'red' },
  { riddle: 'Sợi dây màu đại dương bao la 🌊', safeColor: 'blue' },
  { riddle: 'Sợi dây màu bông hoa hướng dương rực rỡ 🌻', safeColor: 'yellow' },
  { riddle: 'Sợi dây màu quả ớt cay xè 🌶️', safeColor: 'red' },
  { riddle: 'Sợi dây màu chú chim xanh biếc trên cành 🐦', safeColor: 'blue' },
  { riddle: 'Sợi dây màu quả chuối chín vàng 🍌', safeColor: 'yellow' },
  { riddle: 'Sợi dây màu đèn báo giao thông “DỪNG LẠI” 🛑', safeColor: 'red' },
  { riddle: 'Sợi dây màu nước biển mùa hè 🏖️', safeColor: 'blue' },
  { riddle: 'Sợi dây màu chú gà con lông vàng 🐥', safeColor: 'yellow' },
  { riddle: 'Sợi dây màu quả táo đỏ căng mọng 🍎', safeColor: 'red' },
  { riddle: 'Sợi dây màu viên ngọc xanh dương của biển cả 💎', safeColor: 'blue' },
  { riddle: 'Sợi dây màu bơ đậu phộng vàng óng 🥜', safeColor: 'yellow' },
  { riddle: 'Sợi dây màu máu anh hùng 🩸', safeColor: 'red' },
  { riddle: 'Sợi dây màu tảng băng xanh dương mát lạnh 🧊', safeColor: 'blue' },
  { riddle: 'Sợi dây màu vầng trăng khuyết vàng rực 🌙', safeColor: 'yellow' },
];

export const UNSCRAMBLE_POOL: Array<{ answer: string; hint: string }> = [
  { answer: 'BÁNH MÌ', hint: 'Món ăn sáng giòn rụm của người Việt' },
  { answer: 'TRÀ SỮA', hint: 'Thức uống trân châu giới trẻ mê tít' },
  { answer: 'MÌ TÔM', hint: 'Món cứu đói mùa cuối tháng' },
  { answer: 'PHỞ BÒ', hint: 'Món nước trứ danh Hà Nội' },
  { answer: 'BÚN CHẢ', hint: 'Đặc sản Hà Nội ăn kèm rau sống' },
  { answer: 'CƠM TẤM', hint: 'Đặc sản Sài Gòn với sườn nướng' },
  { answer: 'GỎI CUỐN', hint: 'Món cuốn tôm thịt chấm nước mắm' },
  { answer: 'BÁNH XÈO', hint: 'Món chiên giòn miền Tây' },
  { answer: 'TRÀ ĐÀO', hint: 'Thức uống thơm mát mùa hè' },
  { answer: 'HỦ TIẾU', hint: 'Món nước người Hoa ở Sài Gòn' },
  { answer: 'BÁNH CUỐN', hint: 'Món hấp mỏng tang chấm nước mắm' },
  { answer: 'XÔI GÀ', hint: 'Món nếp thơm ăn sáng' },
  { answer: 'CHÈ BA MÀU', hint: 'Món ngọt mát với đậu, thạch, nước cốt dừa' },
  { answer: 'BÚN BÒ HUẾ', hint: 'Món cay đậm đà xứ Huế' },
  { answer: 'CÀ PHÊ SỮA', hint: 'Thức uống tỉnh táo buổi sáng' },
  { answer: 'NƯỚC MÍA', hint: 'Thức uống ép từ cây ngọt mát' },
  { answer: 'BÁNH TRÁNG', hint: 'Món ăn vặt cuốn cùng sốt bơ' },
  { answer: 'ỐC HẤP', hint: 'Món hải sản hấp sả ngồi lai rai' },
  { answer: 'BÁNH BÒ', hint: 'Món bánh hấp ăn với nước cốt dừa' },
  { answer: 'KEM TRÀNG TIỀN', hint: 'Kem que Hà Nội trứ danh' },
];

export const RAPID_TAP_POOL: Array<{ label: string; prompt: string; emoji: string }> = [
  { label: 'ĐẬP BOM!', prompt: 'Đập liên tục 5 cái cho bom nguội bớt!', emoji: '💣' },
  { label: 'DẬP LỬA!', prompt: 'Dập lửa thật nhanh kẻo cháy tay!', emoji: '🔥' },
  { label: 'BẤM NHANH!', prompt: 'Bấm 5 phát thần tốc nào!', emoji: '⚡' },
  { label: 'ĐẤM BOM!', prompt: 'Đấm 5 cái thật lực để hất bom đi!', emoji: '👊' },
  { label: 'ĐẨY ĐI!', prompt: 'Đẩy bom 5 lần liền cho xa!', emoji: '👐' },
  { label: 'CỨU TÔI!', prompt: 'Bấm 5 lần cầu cứu nào!', emoji: '🆘' },
  { label: 'NHANH LÊN!', prompt: 'Nhanh tay 5 phát kẻo muộn!', emoji: '🏃' },
  { label: 'ĐẬP ĐẬP ĐẬP!', prompt: 'Đập 5 phát liên hoàn!', emoji: '🔨' },
  { label: 'TỐNG KHỎI TAY!', prompt: 'Tống quả bom này đi 5 phát!', emoji: '🏓' },
  { label: 'QUĂNG ĐI!', prompt: 'Quăng bom 5 lần liền nào!', emoji: '🤾' },
  { label: 'HẤT NÓ ĐI!', prompt: 'Hất bom 5 cái thật mạnh!', emoji: '💨' },
  { label: 'ĐÁNH BOM!', prompt: 'Đánh 5 đòn vào quả bom nóng!', emoji: '🥊' },
  { label: 'CHẠY THÔI!', prompt: 'Bấm 5 phát cho kịp chạy!', emoji: '🏃‍♂️' },
  { label: 'ĐẬP NÁT!', prompt: 'Đập 5 cái cho nó biết tay!', emoji: '💥' },
  { label: 'BÌNH TĨNH!', prompt: 'Hít thở rồi bấm 5 phát thật lực!', emoji: '😤' },
];

export const PANIC_SLIDER_PROMPTS = [
  'Kéo thanh vào vùng xanh rồi giữ yên 0,4 giây!',
  'Tìm đúng vùng xanh — đừng buông vội nha!',
  'Kéo chính xác vào ô xanh và giữ thật chắc!',
  'Canh thanh trượt vào giữa vùng xanh rồi giữ yên!',
  'Vùng xanh là cửa sống — kéo vào và giữ 0,4 giây!',
  'Đừng run tay, kéo thanh vào vùng xanh nhé!',
  'Kéo nhanh mà chuẩn — giữ trong vùng xanh 0,4 giây!',
  'Thanh trượt đang chờ bạn trong vùng xanh kìa!',
];

export const HOLD_BUTTON_POOL: Array<{ label: string; prompt: string }> = [
  { label: 'GIỮ ĐỂ TẮT NGÒI', prompt: 'Giữ chặt 1,8 giây để dập tắt ngòi bom!' },
  { label: 'GIỮ CHẶT NHA!', prompt: 'Đừng buông tay sớm kẻo phải làm lại từ đầu!' },
  { label: 'ĐỪNG BUÔNG TAY!', prompt: 'Buông sớm là reset đó — giữ thật vững!' },
  { label: 'TẮT NGÒI BOM', prompt: 'Giữ nút liên tục cho tới khi đầy vòng!' },
  { label: 'GHÌ CHẶT VÀO!', prompt: 'Giữ vững 1,8 giây nào, sắp xong rồi!' },
  { label: 'GIỮ ĐẾN SÁNG!', prompt: 'Bình tĩnh giữ thật lâu, sóng gió qua hết!' },
  { label: 'ĐỪNG NHẢ RA!', prompt: 'Lỡ nhả là làm lại đó nha!' },
  { label: 'GIỮ NHƯ GIỮ VÀNG!', prompt: 'Kiên trì giữ nút thật chắc tay!' },
  { label: 'BẤM GIỮ LIÊN TỤC', prompt: 'Giữ một hơi cho đầy thanh tiến độ!' },
  { label: 'GIỮ THẬT LÂU!', prompt: 'Đừng sốt ruột, giữ đủ 1,8 giây là thắng!' },
  { label: 'CỐ ĐỊNH TAY!', prompt: 'Tay vững như bàn thạch nào!' },
  { label: 'GIỮ KHÔNG RỜI!', prompt: 'Một hơi thật dài, đừng ngắt quãng!' },
  { label: 'KHÓA NGÒI BOM', prompt: 'Giữ nút cho tới khi khóa ngòi hoàn tất!' },
  { label: 'GIỮ ĐẾN HƠI CUỐI!', prompt: 'Thở đều và giữ thật chắc tay!' },
  { label: 'DÍNH TAY LUÔN!', prompt: 'Giữ liên tục 1,8 giây, sắp nổ tới nơi rồi!' },
];

export const SCRATCH_POOL: Array<{ prompt: string; hiddenEmoji: string }> = [
  { prompt: 'Cào lớp băng 4 lần để lộ nút bí mật!', hiddenEmoji: '💣' },
  { prompt: 'Lau sạch lớp sương mờ kia đi nào!', hiddenEmoji: '🧨' },
  { prompt: 'Cào thật nhanh kẻo bom nổ mất!', hiddenEmoji: '🔥' },
  { prompt: 'Bên dưới lớp băng có thứ gì đó… cào thử xem!', hiddenEmoji: '😱' },
  { prompt: 'Cạy lớp băng 4 phát cho lộ diện nút vàng!', hiddenEmoji: '💥' },
  { prompt: 'Lớp băng dày lắm — cào 4 lần mới thấy đường!', hiddenEmoji: '🥵' },
  { prompt: 'Cào mạnh tay lên, nút đang trốn bên dưới!', hiddenEmoji: '🫣' },
  { prompt: 'Vuốt qua lại 4 lần để phá lớp băng!', hiddenEmoji: '🤯' },
  { prompt: 'Cào băng như cào thẻ cào điện thoại nào!', hiddenEmoji: '💣' },
  { prompt: 'Bốn nhát cào là lộ ra nút thần thánh!', hiddenEmoji: '🧨' },
  { prompt: 'Nhanh tay cào sạch lớp đá lạnh này!', hiddenEmoji: '🔥' },
  { prompt: 'Thử vận may cào lớp băng bí ẩn!', hiddenEmoji: '💥' },
];

export const QUICK_TYPING_POOL: string[] = [
  'BÒ LÚC LẮC',
  'MÈO CON KHÓC',
  'TRÀ SỮA NGON',
  'NGỦ NƯỚNG CUỐI TUẦN',
  'SẾP GỌI ĐI LÀM',
  'BOM NỔ TRÊN TAY',
  'CỨU TUI VỚI',
  'CHÁY RỒI CHÁY RỒI',
  'BÌNH TĨNH NHA',
  'NHANH LÊN NÀO',
  'TUI KHÔNG BIẾT',
  'TRỜI ƠI ĐẤT HỞI',
  'ĐỪNG CÓ MÀ HAM',
  'ĂN CƠM CHƯA',
  'NGỦ THÊM NĂM PHÚT',
  'TÔI VÔ TỘI',
  'CHO TÔI XIN LỖI',
  'ĐẸP GÁI NHẤT PHÒNG',
  'HÔM NAY ĐÓI',
  'KHÔNG CHƠI ĐÂU',
];

export const STOP_BAR_PROMPTS = [
  'Bấm đúng lúc con trỏ nằm trong vùng xanh!',
  'Canh thật chuẩn rồi chốt hạ!',
  'Đừng vội, chờ con trỏ lướt vào vùng xanh đã!',
  'Một phát trúng ngay vùng xanh nhé!',
  'Con trỏ chạy nhanh lắm — canh đúng lúc!',
  'Thử thời cơ vàng trong vùng xanh!',
  'Đừng bấm sớm quá, chờ vùng xanh cơ!',
  'Mắt nhanh tay lẹ — chốt trong vùng xanh!',
];

export const STOP_BAR_LABELS = ['DỪNG!', 'CHỐT!', 'NGAY ĐÂY!', 'BẤM ĐI!', 'DỪNG LẠI!', 'ĐÚNG CHỖ!', 'CHỌN!', 'HẠ CÁNH!'];

export const PUMP_POOL: Array<{ prompt: string; popPhrase: string }> = [
  { prompt: 'Bơm bóng lên 80–95% rồi bấm truyền bom — đừng để nổ!', popPhrase: 'BÙM! Bóng nổ banh xác 💥' },
  { prompt: 'Bơm vừa đủ căng thôi, đừng ham bơm quá!', popPhrase: 'Ối! Nổ mất rồi 💥' },
  { prompt: 'Đưa bóng vào vùng an toàn 80–95% rồi chuyền ngay!', popPhrase: 'Bong bóng bay màu… vì nổ rồi 💥' },
  { prompt: 'Từ từ bơm kẻo bóng nổ tung tay!', popPhrase: 'Tách! Bóng nổ te tua 💥' },
  { prompt: 'Đủ căng là chuyền, đừng tham bơm thêm!', popPhrase: 'Quá tay rồi, nổ rồi 💥' },
  { prompt: 'Canh bơm tới vùng xanh rồi chuyền bom ngay!', popPhrase: 'Bụp! Nổ rồi còn đâu 💥' },
  { prompt: 'Bơm khéo không nổ mới giỏi nha!', popPhrase: 'Bùm! Bóng bay hơi 💥' },
  { prompt: 'Vùng an toàn đang đợi — đừng bơm lố!', popPhrase: 'Lố tay rồi! Nổ rồi 💥' },
  { prompt: 'Thổi phồng quả bóng thật khéo léo nào!', popPhrase: 'Beng! Nổ mất tiêu 💥' },
  { prompt: 'Bơm đủ 80–95% là ấn chuyền liền tay!', popPhrase: 'Đùng! Bóng nổ tung 💥' },
  { prompt: 'Đừng để bóng chạm 100% nhé!', popPhrase: 'Chạm 100% là nổ liền đó 💥' },
  { prompt: 'Bơm từ tốn rồi chuyền bom thật chuẩn!', popPhrase: 'Nổ rồi, làm lại nào 💥' },
];

export const WHACK_PROMPTS = [
  'Đập trúng con côn trùng 3 lần thật nhanh!',
  'Con côn trùng đang chạy trốn kìa — đập nó 3 phát!',
  'Đuổi theo và đập trúng 3 lần nhé!',
  'Nó nhảy loạn xạ đó — canh mà đập 3 lần!',
  'Đập trúng kẻ phá đám 3 lần để hết đường trốn!',
  'Nhanh tay đập trúng con côn trùng 3 lần!',
  'Nó chạy vòng vòng kìa — chạm đúng 3 lần!',
  'Canh kỹ rồi đập trúng 3 phát liên tiếp!',
  'Con vật đáng ghét này phải bị đập 3 lần!',
  'Đập trúng 3 lần trước khi nó chuồn mất!',
];

export const VAULT_PROMPTS = [
  'Xoay khóa về đúng số mục tiêu — cẩn thận nút + / − đổi chỗ sau mỗi lần bấm!',
  'Đưa con số về mục tiêu, nhưng hai nút sẽ nhảy qua nhảy lại đó!',
  'Bình tĩnh bấm đúng dấu — vị trí nút thay đổi liên tục!',
  'Về đúng số mục tiêu nào, để ý nút nào là cộng nút nào là trừ!',
  'Khóa số đang chờ bạn — đừng để hai nút đánh lừa!',
  'Mỗi lần bấm là hai nút đổi chỗ, nhìn kỹ nha!',
  'Xoay khóa về mục tiêu trước khi bom nổ!',
  'Cẩn thận cặp nút song sinh thích đổi chỗ này!',
  'Tính toán kỹ rồi bấm — hai nút lại sắp đổi chỗ nữa rồi!',
  'Đưa số về đích, đừng để bị hai nút xoay như chong chóng!',
];

export const STEADY_PROMPTS = [
  'Giữ quả trứng thăng bằng giữa bập bênh trong 1,5 giây!',
  'Đừng để trứng lăn ra khỏi vùng giữa nhé!',
  'Canh TRÁI / PHẢI để trứng đứng yên ở giữa!',
  'Giữ thăng bằng quả trứng thật khéo trong 1,5 giây!',
  'Quả trứng mong manh lắm — đừng để nó rơi!',
  'Điều khiển bập bênh cho trứng nằm giữa 1,5 giây!',
  'Thăng bằng là chìa khóa — giữ trứng ở giữa nào!',
  'Cẩn thận tay lái, giữ trứng cân bằng nhé!',
  'Giữ vững bập bênh để trứng không lăn mất!',
  'Trứng đang chao đảo kìa — giữ nó ở giữa 1,5 giây!',
];

export const MISSING_ITEM_SETS: string[][] = [
  ['🍕', '🍔', '🌮', '🍟'],
  ['🐶', '🐱', '🐼', '🦊'],
  ['🚗', '🚕', '🚑', '🚒'],
  ['🍎', '🍊', '🍋', '🍉'],
  ['⚽', '🏀', '🎾', '🏐'],
  ['🎸', '🎺', '🎻', '🥁'],
  ['😀', '😎', '🥳', '😱'],
  ['🌵', '🌻', '🌹', '🌷'],
  ['🐙', '🦑', '🦀', '🐠'],
  ['🍩', '🍪', '🎂', '🧁'],
  ['🚀', '✈️', '🚁', '🛸'],
  ['⌚', '📱', '💻', '🎧'],
  ['🦁', '🐯', '🐻', '🐨'],
  ['🍇', '🍓', '🍒', '🍑'],
  ['🏰', '⛺', '🏠', '🏢'],
  ['🎈', '🎁', '🎉', '🎊'],
  ['🥑', '🍆', '🥕', '🌽'],
  ['🐝', '🐞', '🦋', '🐌'],
  ['🧊', '🔥', '💧', '🌪️'],
  ['👻', '🤖', '👽', '🎃'],
];

export const QUICK_MAZE_PROMPTS = [
  'Nhớ đường đi 3 ô rồi chạm lại đúng thứ tự!',
  'Lộ trình 3 bước vừa lóe lên — nhớ lấy!',
  '3 ô sáng lên là đường đi đó, chạm lại nào!',
  'Mê cung chớp nhoáng — nhớ đúng 3 ô theo thứ tự!',
  'Nhìn nhanh kẻo quên: 3 ô theo đúng thứ tự nhé!',
  'Con đường 3 bước vừa hiện ra — tái hiện lại đi!',
  'Chớp mắt là mất, nhớ 3 ô vừa sáng nào!',
  'Đường đi ngắn thôi — 3 ô, đúng thứ tự!',
];

export const UPSIDE_DOWN_POOL: string[] = [
  'BÁNH MÌ',
  'TRÀ SỮA',
  'BÒ LÚC LẮC',
  'CƠM TẤM',
  'PHỞ BÒ',
  'MÌ TÔM',
  'TRỨNG ỐP',
  'HỦ TIẾU',
  'BÁNH XÈO',
  'GỎI CUỐN',
  'BÚN CHẢ',
  'CHÈ BA MÀU',
  'CÀ PHÊ SỮA',
  'NƯỚC MÍA',
  'XÔI GÀ',
  'ỐC HẤP',
  'BÁNH CUỐN',
  'KEM ĐÁ',
  'TRÀ ĐÀO',
  'BÁNH TRÁNG',
  'BÁNH BÈO',
  'CANH CHUA',
];

export const SHADOW_CATEGORIES: Array<{ hint: string; emojis: string[] }> = [
  { hint: 'Động vật', emojis: ['🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼'] },
  { hint: 'Đồ ăn', emojis: ['🍎', '🍐', '🍊', '🍋', '🍌', '🍉', '🍇', '🍓'] },
  { hint: 'Mặt cười', emojis: ['😀', '😂', '😎', '🥳', '😱', '🤯', '😴', '🤓'] },
  { hint: 'Phương tiện', emojis: ['🚗', '🚕', '🚌', '🚑', '🚒', '🚜', '🛵', '🚲'] },
  { hint: 'Đại dương', emojis: ['🐙', '🦑', '🦐', '🦀', '🐠', '🐟', '🐬', '🐳'] },
  { hint: 'Đồ vật', emojis: ['⚽', '🏀', '🎈', '🎸', '🎁', '📚', '✏️', '🧸'] },
];

export const TRUE_FALSE_POOL: Array<{ statement: string; correct: boolean; explain: string }> = [
  { statement: 'Con gà có 4 chân?', correct: false, explain: 'Gà có 2 chân thôi, 4 chân là con bò 😄' },
  { statement: 'Cá heo là động vật có vú?', correct: true, explain: 'Cá heo thở bằng phổi và đẻ con — chuẩn bài!' },
  { statement: 'Một phút có 60 giây?', correct: true, explain: 'Chuẩn không cần chỉnh!' },
  { statement: 'Trái Đất quay quanh Mặt Trời?', correct: true, explain: 'Đúng rồi đó!' },
  { statement: 'Con mèo có 6 chân?', correct: false, explain: 'Mèo có 4 chân thôi nha!' },
  { statement: 'Bánh mì được làm từ gạo?', correct: false, explain: 'Bánh mì làm từ bột mì đó!' },
  { statement: 'Sông Mekong chảy qua Việt Nam?', correct: true, explain: 'Sông Mekong chảy qua đồng bằng sông Cửu Long!' },
  { statement: 'Mặt Trời mọc ở hướng Tây?', correct: false, explain: 'Mặt Trời mọc ở hướng Đông cơ!' },
  { statement: 'Nhện có 8 chân?', correct: true, explain: 'Nhện là động vật chân khớp có 8 chân!' },
  { statement: 'Cá voi sống dưới nước nên là cá?', correct: false, explain: 'Cá voi là động vật có vú đó!' },
  { statement: 'Trứng gà chỉ có vỏ màu trắng?', correct: false, explain: 'Có trứng vỏ nâu, trắng, có khi xanh nhạt nữa!' },
  { statement: 'Một tuần có 7 ngày?', correct: true, explain: 'Thứ Hai tới Chủ Nhật là 7 ngày!' },
  { statement: 'Cà phê Việt Nam trồng nhiều ở Tây Nguyên?', correct: true, explain: 'Tây Nguyên là vựa cà phê lớn nhất nước ta!' },
  { statement: 'Con dơi là một loài chim?', correct: false, explain: 'Dơi là động vật có vú biết bay!' },
  { statement: 'Nước đóng băng ở 0°C (điều kiện thường)?', correct: true, explain: 'Đúng rồi, 0°C nước đóng thành đá!' },
  { statement: 'Con ngựa có thể ngủ khi đứng?', correct: true, explain: 'Ngựa ngủ đứng được đó!' },
  { statement: 'Tết Nguyên Đán ở Việt Nam thường vào mùa hè?', correct: false, explain: 'Tết vào mùa xuân nha!' },
  { statement: 'Hà Nội là thủ đô của Việt Nam?', correct: true, explain: 'Chuẩn luôn!' },
  { statement: 'Chuột túi sống chủ yếu ở Úc?', correct: true, explain: 'Chuột túi là biểu tượng của nước Úc!' },
  { statement: 'Con vịt kêu “gâu gâu”?', correct: false, explain: 'Vịt kêu “cạp cạp” cơ, “gâu gâu” là chó 😂' },
  { statement: 'Mỗi đội bóng đá có 11 cầu thủ trên sân?', correct: true, explain: 'Tính cả thủ môn là 11 người!' },
  { statement: 'Phở là món ăn truyền thống của Việt Nam?', correct: true, explain: 'Phở nổi tiếng khắp thế giới luôn!' },
];

export const PAIR_MATCH_POOL: Array<{ prompt: string; answer: string }> = [
  { prompt: 'Cà phê', answer: 'sữa đá' },
  { prompt: 'Bánh mì', answer: 'pate' },
  { prompt: 'Phở', answer: 'bò' },
  { prompt: 'Trà sữa', answer: 'trân châu' },
  { prompt: 'Xôi', answer: 'gà' },
  { prompt: 'Bún', answer: 'chả' },
  { prompt: 'Cơm', answer: 'tấm' },
  { prompt: 'Ốc', answer: 'hấp' },
  { prompt: 'Chè', answer: 'ba màu' },
  { prompt: 'Trứng', answer: 'ốp la' },
  { prompt: 'Mì', answer: 'tôm' },
  { prompt: 'Lẩu', answer: 'Thái' },
  { prompt: 'Bia', answer: 'lạnh' },
  { prompt: 'Nước', answer: 'mía' },
  { prompt: 'Đậu', answer: 'phụ' },
  { prompt: 'Cá', answer: 'kho tộ' },
  { prompt: 'Thịt', answer: 'kho tiêu' },
  { prompt: 'Rau', answer: 'muống' },
  { prompt: 'Muối', answer: 'tiêu' },
  { prompt: 'Đường', answer: 'phèn' },
  { prompt: 'Bánh', answer: 'cuốn' },
  { prompt: 'Kem', answer: 'que' },
  { prompt: 'Canh', answer: 'chua' },
];

export const NO_TONE_POOL: Array<{ answer: string; hint: string }> = [
  { answer: 'Bánh mì', hint: 'Món ăn sáng giòn rụm, kẹp pate và rau' },
  { answer: 'Trà sữa', hint: 'Thức uống ngọt ngào có trân châu' },
  { answer: 'Cơm tấm', hint: 'Đặc sản Sài Gòn với sườn nướng' },
  { answer: 'Phở bò', hint: 'Món nước trứ danh Hà Nội' },
  { answer: 'Bún chả', hint: 'Món nướng than hoa ăn kèm bún và rau sống' },
  { answer: 'Mì tôm', hint: 'Món cứu đói quốc dân của sinh viên' },
  { answer: 'Bánh xèo', hint: 'Món chiên giòn vàng ươm miền Tây' },
  { answer: 'Gỏi cuốn', hint: 'Món cuốn tươi mát chấm nước mắm' },
  { answer: 'Chè ba màu', hint: 'Món ngọt mát với đậu, thạch và nước cốt dừa' },
  { answer: 'Cà phê sữa', hint: 'Thức uống tỉnh táo buổi sáng' },
  { answer: 'Nước mía', hint: 'Thức uống ép từ cây ngọt mát' },
  { answer: 'Bánh cuốn', hint: 'Món hấp mỏng tang chấm nước mắm' },
  { answer: 'Ốc hấp', hint: 'Món lai rai hấp sả thơm nức mũi' },
  { answer: 'Xôi gà', hint: 'Món nếp vàng ăn sáng no căng bụng' },
  { answer: 'Bánh bèo', hint: 'Món bánh nhỏ xíu ăn với nước mắm' },
  { answer: 'Bún bò Huế', hint: 'Món cay đậm đà xứ Huế' },
  { answer: 'Bánh tráng', hint: 'Món ăn vặt cuốn cùng sốt bơ' },
  { answer: 'Kem Tràng Tiền', hint: 'Kem que trứ danh Hà Nội' },
  { answer: 'Cơm rang', hint: 'Món cơm chiên vàng giòn' },
  { answer: 'Canh chua', hint: 'Món canh chua thanh mát miền Nam' },
  { answer: 'Thịt kho', hint: 'Món kho mặn mà với trứng cút' },
  { answer: 'Bánh chưng', hint: 'Bánh Tết gói lá chuối hình vuông' },
];

export const IMPOSTER_POOL: Array<{ items: string[]; oddIndex: number; explain: string }> = [
  { items: ['Phở', 'Bún bò', 'Hủ tiếu', 'Ốc vít'], oddIndex: 3, explain: 'Ốc vít là đồ sửa chữa, không phải món ăn!' },
  { items: ['Xoài', 'Nhãn', 'Mít', 'Cà rốt'], oddIndex: 3, explain: 'Cà rốt là rau củ, không phải trái cây!' },
  { items: ['Con mèo', 'Con chó', 'Con thỏ', 'Cái quạt'], oddIndex: 3, explain: 'Cái quạt không phải con vật!' },
  { items: ['Hà Nội', 'Huế', 'Đà Nẵng', 'Sông Hồng'], oddIndex: 3, explain: 'Sông Hồng là con sông, không phải thành phố!' },
  { items: ['Xe máy', 'Xe đạp', 'Ô tô', 'Cái nồi'], oddIndex: 3, explain: 'Cái nồi không phải phương tiện đi lại!' },
  { items: ['Màu đỏ', 'Màu xanh', 'Màu vàng', 'Mùi thơm'], oddIndex: 3, explain: 'Mùi thơm đâu phải màu sắc!' },
  { items: ['Cà phê', 'Trà sữa', 'Nước mía', 'Bánh mì'], oddIndex: 3, explain: 'Bánh mì là đồ ăn, không phải đồ uống!' },
  { items: ['Bóng đá', 'Bóng rổ', 'Cầu lông', 'Cái chổi'], oddIndex: 3, explain: 'Cái chổi không phải môn thể thao!' },
  { items: ['Mắt', 'Mũi', 'Tai', 'Cái ghế'], oddIndex: 3, explain: 'Cái ghế không phải bộ phận cơ thể!' },
  { items: ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Tháng Sáu'], oddIndex: 3, explain: 'Tháng Sáu là tháng, không phải thứ trong tuần!' },
  { items: ['Bàn phím', 'Chuột', 'Màn hình', 'Cái chảo'], oddIndex: 3, explain: 'Cái chảo không phải đồ máy tính!' },
  { items: ['Mưa', 'Nắng', 'Gió', 'Viên kẹo'], oddIndex: 3, explain: 'Viên kẹo không phải hiện tượng thời tiết!' },
  { items: ['Táo', 'Cam', 'Chuối', 'Cái bút'], oddIndex: 3, explain: 'Cái bút không phải trái cây!' },
  { items: ['Nhật Bản', 'Hàn Quốc', 'Việt Nam', 'Thái Bình Dương'], oddIndex: 3, explain: 'Thái Bình Dương là đại dương, không phải quốc gia!' },
  { items: ['Cá', 'Tôm', 'Mực', 'Củ khoai'], oddIndex: 3, explain: 'Củ khoai không phải hải sản!' },
  { items: ['Đàn guitar', 'Đàn piano', 'Trống', 'Cái nón'], oddIndex: 3, explain: 'Cái nón không phải nhạc cụ!' },
  { items: ['Mùa xuân', 'Mùa hạ', 'Mùa thu', 'Buổi trưa'], oddIndex: 3, explain: 'Buổi trưa không phải một mùa!' },
  { items: ['Sách', 'Vở', 'Thước kẻ', 'Cái muỗng'], oddIndex: 3, explain: 'Cái muỗng không phải đồ dùng học tập!' },
  { items: ['Chó', 'Mèo', 'Hamster', 'Cá mập'], oddIndex: 3, explain: 'Cá mập không phải thú cưng!' },
  { items: ['Bánh chưng', 'Bánh tét', 'Bánh ú', 'Bánh lái tàu'], oddIndex: 3, explain: 'Bánh lái tàu không ăn được đâu!' },
  { items: ['Ong', 'Kiến', 'Muỗi', 'Cá heo'], oddIndex: 3, explain: 'Cá heo không phải côn trùng!' },
  { items: ['Việt Nam', 'Lào', 'Campuchia', 'Nhật Bản'], oddIndex: 3, explain: 'Nhật Bản không nằm ở Đông Nam Á!' },
  { items: ['Chuối', 'Cam', 'Quýt', 'Cà chua'], oddIndex: 3, explain: 'Cà chua thường được xếp là rau củ!' },
  { items: ['Sư tử', 'Hổ', 'Báo', 'Cá vàng'], oddIndex: 3, explain: 'Cá vàng sống dưới nước, không phải thú săn mồi!' },
];

export const LETTER_COUNT_POOL: Array<{ phrase: string; letter: string }> = [
  { phrase: 'BÁNH MÌ', letter: 'A' },
  { phrase: 'TRÀ SỮA', letter: 'A' },
  { phrase: 'CƠM TẤM', letter: 'M' },
  { phrase: 'BÒ LÚC LẮC', letter: 'C' },
  { phrase: 'BÁNH XÈO THẬT NGON', letter: 'N' },
  { phrase: 'CÀ PHÊ SỮA ĐÁ', letter: 'A' },
  { phrase: 'BÚN BÒ HUẾ', letter: 'B' },
  { phrase: 'TRỜI ƠI ĐẤT HỠI', letter: 'I' },
  { phrase: 'NGỦ NƯỚNG CUỐI TUẦN', letter: 'N' },
  { phrase: 'SẾP GỌI ĐI LÀM', letter: 'I' },
  { phrase: 'BOM NỔ TRÊN TAY', letter: 'T' },
  { phrase: 'CƠM RANG DƯA BỞ', letter: 'A' },
  { phrase: 'TRÀ SỮA TRÂN CHÂU', letter: 'A' },
  { phrase: 'MÌ TÔM TRỘN BƠ', letter: 'M' },
  { phrase: 'BÁNH CUỐN NÓNG HỔI', letter: 'N' },
  { phrase: 'GỎI CUỐN TÔM THỊT', letter: 'T' },
  { phrase: 'NƯỚC MÍA NGỌT LỊM', letter: 'N' },
  { phrase: 'CHÈ BA MÀU MÁT LẠNH', letter: 'M' },
  { phrase: 'BÁNH TRÁNG NƯỚNG BƠ', letter: 'N' },
  { phrase: 'ỐC HẤP SẢ NGHỆ', letter: 'A' },
  { phrase: 'KEM TRÀNG TIỀN HÀ NỘI', letter: 'N' },
  { phrase: 'BÁNH CHƯNG NGÀY TẾT', letter: 'T' },
];

export const ALARM_SNOOZE_POOL: string[] = [
  'Ngủ thêm 5 phút',
  'Ngủ thêm 10 phút',
  'Báo lại sau 9 phút',
  'Nằm mơ tiếp đã',
  'Tắt chuông, bật quạt',
  'Ôm gối ngủ tiếp',
  'Để mai tính',
  'Hẹn giờ 15 phút nữa',
  'Ngủ nướng thêm xíu',
  'Kệ nó, ngủ tiếp',
  'Bấm nhầm rồi, ngủ tiếp',
  'Thức dậy muộn luôn',
  'Ngủ thêm 2 phút',
  'Nghỉ giải lao 30 giây',
  'Ngủ tiếp không do dự',
];

export const ALARM_PROMPTS = [
  'Báo thức đang gào thét! Tìm đúng nút “Tắt hẳn” thật nhanh!',
  'Chuông kêu inh ỏi kìa — tắt hẳn nó đi!',
  'Nút “Tắt hẳn” trốn đâu đó — tìm cho ra!',
  'Đừng bấm nhầm ngủ thêm nữa, tìm nút “Tắt hẳn” đi!',
  'Báo thức réo gọi — tìm nút tắt hẳn thật nhanh!',
  'Mắt nhắm mắt mở cũng phải tìm ra nút “Tắt hẳn”!',
  'Tìm nút “Tắt hẳn” bé xíu đang trốn kia kìa!',
  'Tắt hẳn báo thức trước khi nó hét to hơn!',
  'Đừng để báo thức ghiền mình — tìm nút “Tắt hẳn”!',
  'Nút “Tắt hẳn” đang khiêu khích bạn kìa!',
];

export const CHARGE_PROMPTS = [
  'Pin còn 1%! Bấm xen kẽ TRÁI → PHẢI → TRÁI → PHẢI để sạc đầy!',
  'Sạc gấp kẻo tắt nguồn — đổi bên liên tục nào!',
  'Bấm đúng bên xen kẽ để pin lên 100%!',
  'Pin yếu lắm rồi — phải đổi TRÁI/PHẢI thật nhịp nhàng!',
  'Bấm xen kẽ hai bên thật nhanh để sạc đầy pin!',
  'Đổi bên đều tay nào, pin sắp cạn kiệt rồi!',
  'TRÁI rồi PHẢI, đừng bấm nhầm bên nha!',
  'Sạc pin khẩn cấp — nhịp điệu TRÁI/PHẢI thật chuẩn!',
  'Bấm sai bên là pin tụt về 1% đó, cẩn thận!',
  'Cứu pin 1% bằng cách bấm xen kẽ thật đều tay!',
];

export const TARGET_PASS_PROMPTS = [
  'Chọn 1 người để trao quả bom nóng hổi này ngay lập tức!',
  'Bạn muốn ai đó ôm bom thay mình? Chọn đi!',
  'Ném bom vào ai đây? Chọn một nạn nhân may mắn nào!',
  'Một mục tiêu, một quả bom — chọn ngay đi!',
  'Ai xứng đáng nhận quả bom nóng này? Chỉ vào tên họ đi!',
  'Chọn đại một người đi, bom sắp nổ tới nơi rồi!',
  'Trao bom trực tiếp cho người bạn chọn — không được đổi ý đâu!',
  'Chọn người may mắn nhất phòng để nhận bom nào!',
  'Ném thẳng vào mục tiêu bạn ghét… à nhầm, bạn thương nhất!',
  'Chọn 1 người đi, đừng để bom nổ trên tay mình!',
  'Ai sẽ là người hùng nhận quả bom này? Chọn mau!',
  'Trao bom hỏa mù cho ai? Chọn một cái tên đi!',
  'Bạn có 1 vé mời ôm bom — chọn người nhận ngay!',
  'Chọn mục tiêu đi, bom không chờ ai đâu!',
  'Ném bom cho người bạn tin tưởng nhất nào!',
];

export const CLEAN_MUD_PROMPTS = [
  'Lau sạch 3 vết bùn rồi bấm “Đẩy bom!” thật nhanh!',
  'Bùn che hết rồi — chạm 3 vết bùn cho sạch đi!',
  'Lau 3 vết bùn rồi tìm nút “Đẩy bom!” bên dưới!',
  'Vết bùn nào cũng phải bị lau sạch, nhanh lên!',
  'Chạm hết 3 vết bùn rồi bấm nút đẩy bom ngay!',
  'Màn hình bẩn quá — lau 3 vết bùn rồi đẩy bom đi!',
  'Ba vết bùn đang che nút bí mật — lau sạch nào!',
  'Lau bùn 3 chỗ rồi chốt hạ nút “Đẩy bom!” nhé!',
  'Bùn đất đầy tay rồi, lau 3 vết rồi đẩy bom đi!',
  'Tìm và lau sạch 3 vết bùn để lộ nút “Đẩy bom!”!',
  'Cạo sạch 3 vết bùn rồi bấm đẩy bom thật lẹ!',
  'Bùn che mất nút rồi — lau 3 vết rồi đẩy bom ngay!',
];

/* ------------------------------------------------------------------ */
/* Individual generators                                               */
/* ------------------------------------------------------------------ */

function genMath(rng: Rng): MathChallenge {
  const op = pick(rng, ['+', '-', '×'] as const);
  let a: number;
  let b: number;
  let answer: number;
  if (op === '+') {
    a = randInt(rng, 12, 49);
    b = randInt(rng, 11, 39);
    answer = a + b;
  } else if (op === '-') {
    a = randInt(rng, 35, 95);
    b = randInt(rng, 6, 29);
    answer = a - b;
  } else {
    a = randInt(rng, 3, 9);
    b = randInt(rng, 3, 9);
    answer = a * b;
  }
  const distractors = new Set<number>();
  while (distractors.size < 3) {
    const delta = pick(rng, [-9, -7, -5, -3, -2, -1, 1, 2, 3, 5, 7, 9, 10]);
    const candidate = Math.max(0, answer + delta);
    if (candidate !== answer) distractors.add(candidate);
  }
  const allChoices = shuffleWithRng(rng, [answer, ...distractors]);
  return {
    type: 'math',
    prompt: `Tính nhanh: ${a} ${op} ${b} = ?`,
    choices: allChoices.map(String),
    correctIndex: allChoices.indexOf(answer),
  };
}

const STROOP_COLOR_KEYS: ColorKey[] = ['red', 'blue', 'green', 'yellow', 'purple', 'pink', 'orange', 'white', 'black'];

function genStroop(rng: Rng): StroopChallenge {
  const keys = shuffleWithRng(rng, STROOP_COLOR_KEYS).slice(0, 3);
  const [wordKey, inkKey, bgKey] = keys;
  const ask = pick(rng, ['ink', 'background'] as const);
  const correct = ask === 'ink' ? inkKey : bgKey;
  const otherChoices = pickDistinct(
    rng,
    STROOP_COLOR_KEYS.filter((key) => key !== correct),
    3,
  );
  const { choices, correctIndex } = buildChoices(rng, correct, otherChoices);
  return {
    type: 'stroop',
    word: COLOR_META[wordKey].label,
    inkKey,
    bgKey,
    ask,
    choices,
    correctIndex,
  };
}

function genReverseInstruction(rng: Rng): ReverseInstructionChallenge {
  const item = pick(rng, REVERSE_POOL);
  const shuffled = shuffleWithRng(rng, item.options);
  const buttons = shuffled.map((option, index) => ({
    id: `opt-${index}`,
    label: option.label,
    tone: option.tone,
  }));
  const correct = buttons.find((button) => button.label === item.correctLabel) ?? buttons[0];
  return {
    type: 'reverse_instruction',
    mainText: item.mainText,
    finePrint: item.finePrint,
    buttons,
    correctId: correct.id,
  };
}

function genFakeMath(rng: Rng): FakeMathChallenge {
  const item = pick(rng, FAKE_MATH_POOL);
  const correctIndex = item.choices.indexOf(item.correct);
  return {
    type: 'fake_math',
    question: item.question,
    choices: [...item.choices],
    correctIndex: correctIndex >= 0 ? correctIndex : 0,
    explain: item.explain,
  };
}

function genRunawayButton(rng: Rng): RunawayButtonChallenge {
  const item = pick(rng, RUNAWAY_POOL);
  return { type: 'runaway_button', prompt: item.prompt, label: item.label, dodges: 2, hint: item.hint };
}

function genEmojiCount(rng: Rng): EmojiCountChallenge {
  const [target, decoy] = pick(rng, EMOJI_FAMILIES);
  const count = randInt(rng, 3, 7);
  const total = 20;
  const grid: string[] = Array.from({ length: count }, () => target);
  const decoyCount = total - count;
  for (let i = 0; i < decoyCount; i++) grid.push(decoy);
  const shuffled = shuffleWithRng(rng, grid);
  const numbers = new Set<number>([count]);
  while (numbers.size < 4) {
    const candidate = count + pick(rng, [-3, -2, -1, 1, 2, 3, 4]);
    if (candidate > 0 && candidate <= 11) numbers.add(candidate);
  }
  const { choices, correctIndex } = buildChoices(rng, count, [...numbers].filter((n) => n !== count).slice(0, 3));
  return {
    type: 'emoji_count',
    target,
    decoys: [decoy],
    grid: shuffled,
    count,
    choices,
    correctIndex,
  };
}

function genOddEmoji(rng: Rng): OddEmojiChallenge {
  const pair = pick(rng, ODD_EMOJI_PAIRS);
  const flip = rng() < 0.5;
  const base = flip ? pair[1] : pair[0];
  const odd = flip ? pair[0] : pair[1];
  return {
    type: 'odd_emoji',
    base,
    odd,
    oddIndex: randInt(rng, 0, 15),
    prompt: 'Tìm kẻ giả mạo khác với đám đông!',
  };
}

function genWireCut(rng: Rng): WireCutChallenge {
  const item = pick(rng, WIRE_POOL);
  const wires: WireCutChallenge['wires'] = shuffleWithRng(rng, ['red', 'blue', 'yellow'] as WireColor[]).map((color) => ({
    color,
    label: `Dây ${WIRE_META[color].label}`,
    hex: WIRE_META[color].hex,
  }));
  return { type: 'wire_cut', riddle: item.riddle, safeColor: item.safeColor, wires };
}

function genNumberOrder(rng: Rng): NumberOrderChallenge {
  const used = new Set<number>();
  while (used.size < 5) used.add(randInt(rng, 2, 99));
  return {
    type: 'number_order',
    numbers: shuffleWithRng(rng, [...used]),
    prompt: 'Chạm các số theo thứ tự từ NHỎ đến LỚN!',
  };
}

function genUnscrambleWord(rng: Rng): UnscrambleWordChallenge {
  const item = pick(rng, UNSCRAMBLE_POOL);
  const letters = item.answer
    .normalize('NFC')
    .split('')
    .filter((ch) => ch !== ' ');
  const tiles = shuffleWithRng(
    rng,
    letters.map((ch, index) => ({ id: `tile-${index}`, ch })),
  );
  return { type: 'unscramble_word', answer: item.answer, hint: item.hint, tiles };
}

function genRapidTap(rng: Rng): RapidTapChallenge {
  const item = pick(rng, RAPID_TAP_POOL);
  return { type: 'rapid_tap', targetTaps: 5, label: item.label, prompt: item.prompt, emoji: item.emoji };
}

function genPanicSlider(rng: Rng): PanicSliderChallenge {
  const zoneStart = pick(rng, [20, 30, 40, 50, 60, 65]);
  return {
    type: 'panic_slider',
    zoneStart,
    zoneEnd: zoneStart + 10,
    holdMs: 400,
    prompt: pick(rng, PANIC_SLIDER_PROMPTS),
  };
}

function genHoldButton(rng: Rng): HoldButtonChallenge {
  const item = pick(rng, HOLD_BUTTON_POOL);
  return { type: 'hold_button', holdMs: 1800, label: item.label, prompt: item.prompt };
}

function genScratchReveal(rng: Rng): ScratchRevealChallenge {
  const item = pick(rng, SCRATCH_POOL);
  return {
    type: 'scratch_reveal',
    rubsNeeded: 4,
    revealLabel: 'ĐẨY BOM!',
    prompt: item.prompt,
    hiddenEmoji: item.hiddenEmoji,
  };
}

function genQuickTyping(rng: Rng): QuickTypingChallenge {
  const phrase = pick(rng, QUICK_TYPING_POOL);
  const words = phrase.split(' ');
  const tiles = shuffleWithRng(
    rng,
    words.map((word, index) => ({ id: `word-${index}`, word })),
  );
  return {
    type: 'quick_typing',
    phrase,
    tiles,
    prompt: 'Gõ hoặc bấm các từ để ghép đúng câu bên dưới!',
  };
}

function genStopTheBar(rng: Rng): StopTheBarChallenge {
  const zoneStart = pick(rng, [18, 28, 38, 48, 58, 66]);
  return {
    type: 'stop_the_bar',
    zoneStart,
    zoneEnd: zoneStart + 18,
    speedPctPerSec: randInt(rng, 78, 112),
    label: pick(rng, STOP_BAR_LABELS),
    prompt: pick(rng, STOP_BAR_PROMPTS),
  };
}

function genPumpBalloon(rng: Rng): PumpBalloonChallenge {
  const item = pick(rng, PUMP_POOL);
  return {
    type: 'pump_balloon',
    safeMin: 80,
    safeMax: 95,
    prompt: item.prompt,
    balloonEmoji: '🎈',
    popPhrase: item.popPhrase,
  };
}

function genWhackABug(rng: Rng): WhackABugChallenge {
  return {
    type: 'whack_a_bug',
    bug: pick(rng, ['🦟', '🪳', '🪰', '🐜', '🕷️', '🐛']),
    prompt: pick(rng, WHACK_PROMPTS),
    hitsNeeded: 3,
    spots: 6,
  };
}

function genVaultDial(rng: Rng): VaultDialChallenge {
  const step = pick(rng, [3, 4, 6, 7]);
  const min = 0;
  const max = 60;
  const target = step * randInt(rng, 5, 8);
  let start = target + pick(rng, [-1, 1]) * step * randInt(rng, 2, 4);
  if (start < min || start > max || start === target) start = target + step * 2 <= max ? target + step * 2 : target - step * 2;
  return {
    type: 'vault_dial',
    start,
    target,
    step,
    min,
    max,
    prompt: pick(rng, VAULT_PROMPTS),
  };
}

function genSteadyTilt(rng: Rng): SteadyTiltChallenge {
  return {
    type: 'steady_tilt',
    holdMs: 1500,
    tolerance: 0.22,
    prompt: pick(rng, STEADY_PROMPTS),
  };
}

function genFlashMemory(rng: Rng): FlashMemoryChallenge {
  return {
    type: 'flash_memory',
    digits: Array.from({ length: 4 }, () => randInt(rng, 0, 9)),
    showMs: 1200,
    keypad: shuffleWithRng(rng, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]),
  };
}

function genMissingItem(rng: Rng): MissingItemChallenge {
  const set = pick(rng, MISSING_ITEM_SETS);
  const missingIndex = randInt(rng, 0, set.length - 1);
  const missing = set[missingIndex];
  const remaining = set.filter((_, index) => index !== missingIndex);
  const otherEmojis = MISSING_ITEM_SETS.filter((candidate) => candidate !== set).flat();
  const distractors = pickDistinct(rng, otherEmojis, 3, remaining);
  const { choices, correctIndex } = buildChoices(rng, missing, distractors);
  return {
    type: 'missing_item',
    shown: [...set],
    remaining,
    missing,
    choices,
    correctIndex,
    showMs: 1500,
  };
}

function genQuickMaze(rng: Rng): QuickMazeChallenge {
  const start = randInt(rng, 0, 8);
  const path = [start];
  while (path.length < 3) {
    const current = path[path.length - 1];
    const row = Math.floor(current / 3);
    const col = current % 3;
    const neighbors: number[] = [];
    if (row > 0) neighbors.push(current - 3);
    if (row < 2) neighbors.push(current + 3);
    if (col > 0) neighbors.push(current - 1);
    if (col < 2) neighbors.push(current + 1);
    const options = neighbors.filter((cell) => !path.includes(cell));
    path.push(pick(rng, options));
  }
  return {
    type: 'quick_maze',
    path,
    showMs: 1150,
    prompt: pick(rng, QUICK_MAZE_PROMPTS),
  };
}

function genUpsideDownRead(rng: Rng): UpsideDownReadChallenge {
  const word = pick(rng, UPSIDE_DOWN_POOL);
  const distractors = pickDistinct(rng, UPSIDE_DOWN_POOL, 3, [word]);
  const { choices, correctIndex } = buildChoices(rng, word, distractors);
  return {
    type: 'upside_down_read',
    word,
    choices,
    correctIndex,
    prompt: 'Chữ này bị lộn ngược 180° — đâu là từ gốc?',
  };
}

function genShadowMatch(rng: Rng): ShadowMatchChallenge {
  const category = pick(rng, SHADOW_CATEGORIES);
  const answer = pick(rng, category.emojis);
  const distractors = pickDistinct(rng, category.emojis, 3, [answer]);
  const { choices, correctIndex } = buildChoices(rng, answer, distractors);
  return {
    type: 'shadow_match',
    answer,
    choices,
    correctIndex,
    hint: category.hint,
  };
}

function genRapidTrueFalse(rng: Rng): RapidTrueFalseChallenge {
  const item = pick(rng, TRUE_FALSE_POOL);
  return { type: 'rapid_true_false', statement: item.statement, correct: item.correct, explain: item.explain };
}

function genPairMatch(rng: Rng): PairMatchChallenge {
  const item = pick(rng, PAIR_MATCH_POOL);
  const otherAnswers = PAIR_MATCH_POOL.filter((candidate) => candidate.answer !== item.answer).map(
    (candidate) => candidate.answer,
  );
  const distractors = pickDistinct(rng, otherAnswers, 3);
  const { choices, correctIndex } = buildChoices(rng, item.answer, distractors);
  return { type: 'pair_match', prompt: item.prompt, choices, correctIndex };
}

function genNoToneTrap(rng: Rng): NoToneTrapChallenge {
  const item = pick(rng, NO_TONE_POOL);
  const otherAnswers = NO_TONE_POOL.filter((candidate) => candidate.answer !== item.answer).map(
    (candidate) => candidate.answer,
  );
  const distractors = pickDistinct(rng, otherAnswers, 3);
  const { choices, correctIndex } = buildChoices(rng, item.answer, distractors);
  return {
    type: 'no_tone_trap',
    raw: stripDiacritics(item.answer).toUpperCase(),
    hint: item.hint,
    choices,
    correctIndex,
  };
}

function genCategoryImposter(rng: Rng): CategoryImposterChallenge {
  const item = pick(rng, IMPOSTER_POOL);
  const oddItem = item.items[item.oddIndex];
  const shuffled = shuffleWithRng(rng, item.items);
  return {
    type: 'category_imposter',
    items: shuffled,
    oddIndex: shuffled.indexOf(oddItem),
    explain: item.explain,
  };
}

function genLetterCount(rng: Rng): LetterCountChallenge {
  const item = pick(rng, LETTER_COUNT_POOL);
  const normalized = stripDiacritics(item.phrase).toUpperCase();
  const target = item.letter.toUpperCase();
  const count = normalized.split('').filter((ch) => ch === target).length;
  const candidates = new Set<number>([count]);
  for (const delta of [-2, -1, 1, 2, 3]) {
    if (count + delta >= 0) candidates.add(count + delta);
  }
  const all = [...candidates];
  const distractors: number[] = [];
  while (distractors.length < 3) {
    const choice = pick(rng, all);
    if (choice !== count && !distractors.includes(choice)) distractors.push(choice);
  }
  const { choices, correctIndex } = buildChoices(rng, count, distractors);
  return {
    type: 'letter_count',
    phrase: item.phrase,
    letter: target,
    count,
    choices,
    correctIndex,
    note: `Đếm chữ cái ${target} (không phân biệt dấu, ví dụ Á tính là A)`,
  };
}

function genForcedRps(rng: Rng): ForcedRpsChallenge {
  const botMove = pick(rng, ['rock', 'paper', 'scissors'] as RpsMove[]);
  const rule = pick(rng, ['win', 'lose'] as const);
  const moves: RpsMove[] = ['rock', 'paper', 'scissors'];
  const beatsBot = moves.find((move) => RPS_META[move].beats === botMove)!;
  const losesToBot = moves.find((move) => RPS_META[botMove].beats === move)!;
  const correctMove = rule === 'win' ? beatsBot : losesToBot;
  const prompt =
    rule === 'win'
      ? `Bot ra ${RPS_META[botMove].label}! Chọn chiêu THẮNG bot đi!`
      : `Bot ra ${RPS_META[botMove].label}! Nhưng lần này phải chọn chiêu THUA bot mới được qua 😈`;
  return { type: 'forced_rps', botMove, rule, correctMove, prompt };
}

function genAlarmSnooze(rng: Rng): AlarmSnoozeChallenge {
  const distractors = pickDistinct(rng, ALARM_SNOOZE_POOL, 3);
  const targetLabel = 'Tắt hẳn';
  const rawButtons = [
    { label: targetLabel, small: true, rotate: randInt(rng, -18, 18), emoji: '😴' },
    ...distractors.map((label) => ({ label, small: false, rotate: 0, emoji: pick(rng, ['😪', '🛌', '💤', '⏰']) })),
  ];
  const shuffled = shuffleWithRng(rng, rawButtons);
  const buttons = shuffled.map((button, index) => ({
    id: `alarm-${index}`,
    label: button.label,
    small: button.small,
    rotate: button.rotate,
    emoji: button.emoji,
  }));
  const target = buttons.find((button) => button.label === targetLabel) ?? buttons[0];
  const hour = pick(rng, ['05', '06', '07']);
  return {
    type: 'alarm_snooze',
    timeLabel: `${hour}:${String(randInt(rng, 0, 59)).padStart(2, '0')}`,
    buttons,
    targetId: target.id,
    prompt: pick(rng, ALARM_PROMPTS),
  };
}

function genChargeBattery(rng: Rng): ChargeBatteryChallenge {
  return {
    type: 'charge_battery',
    startPct: 1,
    endPct: 100,
    stepPct: 11,
    startSide: pick(rng, ['left', 'right'] as const),
    leftLabel: 'TRÁI',
    rightLabel: 'PHẢI',
    prompt: pick(rng, CHARGE_PROMPTS),
  };
}

function genTargetPass(rng: Rng): TargetPassChallenge {
  return { type: 'target_pass', prompt: pick(rng, TARGET_PASS_PROMPTS) };
}

const MUD_SPOTS: Array<[number, number]> = [
  [22, 26],
  [52, 22],
  [76, 34],
  [30, 60],
  [62, 54],
  [48, 74],
  [16, 78],
  [80, 72],
];

function genCleanMud(rng: Rng): CleanMudChallenge {
  const spots = shuffleWithRng(rng, MUD_SPOTS).slice(0, 3);
  const blobs = spots.map(([x, y], index) => ({
    id: `mud-${index}`,
    x,
    y,
    size: randInt(rng, 86, 122),
    emoji: pick(rng, ['💩', '🟤', '🟫']),
    rotate: randInt(rng, -30, 30),
  }));
  return {
    type: 'clean_mud',
    blobs,
    revealLabel: 'ĐẨY BOM!',
    prompt: pick(rng, CLEAN_MUD_PROMPTS),
  };
}

const GENERATORS: { [K in ChallengeType]: (rng: Rng) => Extract<ChallengeData, { type: K }> } = {
  math: genMath,
  stroop: genStroop,
  reverse_instruction: genReverseInstruction,
  fake_math: genFakeMath,
  runaway_button: genRunawayButton,
  emoji_count: genEmojiCount,
  odd_emoji: genOddEmoji,
  wire_cut: genWireCut,
  number_order: genNumberOrder,
  unscramble_word: genUnscrambleWord,
  rapid_tap: genRapidTap,
  panic_slider: genPanicSlider,
  hold_button: genHoldButton,
  scratch_reveal: genScratchReveal,
  quick_typing: genQuickTyping,
  stop_the_bar: genStopTheBar,
  pump_balloon: genPumpBalloon,
  whack_a_bug: genWhackABug,
  vault_dial: genVaultDial,
  steady_tilt: genSteadyTilt,
  flash_memory: genFlashMemory,
  missing_item: genMissingItem,
  quick_maze: genQuickMaze,
  upside_down_read: genUpsideDownRead,
  shadow_match: genShadowMatch,
  rapid_true_false: genRapidTrueFalse,
  pair_match: genPairMatch,
  no_tone_trap: genNoToneTrap,
  category_imposter: genCategoryImposter,
  letter_count: genLetterCount,
  forced_rps: genForcedRps,
  alarm_snooze: genAlarmSnooze,
  charge_battery: genChargeBattery,
  target_pass: genTargetPass,
  clean_mud: genCleanMud,
};

let challengeInstanceCounter = 0;

export function generateChallenge(type: ChallengeType, rng: Rng = Math.random): ChallengeInstance {
  const data = GENERATORS[type](rng) as ChallengeData;
  challengeInstanceCounter += 1;
  const randomPart = Math.floor(rng() * 0xffffff)
    .toString(36)
    .padStart(4, '0');
  return {
    id: `ch-${type}-${challengeInstanceCounter.toString(36)}-${randomPart}`,
    type,
    difficulty: CHALLENGE_CATALOG[type].difficulty,
    data,
  };
}

/* ------------------------------------------------------------------ */
/* Fisher-Yates Shuffle Bag — no repeats until the pool is exhausted   */
/* ------------------------------------------------------------------ */

export class ShuffleBag {
  private mode: ChallengeMode;
  private rng: Rng;
  private bag: ChallengeType[] = [];
  private lastDrawn: ChallengeType | null = null;
  private served: ChallengeType[] = [];

  constructor(mode: ChallengeMode, rng: Rng = Math.random) {
    this.mode = mode;
    this.rng = rng;
  }

  /** Active pool for the current mode. */
  get pool(): ChallengeType[] {
    return challengePool(this.mode);
  }

  /** How many types have been drawn since the current bag was filled. */
  get drawnCount(): number {
    return this.served.length;
  }

  setMode(mode: ChallengeMode): void {
    if (mode === this.mode) return;
    this.mode = mode;
    this.bag = [];
    this.lastDrawn = null;
    this.served = [];
  }

  /** Swap in a fresh unplayed bag (called when a new game starts). */
  reset(): void {
    this.bag = [];
    this.lastDrawn = null;
    this.served = [];
  }

  next(): ChallengeType {
    if (this.bag.length === 0) {
      const refill = shuffleWithRng(this.rng, this.pool);
      // Avoid an immediate repeat across bag boundaries when possible.
      if (refill.length > 1 && this.lastDrawn !== null && refill[refill.length - 1] === this.lastDrawn) {
        const first = refill[0];
        refill[0] = refill[refill.length - 1];
        refill[refill.length - 1] = first;
      }
      this.bag = refill;
      this.served = [];
    }
    const type = this.bag.pop()!;
    this.lastDrawn = type;
    this.served.push(type);
    return type;
  }
}
