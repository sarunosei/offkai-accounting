'use client';
import { TicketQr } from './ticket-qr';

type TicketData = {
  event: { name: string; nickname:string; date: string; hasTicketImage:boolean };
  participant: { name: string; fee: number; method: string; confirmed:boolean; ticket: string|null; qr:string|null; checkedIn: boolean };
  payments: { amount: number; date: string; method: string }[];
};
const yen = (n: number) => new Intl.NumberFormat('ja-JP', {style:'currency', currency:'JPY'}).format(n);
const methodName = (s: string) => s === 'bank' ? '銀行振込' : s === 'cash' ? '当日現金' : '未選択';

export function ParticipantTicket({ ticket, token, busy, onRefresh }: {
  ticket: TicketData; token:string; busy: boolean;
  onRefresh: () => void;
}) {
  const paid = ticket.payments.reduce((sum, p) => sum + p.amount, 0);
  const remaining = Math.max(0, ticket.participant.fee - paid);
  if(!ticket.participant.confirmed) return <section className="panel"><h1>{ticket.participant.name}さんの参加案内</h1><h2>{ticket.event.name}</h2><p>参加確定待ちです。幹事が参加を確定すると、このページにQR付きEチケットが発行されます。</p><button disabled={busy} onClick={onRefresh}>参加状態を確認</button></section>;
  return <>
    <p className="eyebrow">YOUR INVITATION</p>
    <h1>{ticket.participant.name}さんのEチケット</h1>
    <p className="muted">当日は受付でこの画面、またはチケット番号をご提示ください。</p>
    <section className="ticket">{ticket.event.hasTicketImage&&<img className="ticket-artwork" src={"/api/ticket-image?token="+encodeURIComponent(token)} alt="オフ会のチケット画像"/>}
      <div className="ticket-head"><span>よりあい / E-TICKET</span><span className="pill">{ticket.participant.checkedIn ? '受付済み' : '受付でご提示ください'}</span></div>
      <h2>{ticket.event.name}</h2><p>主催：{ticket.event.nickname}</p><p>{ticket.event.date.replaceAll('-', ' / ')}</p>
      <div className="ticket-person">{ticket.participant.name}<small>様</small></div>
      <div className="ticket-code"><span>チケット番号</span><strong>{ticket.participant.ticket?.match(/.{1,4}/g)?.join(' ')}</strong></div>
      {ticket.participant.qr&&<TicketQr value={ticket.participant.qr}/>}<div className="ticket-grid"><div>会費<strong>{yen(ticket.participant.fee)}</strong></div><div>入金確認済<strong>{yen(paid)}</strong></div><div>残額<strong>{yen(remaining)}</strong></div></div>
      <p className="pill">{paid >= ticket.participant.fee ? '入金確認済み' : 'お支払い待ち'} · {methodName(ticket.participant.method)}</p>
      {paid > ticket.participant.fee && <p>超過入金があります。返金について幹事にお問い合わせください。</p>}
    </section>
    {remaining > 0 && <section className="panel"><h2>当日現金でのお支払い</h2><p>受付で残額 {yen(remaining)} をお支払いください。</p></section>}
    <section className="panel"><h2>入金確認の履歴</h2>{ticket.payments.length ? ticket.payments.map((p, i) => <div className="history" key={i}><span>{p.date} · {methodName(p.method)}</span><strong>{yen(p.amount)}</strong></div>) : <p className="muted">幹事による入金確認はまだありません。</p>}</section>
    <div className="actions"><button onClick={() => window.print()}>チケットを印刷・PDF保存</button><button disabled={busy} onClick={onRefresh}>最新の状態を確認</button></div>
    <p className="privacy">このリンクを知っている人はこのページを閲覧できます。ご本人以外に共有しないでください。</p>
  </>;
}
