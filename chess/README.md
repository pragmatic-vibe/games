# Bàn Cờ — Caro & Cờ Vua trực tuyến cho hai người

Web app chơi **Caro (Gomoku)** và **Cờ Vua** cho 2 người: chơi online qua link mời (Supabase Realtime Broadcast + Presence), chơi chung một máy (pass & play), hoặc ngồi xem với tư cách khán giả. Kiến trúc plugin-first để thêm bàn cờ mới mà không sửa phòng chơi.

- Next.js 16 (App Router) + TypeScript strict + Tailwind CSS v4
- `chess.js` cho luật cờ vua chuẩn quốc tế
- Âm thanh tổng hợp bằng Web Audio API (không dùng file mp3)
- Static export, deploy trực tiếp lên Cloudflare Pages (`ban-co`)

## Tính năng

### Phòng chơi & realtime
- Tạo phòng online bằng một cú bấm → nhận link mời `/room?id=...&game=...`; người mở link thứ hai tự vào ghế P2, người thứ ba trở thành khán giả.
- Đồng bộ nước đi, trạng thái, reaction, đổi bàn, cầu hòa, xin hoàn tác, đầu hàng, ván mới qua Supabase Realtime.
- **Host-authoritative reducer**: người vào phòng sớm nhất làm chủ phòng, xử lý intent và phát snapshot có số phiên bản; host rời phòng thì người kế tiếp tự động tiếp quản (host migration).
- Khóa theo lượt: chỉ người chơi đang tới lượt mới bấm được; khán giả xem read-only nhưng vẫn gửi reaction được.
- **Đồng hồ mỗi lượt**: 0 (không giới hạn), 15, 30 hoặc 60 giây; hết giờ thua ngay. Đồng hồ không reset khi nhận snapshot không đổi lượt.
- **Reaction nổi**: thả emoji + câu thoại, hiển thị đồng bộ với mọi người trong phòng.
- **Fallback không cần cấu hình**: nếu thiếu biến môi trường Supabase, phòng online vẫn đồng bộ giữa các tab cùng trình duyệt qua `BroadcastChannel` + `localStorage`; khi mất kết nối Supabase sẽ tự chuyển sang fallback.
- URL sạch, canonical hóa bằng `history.replaceState`: `?id=<mã>&game=caro|chess&rule=...&size=...&turn=...`, `mode=local` cho chế độ chung máy.
- Giao diện responsive, chạm thoải mái trên điện thoại; tông màu giấy ấm + xanh ngọc, font Be Vietnam Pro / Lora.
- Trên desktop, cả bàn chơi, điều khiển và thanh reaction vừa khít trong một màn hình: bàn cờ tự co theo chiều cao cửa sổ, trang không phải cuộn; reaction luôn ghim ở đáy cột phải (trên mobile đưa lên ngay dưới thẻ trạng thái).

### Caro
- Bàn **15×15** hoặc **19×19**.
- Hai luật: **Freestyle** (từ 5 quân trở lên) và **Chặn 2 đầu** (Caro Việt: đúng 5 quân liên tiếp, hở ít nhất 1 đầu; chuỗi 6+ quân hoặc bị chặn kín hai đầu không tính thắng).
- Đánh dấu nước vừa đi (chấm cam), tô sáng đường thắng và quân thắng.
- Thu phóng bàn cờ 100–175% kèm khung cuộn/cử chỉ kéo bàn, nút đưa về kích thước vừa màn hình.

### Cờ Vua
- Luật đầy đủ nhờ `chess.js`: nhập thành, bắt tốt qua đường, phong cấp (modal chọn Hậu / Xe / Tượng / Mã), chiếu tướng, chiếu bí, hòa (stalemate, 50 nước, lặp thế, thiếu lực lượng).
- Gợi ý nước hợp lệ khi chọn quân, tô ô đang chọn, vua bị chiếu, nước vừa đi.
- Lật bàn cờ, biên bản nước đi SAN, quân đã bắt và chênh lệch chất.

### Điều khiển chung
- Xin **hoàn tác** / đồng ý hoặc từ chối; **cầu hòa** / đồng ý hoặc từ chối; **đầu hàng**; **ván mới** (xin rematch có chấp nhận/từ chối).
- **Đổi bàn giữa ván** (Caro ↔ Cờ Vua) có hộp thoại xác nhận, đồng bộ cho cả phòng.
- Chế độ **chung một máy**: hoàn tác, cầu hòa, đầu hàng, ván mới áp dụng ngay lập tức.
- Bật/tắt âm thanh (lưu lựa chọn trong `localStorage`), toast thông báo trạng thái phòng.

