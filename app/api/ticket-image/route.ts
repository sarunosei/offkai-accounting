import { env } from 'cloudflare:workers';
import { and, eq } from 'drizzle-orm';
import { getDb } from '../../../db';
import { events, participants } from '../../../db/schema';
import { getChatGPTUser } from '../../chatgpt-auth';

export const dynamic = 'force-dynamic';
const json = (error: string, status: number) => Response.json({ error }, { status });
async function ownerEvent(eventId: string) {
  const user = await getChatGPTUser();
  if (!user) return null;
  const [event] = await getDb().select().from(events).where(and(eq(events.id, eventId), eq(events.owner, user.userId)));
  return event;
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const token = params.get('token');
  let event;
  if (token && /^[a-f0-9]{64}$/.test(token)) {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
    const hash = Array.from(new Uint8Array(bytes)).map(v => v.toString(16).padStart(2, '0')).join('');
    const [participant] = await getDb().select().from(participants).where(and(eq(participants.tokenHash, hash), eq(participants.confirmed, true)));
    if (participant) [event] = await getDb().select().from(events).where(eq(events.id, participant.eventId));
  } else if (!token) event = await ownerEvent(params.get('event') || '');
  if (!event?.ticketImageKey || !env.BUCKET) return json('画像が見つかりません', 404);
  const object = await env.BUCKET.get(event.ticketImageKey);
  if (!object) return json('画像が見つかりません', 404);
  return new Response(object.body, { headers: { 'Content-Type': object.httpMetadata?.contentType || 'application/octet-stream', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' } });
}

export async function POST(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin) return json('操作が許可されていません', 403);
  if (!env.BUCKET) return json('画像保存先を準備できませんでした', 503);
  try {
    if (Number(request.headers.get('content-length')) > 5 * 1024 * 1024 + 10000) return json('画像は5MB以内にしてください', 413);
    const form = await request.formData();
    const event = await ownerEvent(String(form.get('eventId') || ''));
    if (!event) return json('オフ会が見つかりません', 404);
    const file = form.get('image');
    if (!(file instanceof File) || !file.size || file.size > 5 * 1024 * 1024) return json('画像は5MB以内にしてください', 400);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const matches = (offset: number, expected: number[]) => expected.every((v, i) => bytes[offset + i] === v);
    let contentType = '';
    if (matches(0, [137,80,78,71,13,10,26,10])) contentType = 'image/png';
    if (matches(0, [255,216,255])) contentType = 'image/jpeg';
    if (matches(0, [82,73,70,70]) && matches(8, [87,69,66,80])) contentType = 'image/webp';
    if (!contentType) return json('PNG・JPEG・WebP画像を選択してください', 400);
    const key = `tickets/${event.id}/${crypto.randomUUID()}`;
    await env.BUCKET.put(key, bytes, { httpMetadata: { contentType } });
    try { await getDb().update(events).set({ ticketImageKey: key }).where(eq(events.id, event.id)); }
    catch (error) { await env.BUCKET.delete(key); throw error; }
    // Previous objects may be in use by concurrent uploads. Retain them instead of deleting a newly active image.
    return Response.json({ ok: true });
  } catch { return json('画像を保存できませんでした', 400); }
}

export async function DELETE(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin) return json('操作が許可されていません', 403);
  const event = await ownerEvent(new URL(request.url).searchParams.get('event') || '');
  if (!event) return json('オフ会が見つかりません', 404);
  await getDb().update(events).set({ ticketImageKey: null }).where(eq(events.id, event.id));
  return Response.json({ ok: true });
}
