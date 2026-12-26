import { formatSeconds } from './utils';
import type { RaceResults } from './types';

/** Plain-text result formatted with emoji + line breaks for Zalo / Messenger. */
export function buildResultCopyText(results: RaceResults): string {
  const lines: string[] = [];
  lines.push('🐄💨 ĐUA BÒ ỤM BÒ — KẾT QUẢ 🏆');
  lines.push(`🏆 Quán quân: ${results.winner.name} (về đích ${formatSeconds(results.winnerTimeMs)})`);
  lines.push(`⏱️ Tổng thời gian: ${formatSeconds(results.totalTimeMs)} · Mã may mắn #${results.seed}`);

  const podium = results.standings.slice(0, 3);
  const medals = ['🥇', '🥈', '🥉'];
  if (results.mode === 'ranking') {
    lines.push('');
    lines.push('📊 Xếp hạng toàn bộ:');
    results.standings.forEach((standing, index) => {
      const icon = medals[index] ?? `${index + 1}.`;
      const time = standing.finishTimeMs !== null ? ` — ${formatSeconds(standing.finishTimeMs)}` : '';
      lines.push(`${icon} ${standing.name}${time}`);
    });
  } else {
    lines.push('');
    lines.push('🏁 Bục vinh quang:');
    podium.forEach((standing, index) => {
      const time = standing.finishTimeMs !== null
        ? ` — ${formatSeconds(standing.finishTimeMs)}`
        : ` — ${Math.max(1, Math.min(100, Math.round(standing.progress * 100)))}% đường đua`;
      lines.push(`${medals[index] ?? `${index + 1}.`} ${standing.name}${time}`);
    });
    if (results.standings.length > 3) {
      const rest = results.standings.slice(3, 6).map((standing, index) => `${index + 4}. ${standing.name}`);
      lines.push(`🐮 Còn lại: ${rest.join(' · ')}${results.standings.length > 6 ? ' · ...' : ''}`);
    }
  }

  lines.push('');
  lines.push('Rủ hội bạn mở link chia sẻ đua tiếp cho vui nhé! 🐮✨');
  return lines.join('\n');
}