## Bắt đầu nhanh

```bash
pnpm install
cp .env.example .env.local   # điền Supabase URL + anon key (không bắt buộc để chạy local)
pnpm dev                     # http://localhost:3000
```

Biến môi trường (xem `.env.example`):

| Biến | Ý nghĩa |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL project Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Anon/public key của project Supabase |

Không cần tạo bảng, SQL, Auth hay RLS — chỉ dùng kênh Broadcast + Presence của Supabase Realtime. Thiếu biến môi trường vẫn chơi online được giữa các tab cùng trình duyệt (fallback).

## Scripts

| Lệnh | Tác dụng |
| --- | --- |
| `pnpm dev` | Chạy dev server |
| `pnpm build` / `pnpm start` | Build và chạy server Next.js thường |
| `pnpm typecheck` | Kiểm tra TypeScript nghiêm ngặt |
| `pnpm test` | Chạy 55 unit test (Vitest) |
| `pnpm pages:build` | Build static export ra `out/` (`NEXT_OUTPUT=export`) |
| `pnpm pages:dev` | Build static export rồi chạy thử bằng `wrangler pages dev` |
| `pnpm deploy` | Build static export rồi deploy lên Cloudflare Pages project `ban-co` |

## Kiến trúc

```
src/
├── app/
│   ├── layout.tsx            # Font, metadata, Toaster
│   ├── page.tsx              # Trang chủ / Lobby
│   ├── room/page.tsx         # Phòng chơi (client, đọc config từ query)
│   └── globals.css           # Theme tokens Tailwind v4 + style bàn cờ
├── core/
│   ├── types.ts              # GameEngine<TState,TMove>, RoomConfig/Snapshot/Intent, helper URL
│   ├── game-registry.ts      # Đăng ký plugin Caro & Cờ Vua
│   ├── room-logic.ts         # Pure reducer: intent → snapshot, timeout, chấp nhận snapshot
│   ├── room-sync.ts          # Supabase Broadcast+Presence, fallback BroadcastChannel, mã phòng
│   ├── use-room.ts           # Hook React điều phối phòng, đồng hồ, âm thanh, reaction
│   ├── timer.ts              # Đồng hồ lượt (format, urgency, carry remaining)
│   ├── sound.ts              # Web Audio synth (place, capture, check, win, draw...)
│   └── utils.ts              # cn, copy, hash, token
├── games/
│   ├── caro/
│   │   ├── engine.ts         # Luật Caro, phát hiện thắng, serialize/deserialize
│   │   └── CaroBoard.tsx     # Bàn cờ + info panel
│   └── chess/
│       ├── engine.ts         # Adapter chess.js, trạng thái, quân bắt, SAN
│       └── ChessBoard.tsx    # Bàn cờ + modal phong cấp + info panel
├── components/
│   ├── Lobby.tsx             # Chọn bàn, luật, thời gian, tạo/vào phòng
│   ├── RoomArena.tsx         # Khung phòng: URL, trạng thái, board, sidebar, reaction
│   ├── RoomHeader.tsx        # Header phòng, người chơi, khán giả, copy link mời
│   ├── GameControls.tsx      # Hoàn tác / cầu hòa / đầu hàng / ván mới / đổi bàn
│   ├── QuickReactions.tsx    # Reaction nổi
│   └── ui/                   # shadcn/ui style: button, card, dialog, input, badge...
```

### Hợp đồng plugin

Mỗi game cung cấp một `GameEngine<TState, TMove>` thuần (không phụ thuộc React):

```ts
interface GameEngine<TState, TMove> {
  createInitialState(config: RoomConfig): TState;
  getTurn(state: TState): PlayerSlot;
  getLegalMoves(state: TState, player: PlayerSlot): TMove[];
  applyMove(state: TState, move: TMove, player: PlayerSlot): TState;
  getStatus(state: TState): GameStatus;
  undo(state: TState): TState | null;
  rematch(state: TState, config: RoomConfig): TState;
  historyLength(state: TState): number;
  serialize(state: TState): unknown;
  deserialize(raw: unknown, config: RoomConfig): TState | null;
}
```

Trạng thái game được serialize thành JSON nằm trong `RoomSnapshot`; vì vậy phòng chơi, đồng bộ, hoàn tác, cầu hòa, timeout và đổi bàn đều hoạt động giống nhau cho mọi game. Thêm game mới = viết engine + component bàn cờ + metadata + đăng ký trong `game-registry.ts` (và bổ sung lựa chọn game trong Lobby).

