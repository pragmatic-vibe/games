# Games — bộ sưu tập game web cho hội bạn

Monorepo chứa các game web tự làm: mỗi game là một dự án Next.js độc lập trong thư mục riêng, dùng chung tinh thần **static/Cloudflare-friendly · realtime qua Supabase · không cần backend riêng**.

## Các game

| Thư mục | Game | Mô tả ngắn | Bản live |
| --- | --- | --- | --- |
| [`chess/`](./chess) | **Bàn Cờ** — Caro & Cờ Vua | Caro 15×15 / 19×19 (Freestyle & Chặn 2 đầu) và Cờ Vua chuẩn quốc tế cho 2 người: online qua link mời, chơi chung máy, khán giả xem cùng, reaction, đồng hồ mỗi lượt. | https://ban-co.pages.dev |
| [`cow-race/`](./cow-race) | **Đua Bò ỤM BÒ** | Vòng quay đua bò 2D vui nhộn trên canvas, có phòng xem chung trực tuyến (Watch Party) và lưu kết quả bằng `localStorage`. | https://cow-race.pages.dev |
| [`hot-potato/`](./hot-potato) | **BOM NỔ TRÊN TAY** — Hot Potato Party | Game tiệc truyền bom, 35 mini-game thử thách siêu tốc và thẻ hình phạt hài hước; chơi nhiều người qua Supabase Realtime. | https://hot-potato-qpq.pages.dev |

> **Bomberman** nằm ở repo riêng: [`pragmatic-vibe/bomberman`](https://github.com/pragmatic-vibe/bomberman).

## Công nghệ chung

- **Next.js (App Router) + TypeScript strict + Tailwind CSS v4** (shadcn/ui style components, lucide-react)
- **Supabase Realtime** (Broadcast + Presence) cho phòng online, có fallback `BroadcastChannel` giữa các tab khi chưa cấu hình hoặc mất kết nối
- **Web Audio API** tổng hợp âm thanh (không dùng file mp3)
- **Cloudflare Pages** cho bản static export; không cần database hay server riêng

## Cấu trúc

```
games/
├── chess/        # Bàn Cờ — Caro & Cờ Vua (Cloudflare Pages: ban-co)
├── cow-race/     # Đua Bò ỤM BÒ (Cloudflare Pages: cow-race)
├── hot-potato/   # Hot Potato Party (Cloudflare Pages: hot-potato)
└── README.md
```

Mỗi thư mục có `README.md`, `package.json` và `pnpm-lock.yaml` riêng — vào đúng thư mục game để chạy.

## Chạy local

Yêu cầu: Node.js 20+ và pnpm.

```bash
cd chess        # hoặc cow-race / hot-potato
pnpm install
pnpm dev        # mặc định http://localhost:3000
pnpm test       # unit tests (nếu có)
pnpm build      # build production
```

Mỗi game có `.env.example`; copy thành `.env.local` và điền Supabase URL + anon key nếu muốn phòng online đồng bộ giữa nhiều máy. Không có biến môi trường vẫn chạy được local và fallback giữa các tab cùng trình duyệt.

## Kiểm thử & deploy

Xem hướng dẫn chi tiết trong README từng game. Tóm tắt:

- **chess**: `pnpm typecheck && pnpm test` (55 test), `pnpm pages:build`, `pnpm deploy` → Cloudflare Pages project `ban-co`
- **cow-race**: `pnpm test` (38 test), `pnpm build`, deploy Cloudflare Pages project `cow-race`
- **hot-potato**: `pnpm build`, deploy Cloudflare Pages project `hot-potato` (domain `hot-potato-qpq.pages.dev`)

## Ghi chú bảo mật

Các file `.env.local`, `.dev.vars`, `.env*` (trừ `.env.example`), `.next/`, `out/`, `node_modules/`, `.wrangler/` đều nằm trong `.gitignore` và không được đưa lên repo. Repo này là **private**; không commit khoá bí mật (service role key, token…) vào mã nguồn.
