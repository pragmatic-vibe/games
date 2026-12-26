# 🐄 Đua Bò ỤM BÒ

Vòng quay đua bò 2D vui nhộn cho hội bạn — **Next.js + TypeScript + Tailwind CSS + shadcn/ui + HTML5 Canvas**, có **phòng xem chung trực tuyến (Watch Party Rooms)** qua **Supabase Realtime Broadcast + Presence**. Không cần backend riêng, không cần database, không cần custom WebSocket server: mọi thứ chạy trên trình duyệt, tự lưu bằng `localStorage`, chia sẻ đường đua bằng link và cả phòng cùng xem đúng một cuộc đua.

## Chạy dự án

```bash
pnpm install
pnpm dev        # http://localhost:3000
pnpm build      # build production (Next.js)
pnpm start      # chạy bản production (Node)
pnpm test       # 38 unit test cho engine, link chia sẻ, kết quả, phòng Realtime
pnpm typecheck
pnpm pages:build # build static export ra out/ cho Cloudflare Pages
pnpm pages:dev   # build static + chạy thử bằng wrangler pages dev
pnpm deploy      # build static + deploy lên Cloudflare Pages
```

### Deploy lên Cloudflare Pages

- **Live:** https://cow-race.pages.dev
- Toàn bộ trang là client-side (`/`, `/room`) nên được **static export** (`NEXT_OUTPUT=export next build` → `out/`) và host trên **Cloudflare Pages**:
  - `wrangler.jsonc`: cấu hình Pages (`name: cow-race`, `pages_build_output_dir: ./out`).
  - `public/_redirects`: rewrite `/room/*` → `/room/ 200` để mọi link `/room/cow-xxxx` đều trả về shell tĩnh `/room/` (URL vẫn giữ nguyên mã phòng).
  - `public/_headers`: cache immutable cho `/_next/static/*`.
  - `components/room-shell.tsx`: đọc mã phòng từ URL thật (`window.location.pathname`) rồi kiểm tra env và render `RoomExperience` / `RoomFallback`.
  - `next.config.ts`: khi không export (dev / Node) tự rewrite `/room/:roomId` → `/room` để chạy local giống production.
  - `public/sounds/cow/dragon-studio-cow-moo-1-472361.mp3`: được copy nguyên vào `out/sounds/cow/` khi export.
- **Lệnh deploy:** `pnpm deploy` (hoặc `wrangler pages deploy out --project-name cow-race --branch main`; cần đăng nhập Wrangler: `pnpm exec wrangler login`).
- `NEXT_PUBLIC_*` được nhúng lúc build — cấu hình Supabase Realtime trong `.env.local` **trước khi** chạy `pnpm deploy`. Bản live đã được cấu hình sẵn Supabase Realtime.
- Ghi chú: game thuần client nên bản static export trên Pages không cần server runtime/Worker; nếu sau này thêm SSR/API routes hãy chuyển sang Workers + `@opennextjs/cloudflare`.

### Bật phòng xem chung (Supabase Realtime)

Chế độ một màn hình ở trang chủ hoạt động ngay không cần cấu hình. Để bật **Tạo phòng đua mới** và route `/room/[roomId]`:

