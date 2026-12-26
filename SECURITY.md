# Security notes

This folder holds small browser games that use Supabase Realtime (Broadcast +
Presence) for online rooms. This page records what is protected today and what
still depends on Supabase configuration.

## Residual risk: public Realtime channels

Supabase Realtime channels are **public by default**. The anon key ships in the
static client bundle, so anyone who has it and knows (or guesses) a channel name
can subscribe to a room channel, read its broadcasts and send their own.

What the games do to reduce the risk:

- **Long random room ids** (12 characters from an unambiguous alphabet for
  chess / cow-race / hot-potato, 6 letters for bomberman) so ids cannot be
  feasibly guessed or enumerated. Joining still accepts older short ids so
  existing invite links keep working.
- **Runtime validation of every incoming payload** (shape, finite numbers,
  bounded strings, capped arrays) before it is used, so a hostile peer cannot
  crash a room or inject oversized state.
- **Host-authored state only**: viewers ignore messages that do not match the
  room id and the host id they first saw.

What is **not** protected:

- A peer who already knows the room id can still subscribe and send forged
  broadcasts. The host id is a bearer value carried in broadcasts, so a
  determined attacker who observes it could impersonate the host.
- Presence names / viewer counts are informational and can be spoofed.
- Nothing is stored server-side, so there is no data-at-rest exposure beyond
  each player's own `localStorage`.

This is acceptable for casual game night rooms with unlisted ids, but it is not
an authorization boundary.

## Enabling private channels later

Full lockdown requires Supabase Auth (or your own token issuer) plus Realtime
Authorization. High-level steps:

1. Enable Auth in the Supabase project and sign players in (anonymous sign-in is
   enough to get a `sub` claim).
2. Turn on **Realtime Authorization** and write RLS policies for
   `realtime.messages` so only members of a room can read/write its topic.
3. Create channels with `{ config: { private: true } }` and a topic that encodes
   the room, e.g. `boardroom:<roomId>`.
4. Keep the anon key in the client and let the JWT (not the anon key) carry
   authorization. Never ship the service-role key.

Sketch only (adapt, and test on a branch before deploying - it is not applied
here because it would require sign-in in the current apps; `room_members` is an
example membership table you would create yourself):

```sql
-- Example policy shape for a private topic like 'boardroom:<roomId>'.
-- Requires Realtime Authorization to be enabled.
create policy "room members can read"
on realtime.messages for select
to authenticated
using (realtime.topic() = 'boardroom:' || (select room_id from room_members where user_id = auth.uid()));
```

Until then, treat room ids as the secret and avoid sharing them publicly. Long
ids plus payload validation make a random hit impractical, but they do not make
the channel private.

## Other hardening

- Static exports (Cloudflare Pages) and the bomberman server send
  `Content-Security-Policy`, `X-Frame-Options: DENY`,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy` and `Permissions-Policy`
  headers (see each `public/_headers`; bomberman also sets them in
  `server/http-security.ts`).
- Bomberman applies per-IP rate limits to WebSocket connections and to
  `create_room` / `join_room` / `quick_join`.
- Never commit `.env.local`, `.dev.vars` or service-role keys.