### Đồng bộ phòng

- **Authority**: người trong phòng có `joinedAt` sớm nhất (rồi tới `clientId`) là host — hàm `pickHostId`. Client không phải host gửi `hello` / `request_state` định kỳ để nhận snapshot; host phát snapshot sau mỗi intent.
- **Intent** (gửi từ client lên host): `move`, `undo_request` / `respond_undo`, `draw_offer` / `respond_draw`, `rematch_offer` / `respond_rematch`, `resign`, `switch_game`. Ngoài ra có các message `state` (snapshot từ host), `reaction`, `hello` và `request_state`.
- **Host reducer** `applyRoomIntent(...)` là hàm thuần, có test đầy đủ; host cũng lưu snapshot mới nhất vào `localStorage` để khôi phục khi tải lại trang.
- **Chấp nhận snapshot**: client chỉ nhận snapshot từ authority hợp lệ với `version` lớn hơn hoặc bằng phiên bản hiện tại (bằng nhau để client vừa tự nhận authority tạm thời chịu nhường snapshot thật).
- **Đồng hồ**: host/local áp dụng kết quả hết giờ; snapshot đổi lượt reset đồng hồ, snapshot không đổi lượt mang theo thời gian còn lại (`carryTurnClock`).

## Kiểm thử

```bash
pnpm typecheck && pnpm test
```

55 test trải trên 5 file:

| File | Nội dung |
| --- | --- |
| `src/games/caro/engine.test.ts` (14) | Đặt quân, luân phiên lượt, thắng 5 quân, overline, chặn 2 đầu, bàn 19×19, hoàn tác, serialize |
| `src/games/chess/engine.test.ts` (15) | Nước hợp lệ, nhập thành, bắt tốt qua đường, phong cấp, chiếu/chiếu bí, các trường hợp hòa, quân bắt, hoàn tác, serialize |
| `src/core/room-logic.test.ts` (14) | Áp dụng intent, lượt/khóa lượt, hoàn tác, cầu hòa, đầu hàng, rematch, đổi bàn, timeout, chấp nhận snapshot, helper local |
| `src/core/timer.test.ts` (6) | Định dạng đồng hồ, ngưỡng cảnh báo, đồng hồ chuyển lượt |
| `src/core/room-sync.test.ts` (6) | Chuẩn hóa/kiểm tra mã phòng, trích mã từ link, chọn host, sắp xếp participant |

Ngoài ra đã kiểm thử thủ công bằng trình duyệt (headless Chrome qua CDP): luồng local (Caro 19×19 luật Chặn 2 đầu, thắng + highlight, zoom, hoàn tác, cầu hòa, ván mới; Cờ Vua đi quân, gợi ý nước, phong cấp, lật bàn, đầu hàng, ván mới), luồng online 3 người (host/guest/khán giả, khóa lượt, reaction, hoàn tác, cầu hòa, rematch, đổi bàn, đầu hàng, timeout 15 giây) và bố cục mobile 390×844 — không có lỗi console.

## Triển khai lên Cloudflare Pages

Project đã cấu hình sẵn cho Cloudflare Pages tĩnh (`wrangler.jsonc`: project `ban-co`, output `./out`; `public/_headers` cache asset `_next/static`).

```bash
# Lần đầu: tạo project Pages (nếu chưa có)
pnpm exec wrangler pages project create ban-co --production-branch main --force

# Build static export + deploy
pnpm deploy
```

Lưu ý:
- Static export chỉ gồm `/` và `/room` (đọc tham số qua query string), không cần Functions hay server runtime.
- Biến `NEXT_PUBLIC_*` được nhúng lúc build; đặt chúng trong `.env.local` (hoặc `.env.production`) trước khi chạy `pnpm deploy`.
- Kiểm tra bản build tĩnh tại máy: `pnpm pages:build && pnpm exec wrangler pages dev out`.
- Nếu tên `ban-co` đã bị chiếm trên `pages.dev`, Cloudflare sẽ cấp hậu tố khác; khi đó cập nhật `--project-name` nếu đổi tên project.

## Ghi chú thiết kế

- Không có backend riêng: toàn bộ luật chơi và đồng bộ chạy ở client, phù hợp game 2 người chơi tin cậy qua link mời.
- Mã phòng gồm 5 ký tự chữ thường + số, dễ đọc qua tin nhắn; ô nhập "Vào phòng" chấp nhận cả mã lẫn link mời đầy đủ.
- Âm thanh chỉ phát sau thao tác người dùng (unlock AudioContext) và có nút tắt nhanh trên header.