1. Tạo project miễn phí tại [supabase.com](https://supabase.com).
2. Copy **Project URL** và **anon/public key** ở **Project Settings → API**.
3. Tạo `.env.local` (xem mẫu trong [`.env.example`](./.env.example)):

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
```

4. Khởi động lại `pnpm dev` (hoặc build/deploy lại vì `NEXT_PUBLIC_*` được nhúng lúc build).

Không cần tạo bảng, SQL, bật Auth hay cấu hình RLS: phòng dùng **Broadcast + Presence** trên channel `cow-race-room:<roomId>` với anon key công khai. Hai biến này an toàn khi lộ trong bundle trình duyệt.

> Nếu chưa cấu hình Supabase, trang chủ hiển thị thông báo hướng dẫn và nút tạo phòng được vô hiệu hoá; mở `/room/[roomId]` sẽ tự chuyển về **chế độ một màn hình** kèm ghi chú rõ ràng.

## Tính năng

### Chế độ một màn hình (trang chủ)

- **Thiết lập đường đua**: nhập 2–80 chú bò (mỗi dòng một tên), mẫu nhanh *Ai trả tiền cà phê? / Trưa nay ăn gì? / Chốt lịch cuối tuần*, thời lượng 10s / 20s / 35s, chế độ **Chọn 1 người thắng** hoặc **Xếp hạng toàn bộ**, công tắc loại quán quân, trộn danh sách, tạo link chia sẻ đường đua.
- **Engine đua bò 2D trên Canvas**: 8 bảng màu bò + phụ kiện random, đồng cỏ, hoa dại, vũng bùn, hàng rào, mây trôi parallax, bảng `XUẤT PHÁT` / `VỀ ĐÍCH`, camera mượt, thanh tiến độ mini, **slow-motion + zoom điện ảnh** khi top 2–3 chú bò vào 100px cuối.
- **Hỗn loạn trên đường đua**: `ỤM BÒ! TĂNG TỐC!`, `Đang gặm cỏ...`, `Trượt bùn!`, `Húc đít!` cùng **rubber-banding** giữ đàn bò bám sát tới 20% cuối đường đua.
- **Kết quả & vinh danh**: modal quán quân có confetti, cúp, preview bò thắng, bục vinh quang Top 3 (và bảng xếp hạng đầy đủ ở chế độ xếp hạng), **Đua lại**, **Loại quán quân & Đua tiếp**, **Copy kết quả** cho Zalo/Messenger.
- **Âm thanh Web Audio + tiếng bò thu sẵn**: beep đếm ngược, fanfare + vỗ tay khi thắng, chuông leng keng khi tăng tốc và **tiếng bò kêu thật** (`public/sounds/cow/dragon-studio-cow-moo-1-472361.mp3`, decode vào Web Audio buffer rồi phát qua master gain) — chỉ phát khi **ỤM BÒ! bắt đầu đua** và mỗi lần bò **ỤM BÒ! TĂNG TỐC!**; có nút **Bật/Tắt âm thanh**.

### Phòng xem chung — `/room/[roomId]`

- **Tạo phòng & link mời**: bấm **Tạo phòng đua mới** ở trang chủ → sinh mã ngắn ngẫu nhiên dạng `cow-4f9k`, lưu `hostId` bí mật vào `localStorage` theo phòng rồi chuyển chủ phòng tới `/room/cow-4f9k`. Trong phòng có nút **Copy link mời bạn bè** nổi bật kèm badge **👀 N người đang xem** (Presence, tính cả chủ phòng) và chấm trạng thái **Đã kết nối / Đang kết nối lại...**.
- **Phân quyền Host / Viewer**:
  - **Chủ phòng**: toàn quyền sửa danh sách bò, thời lượng, chế độ, công tắc loại quán quân, trộn danh sách, **Đặt lại phòng** (bấm 2 lần để tránh nhầm), và nút **Bắt đầu đua!**.
  - **Người xem**: chỉ xem, thấy banner trạng thái phòng (*“Đang chờ chủ phòng bắt đầu cuộc đua...”*, *“Cuộc đua đang diễn ra!”*, *“Đã có kết quả!”*), danh sách bò ở chế độ chỉ đọc và trạng thái đồng bộ. Không thể sửa danh sách hay bắt đầu đua; trong modal kết quả các nút bắt đầu ván tiếp bị khoá kèm chú thích “Chỉ chủ phòng mới có thể…”. Người xem có thể đóng modal và bấm **Xem lại kết quả** khi muốn.
- **Đồng bộ cuộc đua deterministic**:
  - Engine dùng PRNG **Mulberry32** theo `seed` + bước cố định 1/60s → cùng `seed`, danh sách bò, thời lượng và chế độ luôn cho cùng sự kiện, cùng thứ hạng, cùng chú bò vô địch trên mọi máy.
  - Khi chủ phòng bấm **Bắt đầu đua!**, host sinh `seed` số + `startAt = hiện tại + 3000ms` và broadcast **`RACE_START`** với `{ raceId, roomId, hostId, seed, cows, durationSec, mode, removeWinner, startAt, sentAt }`.
  - Mọi client (host + viewer) nhận `RACE_START`: đồng bộ mốc đếm ngược 3-2-1-ỤM BÒ theo `startAt` (quy đổi theo độ lệch `startAt - sentAt` để không bị lệch giờ giữa các máy), rồi tự mô phỏng đúng cùng một cuộc đua trên Canvas bằng `seed` chung.
  - **`HOST_SYNC`** mang toàn bộ trạng thái phòng (`rev`, `hostNow`, `phase`, `cows`, `durationSec`, `mode`, `removeWinner`, `race`, `results`): host phát mỗi khi sửa danh sách bò / đổi cấu hình / bắt đầu / kết thúc / đặt lại phòng, và **gửi ngay khi có người xem mới tham gia qua Presence** (hoặc khi viewer gửi `REQUEST_SYNC`). Người vào muộn giữa cuộc đua sẽ tự fast-forward engine tới đúng thời điểm hiện tại; vào sau khi đã có kết quả sẽ thấy ngay modal quán quân.
- **Kết nối lại mượt mà**: Supabase channel tự động resubscribe khi lỗi/timeout; trạng thái hiển thị rõ; host gửi lại toàn bộ trạng thái khi có kết nối trở lại; viewer gửi `REQUEST_SYNC` sau khi subscribe để bắt kịp ngay.

### Giao thức Realtime

| Event | Ai gửi | Payload chính |
| --- | --- | --- |
| `HOST_SYNC` | Host | `{ roomId, hostId, rev, hostNow, phase, cows, durationSec, mode, removeWinner, race, results }` |
| `RACE_START` | Host | `{ raceId, roomId, hostId, seed, cows, durationSec, mode, removeWinner, startAt, sentAt }` |
| `REQUEST_SYNC` | Viewer | `{ from }` |
| Presence `sync` | Supabase | Mỗi client `track({ clientId, role, joinedAt })` |

> Lưu ý: đây là phòng chơi vui không có backend xác thực. Quyền host được khoá theo UI + `hostId` bí mật trong `localStorage` của chủ phòng và `hostId` công khai trong payload đồng bộ; người rành kỹ thuật có thể can thiệp trình duyệt nếu cố tình phá, phù hợp cho game giải trí nội bộ.

## Chia sẻ đường đua một màn hình

Nút **Tạo link chia sẻ** (và **Copy link mời** của phòng) mã hoá dữ liệu vào query string:

```
/?e=<base64url danh sách>&seed=<số>&duration=<10|20|35>&mode=<winner|ranking>
/room/<roomId>
```

Seed của phòng được sinh ngẫu nhiên mỗi ván và phát trong `RACE_START`; ai vào cùng phòng đều nhận đúng seed + `startAt` đó.

## Cấu trúc chính

```
app/
  page.tsx               # Trang chủ (một màn hình + CTA tạo phòng)
  room/page.tsx          # Shell tĩnh cho mọi URL /room/<id> (đọc id từ pathname)
  layout.tsx, globals.css, icon.svg
components/
  cow-race-app.tsx       # Local single-screen app + nút tạo phòng + helper env
  app-header.tsx         # Header thương hiệu dùng chung
  race-canvas.tsx        # Canvas 2D, camera, parallax, bò, bong bóng, HUD, slow-mo, sync countdown & catch-up
  setup-panel.tsx        # Thiết lập đường đua (host/local)
  winner-dialog.tsx      # Modal quán quân, confetti, podium, copy kết quả
  room-experience.tsx    # Watch-party: host/viewer, HOST_SYNC, RACE_START, Presence
  room-fallback.tsx      # Fallback chế độ một màn hình khi chưa cấu hình Supabase
  room-shell.tsx         # Đọc mã phòng từ URL thật, chọn RoomExperience / RoomFallback
  share-dialog.tsx, cow-avatar.tsx, hint.tsx, ui/...
lib/
  race-engine.ts         # Engine mô phỏng thuần TS, deterministic bằng Mulberry32
  sound.ts               # Web Audio SFX + tiếng bò thu sẵn
  supabase.ts            # Đọc env & lazy browser client (Broadcast + Presence)
  room-types.ts          # Kiểu payload, tên event, helper mốc startAt
  room-utils.ts          # roomId/hostId, Presence, guard payload
  use-room-channel.ts    # Hook Supabase channel: presence, reconnect, broadcast
  results.ts, share.ts, storage.ts, entries.ts, types.ts, utils.ts
  *.test.ts              # 38 unit test Vitest
.env.example             # Mẫu cấu hình Supabase Realtime
wrangler.jsonc           # Cấu hình Cloudflare Pages (pages_build_output_dir: ./out)
public/_redirects        # Cloudflare Pages: /room/* -> /room/ 200
public/_headers          # Cache immutable cho /_next/static/*
public/sounds/cow/       # Tiếng bò thật (mp3) + README
```

Chơi vui là chính — không thu phí, không quảng cáo 💚
