# 💣 BOM NỔ TRÊN TAY — Hot Potato Party

Game tiệc bom nổ trên tay siêu lầy cho hội bạn: một quả bom có **ngòi nổ bí mật** (10–50 giây tuỳ luật) được truyền quanh vòng tròn người chơi. Ai đang giữ bom phải vượt qua **thử thách siêu tốc 2–5 giây** để chuyền đi. Khi ngòi nổ cháy hết → **BÙM!** Người cầm bom mất 1 trái tim (hoặc bị loại nếu hết tim) và nhận **thẻ hình phạt hài hước**. Ai trụ lại cuối cùng là nhà vô địch 🏆

Công nghệ: **Next.js 16 (App Router) · TypeScript strict · Tailwind CSS v4 · shadcn/ui style components · lucide-react · framer-motion · Supabase Realtime (Broadcast + Presence) + fallback BroadcastChannel · Web Audio API (zero asset)**.

## Chạy dự án

```bash
pnpm install
pnpm dev        # http://localhost:3000 (hoặc: pnpm exec next dev -p 3005)
pnpm build      # build production
pnpm start      # chạy bản production
pnpm test       # 23 unit test (35 challenge generators, shuffle bag, game state, punishments)
pnpm typecheck
pnpm pages:build # build static export ra out/ cho Cloudflare Pages
pnpm pages:dev   # build static + chạy thử bằng wrangler pages dev
pnpm deploy      # build static + deploy lên Cloudflare Pages
```

### Bản live — Cloudflare Pages

- **Live:** https://hot-potato-qpq.pages.dev
- Toàn bộ trang là client-side (`/`, `/local`, `/room`) nên được **static export** (`NEXT_OUTPUT=export next build` → `out/`) và host trên **Cloudflare Pages**:
  - `wrangler.jsonc`: cấu hình Pages (`name: hot-potato`, `pages_build_output_dir: ./out`).
  - `public/_redirects`: rewrite `/room/*` → `/room/ 200` để mọi link `/room/bom-xxxx` đều trả về shell tĩnh `/room/` (URL trên thanh địa chỉ vẫn giữ nguyên mã phòng).
  - `public/_headers`: cache immutable cho `/_next/static/*`.
  - `src/components/RoomShell.tsx`: đọc mã phòng từ URL thật (`window.location.pathname`) rồi render `OnlineRoom`.
  - `next.config.ts`: khi không export (dev / Node) tự rewrite `/room/:id` → `/room` để chạy local giống hệt production.
- Lệnh: `pnpm pages:build` · `pnpm pages:dev` · `pnpm deploy` (cần đăng nhập Wrangler: `pnpm exec wrangler login`). Có thể deploy trực tiếp bằng `wrangler pages deploy out --project-name hot-potato --branch main`.
- `NEXT_PUBLIC_*` được nhúng lúc build — cấu hình `.env.local` trước khi `pnpm deploy` để bật Supabase Realtime trên bản live.
- Ghi chú: Cloudflare khuyến nghị Workers (OpenNext) cho Next.js có SSR/API routes; riêng game này thuần client nên bản static export trên Pages là đủ và đơn giản hơn. Nếu sau này thêm server-side/API routes, chuyển lại sang Workers + `@opennextjs/cloudflare`.

## Hai chế độ chơi

### 1. Chơi chung 1 máy — `/local` (Pass & Play)

- Hoạt động ngay, **không cần backend / tài khoản / mạng**.
- Thêm 2–12 người chơi, đổi tên, chọn avatar emoji, chỉnh luật rồi bấm **Bắt đầu!**.
- Chuyền tay nhau chiếc điện thoại / tablet quanh phòng — ai đang cầm máy là người đang giữ bom và làm thử thách trên màn hình.

### 2. Tạo phòng Online — `/room/[id]` (URL luôn dạng `/room/bom-xxxx`)

