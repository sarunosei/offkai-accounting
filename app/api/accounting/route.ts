import { getChatGPTUser } from '../../chatgpt-auth';
import { getDb } from '../../../db';
import { events, participants, payments, expenses } from '../../../db/schema';
import { parseTicketCode, ticketCode } from '../../../lib/ticket-code';
import { eq, and, desc } from 'drizzle-orm';
export const dynamic = 'force-dynamic';
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
const hash = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))).map(v => v.toString(16).padStart(2, '0')).join('');
const str = (v: unknown, max = 120) => { if (typeof v !== 'string' || !v.trim() || v.trim().length > max)
    throw Error('入力内容を確認してください'); return v.trim(); };
const money = (v: unknown) => { if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < 0 || v > 100000000)
    throw Error('金額は0〜100,000,000円の整数で入力してください'); return v; };
const date = (v: unknown) => { const s = str(v, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || new Date(s).toISOString().slice(0, 10) !== s)
    throw Error('日付を確認してください'); return s; };
const method = (v: unknown) => { if (v !== 'cash')
    throw Error('受領方法は当日現金のみです'); return v; };
const token = () => crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', '');
export async function GET(req: Request) {
    const db = getDb(), url = new URL(req.url), t = url.searchParams.get('token');
    if (t) {
        if (!/^[a-f0-9]{64}$/.test(t))
            return json({ error: 'リンクが無効です' }, 404);
        const [p] = await db.select().from(participants).where(eq(participants.tokenHash, await hash(t)));
        if (!p)
            return json({ error: 'リンクが無効か再発行されています。幹事にお問い合わせください。' }, 404);
        const [e] = await db.select().from(events).where(eq(events.id, p.eventId));
        return json({ participant: { name: p.name, fee: p.fee, method: 'cash', methodSelectedAt: p.methodSelectedAt, confirmed: p.confirmed, ticket: p.confirmed ? p.ticket : null, qr: p.confirmed && p.qrKey ? ticketCode(p.eventId, p.qrKey) : null, checkedIn: p.checkedIn }, event: { name: e.name, date: e.date, nickname: e.nickname, hasTicketImage: Boolean(e.ticketImageKey) }, payments: await db.select({ amount: payments.amount, date: payments.date, method: payments.method }).from(payments).where(eq(payments.participantId, p.id)) });
    }
    const u = await getChatGPTUser();
    if (!u)
        return json({ error: 'ログインしてください' }, 401);
    const es = await db.select({ id: events.id, name: events.name, date: events.date, nickname: events.nickname, fee: events.fee, ticketImageKey: events.ticketImageKey }).from(events).where(eq(events.owner, u.userId)).orderBy(desc(events.created));
    const e = es.find(e => e.id === (url.searchParams.get('event') ?? es[0]?.id));
    if (!e)
        return json({ events: es, event: null, participants: [], payments: [], expenses: [], user: u.displayName });
    if (url.searchParams.get('export') === 'journal') {
        const rows: [
            string,
            string,
            string,
            string,
            number,
            string
        ][] = [];
        const received = await db.select({ id: payments.id, date: payments.date, amount: payments.amount, name: participants.name, method: payments.method }).from(payments).innerJoin(participants, eq(participants.id, payments.participantId)).where(eq(participants.eventId, e.id));
        for (const p of received)
            rows.push([p.id, p.date, p.method === 'bank' ? '普通預金' : '現金', '会費収入', p.amount, p.name + ' 会費受領']);
        const costs = await db.select().from(expenses).where(eq(expenses.eventId, e.id));
        if (costs.some(c => !c.date || (c.reimbursed && !c.reimbursedDate)))
            return json({ error: '経費の取引日と精算日を補完してから出力してください' }, 409);
        for (const c of costs) {
            rows.push([c.id, c.date!, c.account, '未払金', c.amount, c.payer + ' 立替 ' + c.label]);
            if (c.reimbursed)
                rows.push([c.id + '-settled', c.reimbursedDate!, '未払金', '現金', c.amount, c.payer + ' 立替金精算']);
        }
        rows.sort((a, b) => a[1].localeCompare(b[1]) || a[0].localeCompare(b[0]));
        const cell = (v: unknown) => { let text = String(v); if (/^[=+@\-\t\r]/.test(text))
            text = "'" + text; return '"' + text.replaceAll('"', '""') + '"'; };
        const csv = '\uFEFF' + [['伝票番号', '取引日', '借方科目', '借方金額', '貸方科目', '貸方金額', '摘要'], ...rows.map(r => [r[0], r[1], r[2], r[4], r[3], r[4], r[5]])].map(r => r.map(cell).join(',')).join('\r\n');
        return new Response(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="journal.csv"', 'Cache-Control': 'no-store' } });
    }
    const ps = await db.select({ id: participants.id, name: participants.name, fee: participants.fee, method: participants.method, methodSelectedAt: participants.methodSelectedAt, ticket: participants.ticket, checkedIn: participants.checkedIn, confirmed: participants.confirmed }).from(participants).where(eq(participants.eventId, e.id));
    const pay = await db.select({ id: payments.id, participantId: payments.participantId, amount: payments.amount, date: payments.date, method: payments.method, memo: payments.memo }).from(payments).innerJoin(participants, eq(participants.id, payments.participantId)).where(eq(participants.eventId, e.id));
    return json({ events: es, event: e, participants: ps.map(p => ({ ...p, method: 'cash' })), payments: pay, expenses: await db.select().from(expenses).where(eq(expenses.eventId, e.id)), user: u.displayName });
}
export async function POST(req: Request) {
    if (req.headers.get('origin') !== new URL(req.url).origin)
        return json({ error: '許可されていないリクエストです' }, 403);
    try {
        const raw: unknown = await req.json();
        if (!raw || typeof raw !== 'object' || Array.isArray(raw))
            throw Error('入力内容を確認してください');
        const b = raw as Record<string, unknown>, action = str(b.action, 30), db = getDb();
        const u = await getChatGPTUser();
        if (!u)
            return json({ error: 'ログインしてください' }, 401);
        if (action === 'event') {
            const id = crypto.randomUUID();
            await db.insert(events).values({ id, owner: u.userId, nickname: str(b.nickname || '幹事', 40), name: str(b.name), date: date(b.date), fee: money(b.fee), created: new Date().toISOString() });
            return json({ id });
        }
        const [e] = await db.select().from(events).where(and(eq(events.id, str(b.eventId)), eq(events.owner, u.userId)));
        if (!e)
            return json({ error: 'イベントが見つかりません' }, 404);
        if (action === 'lookup-ticket') {
            const key = parseTicketCode(str(b.code, 200), e.id);
            if (!key)
                return json({ error: 'このオフ会のQRチケットではありません' }, 404);
            const [p] = await db.select().from(participants).where(and(eq(participants.eventId, e.id), eq(participants.qrKey, key), eq(participants.confirmed, true)));
            if (!p)
                return json({ error: '無効または参加確定が解除されたチケットです' }, 404);
            const paid = await db.select({ amount: payments.amount }).from(payments).where(eq(payments.participantId, p.id));
            return json({ participant: { id: p.id, name: p.name, checkedIn: p.checkedIn, remaining: Math.max(0, p.fee - paid.reduce((a, r) => a + r.amount, 0)) } });
        }
        if (action === 'nickname') {
            await db.update(events).set({ nickname: str(b.nickname, 40) }).where(eq(events.id, e.id));
            return json({ ok: true });
        }
        if (action === 'participant') {
            const id = crypto.randomUUID(), t = token(), ticket = crypto.randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase();
            await db.insert(participants).values({ id, eventId: e.id, name: str(b.name), fee: money(b.fee), method: 'cash', methodSelectedAt: null, tokenHash: await hash(t), ticket, checkedIn: false });
            return json({ id, token: t });
        }
        if (['link', 'payment', 'checkin', 'confirm'].includes(action)) {
            const [p] = await db.select().from(participants).where(and(eq(participants.id, str(b.participantId)), eq(participants.eventId, e.id)));
            if (!p)
                return json({ error: '参加者が見つかりません' }, 404);
            if (action === 'confirm') {
                if (typeof b.confirmed !== 'boolean')
                    throw Error('参加状態を確認してください');
                if (!b.confirmed && p.checkedIn)
                    return json({ error: '受付を取り消してから参加確定を解除してください' }, 409);
                const updated = await db.update(participants).set({ confirmed: b.confirmed, qrKey: b.confirmed ? (p.qrKey || token()) : null }).where(b.confirmed ? eq(participants.id, p.id) : and(eq(participants.id, p.id), eq(participants.checkedIn, false))).returning({ id: participants.id });
                if (!updated.length)
                    return json({ error: '受付状態が更新されました。再読み込みしてください' }, 409);
                return json({ ok: true });
            }
            if (action === 'link') {
                const t = token();
                await db.update(participants).set({ tokenHash: await hash(t) }).where(eq(participants.id, p.id));
                return json({ token: t });
            }
            if (action === 'checkin') {
                if (typeof b.checkedIn !== 'boolean')
                    throw Error('受付状態を確認してください');
                if (!p.confirmed)
                    return json({ error: '参加確定後に受付できます' }, 409);
                const changed = await db.update(participants).set({ checkedIn: b.checkedIn }).where(and(eq(participants.id, p.id), eq(participants.confirmed, true), eq(participants.checkedIn, !b.checkedIn))).returning({ id: participants.id });
                return json({ ok: true, already: changed.length === 0 });
            }
            const a = money(b.amount);
            if (!a)
                throw Error('入金額は1円以上で入力してください');
            await db.insert(payments).values({ id: crypto.randomUUID(), participantId: p.id, amount: a, date: date(b.date), method: method(b.method), memo: typeof b.memo === 'string' ? b.memo.slice(0, 300) : '' });
            return json({ ok: true });
        }
        if (action === 'expense') {
            const a = money(b.amount);
            if (!a)
                throw Error('経費は1円以上で入力してください');
            await db.insert(expenses).values({ id: crypto.randomUUID(), eventId: e.id, payer: str(b.payer), label: str(b.label), amount: a, date: date(b.date), account: str(b.account, 40), reimbursed: false });
            return json({ ok: true });
        }
        if (action === 'expense-details') {
            await db.update(expenses).set({ date: date(b.date), account: str(b.account, 40), reimbursedDate: b.reimbursedDate ? date(b.reimbursedDate) : null }).where(and(eq(expenses.id, str(b.id)), eq(expenses.eventId, e.id)));
            return json({ ok: true });
        }
        if (action === 'reimburse') {
            if (typeof b.reimbursed !== 'boolean')
                throw Error('精算状態を確認してください');
            await db.update(expenses).set({ reimbursed: b.reimbursed, reimbursedDate: b.reimbursed ? date(b.date) : null }).where(and(eq(expenses.id, str(b.id)), eq(expenses.eventId, e.id)));
            return json({ ok: true });
        }
        if (action === 'remove-payment') {
            const [p] = await db.select({ id: payments.id }).from(payments).innerJoin(participants, eq(participants.id, payments.participantId)).where(and(eq(payments.id, str(b.id)), eq(participants.eventId, e.id)));
            if (!p)
                return json({ error: '入金が見つかりません' }, 404);
            await db.delete(payments).where(eq(payments.id, p.id));
            return json({ ok: true });
        }
        return json({ error: '操作が無効です' }, 400);
    }
    catch (err) {
        console.error('accounting operation failed', err instanceof Error ? err.name : 'Unknown');
        return json({ error: err instanceof Error && !/SQL|D1|query|database/i.test(err.message) ? err.message : '保存できませんでした。時間をおいて再度お試しください。' }, 400);
    }
}
