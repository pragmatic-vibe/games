import type { Punishment } from './types';

/** 25 safe, silly Vietnamese party punishments shown when the bomb explodes. */
export const PUNISHMENTS: Punishment[] = [
  { id: 'water', emoji: '🥤', text: 'Uống 1 ngụm nước thật to rồi nói “xong rồi!”' },
  { id: 'pickup-line', emoji: '🌹', text: 'Nói 1 câu thả thính sến nhất bạn từng biết.' },
  { id: 'reverse-name', emoji: '🔁', text: 'Đọc ngược tên đầy đủ của bạn trong 3 giây.' },
  { id: 'treat-drink', emoji: '💸', text: 'Bao ly nước tiếp theo cho người ngồi cạnh.' },
  { id: 'animal-voice', emoji: '🐄', text: 'Giả tiếng 1 con vật trong 3 giây.' },
  { id: 'dance', emoji: '🕺', text: 'Nhảy 5 giây không nhạc theo điệu bạn tự nghĩ ra.' },
  { id: 'sing', emoji: '🎤', text: 'Hát to câu đầu tiên của bài hát yêu thích.' },
  { id: 'robot-bom', emoji: '🤖', text: 'Nói “Tui là người giữ bom chuyên nghiệp” bằng giọng người máy.' },
  { id: 'joke', emoji: '🧊', text: 'Kể 1 câu chuyện cười nhạt trong 10 giây.' },
  { id: 'pose', emoji: '📸', text: 'Tạo dáng chụp ảnh siêu ngầu và giữ nguyên 5 giây.' },
  { id: 'frog', emoji: '🐸', text: 'Bắt chước tiếng ếch kêu 3 lần.' },
  { id: 'hungry-cat', emoji: '🐱', text: 'Đóng vai một con mèo đang bị đói trong 5 giây.' },
  { id: 'five-dishes', emoji: '🍲', text: 'Kể tên 5 món ăn trong 5 giây, không được lặp lại.' },
  { id: 'opera-birthday', emoji: '🎭', text: 'Hát “Chúc mừng sinh nhật” bằng giọng opera.' },
  { id: 'duck-walk', emoji: '🦆', text: 'Đi vòng quanh phòng như con vịt trong 5 bước.' },
  { id: 'villain-laugh', emoji: '😈', text: 'Cười thật to kiểu phản diện trong 3 giây.' },
  { id: 'slogan', emoji: '📣', text: 'Tạo 1 câu slogan cổ vũ cho chính mình thật máu lửa.' },
  { id: 'potato-poem', emoji: '🥔', text: 'Nói 1 câu thơ tự chế về củ khoai.' },
  { id: 'three-compliments', emoji: '💖', text: 'Khen 1 người trong phòng bằng 3 tính từ có vần với nhau.' },
  { id: 'whisper-bomb', emoji: '🤫', text: 'Nói “bom nổ trên tay” bằng giọng thỏ thẻ nhất có thể.' },
  { id: 'hands-up', emoji: '🙌', text: 'Giơ 2 tay lên trời và hô “Tui thua rồi!” thật biểu cảm.' },
  { id: 'three-beef', emoji: '🍜', text: 'Kể tên 3 món ăn có chữ “bò” trong 5 giây.' },
  { id: 'baby-voice', emoji: '🍼', text: 'Nói một câu bất kỳ bằng giọng trẻ con đang làm nũng.' },
  { id: 'countdown-hero', emoji: '🦸', text: 'Đếm ngược từ 10 về 1 bằng giọng cực kỳ hùng hồn.' },
  { id: 'rooster', emoji: '🐔', text: 'Giả tiếng gà gáy 2 lần thật vang.' },
];

/** Pick a random punishment, avoiding the previous one when possible. */
export function pickPunishment(rng: () => number = Math.random, avoidId?: string | null): Punishment {
  const pool = avoidId ? PUNISHMENTS.filter((item) => item.id !== avoidId) : PUNISHMENTS;
  const list = pool.length > 0 ? pool : PUNISHMENTS;
  return list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
}

export function findPunishment(id: string): Punishment | null {
  return PUNISHMENTS.find((item) => item.id === id) ?? null;
}