- Ở trang chủ bấm **Tạo phòng Online** → sinh mã phòng ngắn dạng `bom-84x2` (lưu cờ chủ phòng trong `localStorage`) → chủ phòng đặt tên + avatar để mở phòng và nhận **link mời**.
- Bạn bè mở link, nhập nickname + chọn avatar để vào phòng. Người vào giữa ván sẽ là **khán giả** và tự động được tham gia ván sau.
- **Chỉ chủ phòng** đổi được luật chơi, bấm **Bắt đầu!**, **Chơi tiếp!** sau vụ nổ và **Chơi ván mới!**.
- Trong ván online, **chỉ người đang giữ bom** mới bấm được `ChallengeCard` (thẻ bị `inert` + màn hình hiện “Chỉ X được bấm” cho người khác).
- Đồng bộ trạng thái qua `src/lib/realtime.ts`:
  - **Supabase Realtime** (Broadcast + Presence) nếu có `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` → chơi online nhiều máy thật sự.
  - **Fallback BroadcastChannel + localStorage presence** nếu chưa cấu hình env → vẫn chơi được giữa các tab cùng trình duyệt / cùng máy.
- Chủ phòng lưu snapshot trạng thái vào `localStorage`; tải lại trang vẫn giữ phòng, ngòi nổ tiếp tục chạy đúng thời gian còn lại. Khách vào muộn nhận `state` mới nhất và tự fast-forward.

### Cấu hình Supabase Realtime (không bắt buộc cho `/local`)

1. Tạo project miễn phí tại [supabase.com](https://supabase.com).
2. Copy **Project URL** và **anon/public key** ở **Project Settings → API**.
3. Tạo `.env.local` (xem mẫu `.env.example`):

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
```

Không cần tạo bảng, SQL, Auth hay RLS: chỉ dùng **Broadcast + Presence** trên channel `hot-potato-room:<roomId>`. `NEXT_PUBLIC_*` được nhúng lúc build nên hãy cấu hình trước khi `pnpm build`.

## Luật chơi & thông số

- **2–12 người chơi**, mỗi người **3 trái tim ❤️**. Ngòi nổ nổ → mất 1 tim; hết tim → bị loại (💀). Chỉ còn 1 người sống → nhà vô địch.
- **Ngòi nổ bí mật** (không hiển thị thời gian chính xác — mọi người chỉ cảm nhận qua nhịp tick-tock nhanh dần, bom rung/đỏ dần và màn hình nóng lên):
  - `Nhanh`: 10–20 giây
  - `Vừa`: 15–35 giây
  - `Hồi hộp`: 20–50 giây
- **Kiểu thử thách**:
  - `Hỗn hợp tất cả`: cả 35 loại
  - `Dễ`: 21 loại nhẹ não / phản xạ vừa
  - `Siêu lầy`: 14 loại khó, lầy lội, hỗn loạn
- **Hình phạt hài hước**: bật/tắt trong phần Luật chơi; 25 thẻ hình phạt an toàn, vui nhộn (không bao giờ lặp lại thẻ vừa bốc nếu còn lựa chọn).
- **Chống lặp thử thách**: `ShuffleBag` (Fisher–Yates) — mỗi loại trong pool đang bật xuất hiện đúng 1 lần trước khi xáo lại; không lặp liền kề giữa 2 lượt xáo. Mỗi lần chuyền bom sinh thử thách mới cho người kế tiếp.
- **Chuyền bom**: hoàn thành thử thách → bom sang người kế tiếp (hoặc sang người được chọn với thử thách `target_pass`); ngòi nổ **không reset** khi chuyền.
- **Sai / thao tác lỗi**: buzz + rung màn hình; tùy thử thách sẽ reset tiến độ hoặc cho làm lại.
- **Hiệu ứng âm thanh Web Audio (không dùng file)**:
  - Tick-tock nhịp tim tăng tốc theo độ căng của ngòi nổ
  - Swoosh khi chuyền bom
  - Buzz khi sai
  - **BOOM** nổ lớn + rung màn hình + confetti khi bom nổ
  - Fanfare + vỗ tay khi có nhà vô địch
  - Nút **Tắt/Bật âm thanh** (góc trên bên phải, lưu `localStorage`)

## 35 thử thách (6 nhóm)

| Nhóm | Thử thách |
| --- | --- |
| **A · Não bộ & Phản xạ** (10) | `math` Toán tốc độ · `stroop` Bẫy màu sắc · `reverse_instruction` Đọc kỹ nha! · `fake_math` Câu đố lừa tình · `runaway_button` Nút chạy trốn · `emoji_count` Đếm emoji · `odd_emoji` Kẻ giả mạo · `wire_cut` Cắt dây an toàn · `number_order` Xếp số nhanh · `unscramble_word` Ghép chữ |
| **B · Bấm & Chạm** (5) | `rapid_tap` Đập bom liên hoàn · `panic_slider` Thanh trượt hoảng loạn · `hold_button` Giữ vững tay · `scratch_reveal` Cào lớp băng · `quick_typing` Gõ phím thần tốc |
| **C · Khéo tay & Canh giờ** (5) | `stop_the_bar` Dừng đúng lúc · `pump_balloon` Bơm bóng bay · `whack_a_bug` Đập côn trùng · `vault_dial` Khóa số xoay xở · `steady_tilt` Giữ trứng thăng bằng |
| **D · Trí nhớ & Mắt soi** (5) | `flash_memory` Nhớ 4 số · `missing_item` Cái gì biến mất? · `quick_maze` Mê cung chớp nhoáng · `upside_down_read` Đọc ngược · `shadow_match` Bóng đen bí ẩn |
| **E · Chữ nghĩa & Kiến thức** (5) | `rapid_true_false` Đúng hay Sai? · `pair_match` Ghép cặp chuẩn · `no_tone_trap` Bẫy không dấu · `category_imposter` Kẻ khác loại · `letter_count` Đếm chữ cái |
| **F · Hỗn loạn xã hội** (5) | `forced_rps` Oẳn tù tì ngược · `alarm_snooze` Tắt báo thức · `charge_battery` Sạc pin gấp · `target_pass` Ném thẳng mục tiêu · `clean_mud` Lau sạch bùn |

Mỗi thử thách đố chữ/emoji/kiến thức có pool **15–25 items** tiếng Việt riêng để chơi nhiều ván vẫn tươi mới. Toàn bộ dữ liệu sinh trong `src/lib/challenges.ts`, render trong `src/components/ChallengeCard.tsx` + `src/components/challenges/` (6 file theo nhóm).

## Giao thức Realtime (host là nguồn chân lý)

| Event | Ai gửi | Payload |
| --- | --- | --- |
| `state` | Host | `{ state: RoomState }` — toàn bộ trạng thái phòng (rev tăng dần) |
| `intent` | Guest | `{ from, intent }` với `intent.type = 'join' \| 'pass' \| 'request_state'` |
| `request_state` | Guest | `{ from }` — xin snapshot khi mới vào / kết nối lại |
| Presence sync | Supabase / localStorage | `{ clientId, role: 'host' \| 'guest', name, joinedAt }` |

- Mọi payload đều được kiểm tra bằng runtime guard (`isRoomState`, `isStateEnvelope`, `isIntentEnvelope`).
- Guest gửi `intent pass` kèm `challengeId`; host chỉ chấp nhận nếu `from === game.holderId`, đúng `challengeId` đang hiển thị và target (nếu có) còn sống.
- Host là người duy nhất chạy đồng hồ ngòi nổ và phát `state` khi nổ; mọi client phát âm thanh/hiệu ứng theo `phase` & `explosion.id`.
- Đây là game tiệc vui không có backend xác thực; cờ chủ phòng lưu trong `localStorage` của máy chủ phòng, phù hợp chơi giải trí nội bộ.

## Cấu trúc chính

```text
src/
  app/
    layout.tsx              # Font Be Vietnam Pro + Baloo 2, metadata, SoundProvider, Toaster
    page.tsx                # Trang chủ: hero, luật chơi nhanh, 2 CTA (local / tạo phòng online)
    globals.css             # Theme dark arcade, token màu, animation, slider style
    local/page.tsx          # Chơi chung 1 máy (Pass & Play)
    room/page.tsx           # Shell tĩnh cho mọi URL /room/<id> (đọc id từ pathname)
  components/
    SoundProvider.tsx       # Audio context unlock + trạng thái tắt/bật âm thanh
    MuteButton.tsx          # Nút Tắt/Bật âm thanh
    AppHeader.tsx           # Header thương hiệu dùng chung
    BombSprite.tsx          # Bom SVG animate theo intensity (glow, rung, tia lửa)
    AvatarPicker.tsx        # Dialog chọn avatar emoji (16 lựa chọn)
    HomeActions.tsx         # Nút Tạo phòng Online (sinh mã bom-xxxx, lưu cờ host, điều hướng /room/<id>)
    RoomShell.tsx           # Đọc mã phòng từ URL thật rồi mount OnlineRoom
    LocalGame.tsx           # Setup người chơi + bàn giao bom 1 máy + timer nổ
    OnlineRoom.tsx          # Phòng online: join, lobby, settings sync, host timer, presence, snapshot
    Arena.tsx               # Sân khấu chung: vòng người chơi, thẻ thử thách, âm thanh, rung, overlay
    ChallengeCard.tsx       # Dispatcher 35 thử thách + khóa tương tác cho người không giữ bom
    PlayerRing.tsx          # Vòng người chơi hình tròn (mobile) / bầu dục (desktop), tim, vương miện, bom
    ExplosionOverlay.tsx    # Overlay BÙM!!! + thẻ hình phạt + confetti + nút Chơi tiếp
    GameOverOverlay.tsx     # Overlay nhà vô địch + Chơi ván mới / Về phòng chờ
    LobbySettings.tsx       # Thời lượng ngòi nổ, kiểu thử thách, bật/tắt hình phạt
    challenges/             # 35 mini-game UI theo nhóm A–F + shared helpers
    ui/                     # Button, Badge, Card, Dialog, Input, Label, Switch, Sonner (shadcn style)
  lib/
    types.ts                # Toàn bộ type: 35 challenge data, Player, RoomState, Intent, ...
    challenges.ts           # Data pools + 35 generators + Fisher-Yates ShuffleBag + metadata
    punishments.ts          # 25 thẻ hình phạt + pickPunishment tránh lặp thẻ vừa bốc
    game.ts                 # Pure game logic: lobby, join, start, pass, explode, continue, guards
    realtime.ts             # RoomTransport: SupabaseTransport + BroadcastChannel fallback + presence
    sound.ts                # Web Audio synth: ticking, pass, wrong, boom, win, click
    room-id.ts              # Sinh / chuẩn hoá mã phòng bom-xxxx
    storage.ts              # clientId, cờ host, snapshot phòng, muted (localStorage)
    utils.ts                # cn, clamp, normalizeAnswer, copyToClipboard, ...
    *.test.ts               # 23 unit test Vitest
public/
  _redirects                # Cloudflare Pages: /room/* -> /room/ 200
  _headers                  # Cache immutable /_next/static/*
wrangler.jsonc              # Cấu hình Cloudflare Pages (pages_build_output_dir: ./out)
```

> Lưu ý về routing: `next dev` (và `next build` thường) dùng rewrite `/room/:id` → `/room` trong `next.config.ts`; bản export trên Cloudflare Pages dùng `_redirects` `/room/* → /room/ 200`. Nhờ vậy mọi URL `/room/bom-xxxx` đều là một trang tĩnh đơn giản, không cần server runtime hay Worker.

## Kiểm thử

- **`src/lib/challenges.test.ts`** (7): đủ 35 loại + metadata + pool Dễ/Siêu lầy; pool trivia/chữ/emoji 15–25 items; shuffle bag không lặp trong chu kỳ, reset đúng; toàn bộ 35 generator sinh dữ liệu hợp lệ qua nhiều seed; deterministic theo RNG.
- **`src/lib/game.test.ts`** (14): tạo lobby, join/update/max 12, phân quyền host, settings, start game, pass hợp lệ/không hợp lệ, target_pass, nổ bom, mất tim, loại người chơi, nhà vô địch, tắt hình phạt, reset lobby, khán giả vào giữa ván, guard payload realtime, presence & room id.
- **`src/lib/punishments.test.ts`** (2): ≥20 thẻ an toàn, không trùng id, chọn thẻ tránh thẻ trước.
- Đã kiểm thử thực tế bằng trình duyệt headless: local mode (setup → đua → nổ → chơi tiếp), toàn bộ 35 challenge UI (render + thao tác, 0 lỗi console), online 2 trình duyệt qua Supabase Realtime (tạo phòng, join + avatar, presence, đồng bộ settings, bắt đầu, chỉ người giữ bom tương tác, chuyền bom, nổ đồng bộ, hình phạt, chơi tiếp vòng 2).
- Đã kiểm thử lại toàn bộ luồng trên bản **Cloudflare Pages live** (`https://hot-potato-qpq.pages.dev`): link nội bộ `/` ↔ `/local/`, tạo phòng → `/room/bom-xxxx`, hosting tĩnh qua `_redirects`, Supabase Realtime, 30/30 asset trả 200, 0 lỗi console.

Chơi vui là chính — bom giả, tiếng nổ ảo, nhưng tiếng cười là thật 💥
