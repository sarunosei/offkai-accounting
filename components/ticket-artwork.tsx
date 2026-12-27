'use client';
import { useState } from 'react';

export function TicketArtwork({ eventId, hasImage, onUpdated }: { eventId: string; hasImage: boolean; onUpdated: () => void }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [version, setVersion] = useState(0);
  async function upload(file?: File) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { setMessage('画像は5MB以内にしてください'); return; }
    setBusy(true); setMessage('');
    try {
      const form = new FormData(); form.set('eventId', eventId); form.set('image', file);
      const response = await fetch('/api/ticket-image', { method: 'POST', body: form });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw Error(result.error || '保存できませんでした');
      setVersion(v => v + 1); setMessage('チケット画像を保存しました'); onUpdated();
    } catch (error) { setMessage(error instanceof Error ? error.message : '画像を保存できませんでした'); }
    finally { setBusy(false); }
  }
  async function remove() {
    setBusy(true); setMessage('');
    try {
      const response = await fetch('/api/ticket-image?event=' + encodeURIComponent(eventId), { method: 'DELETE' });
      if (!response.ok) throw Error('画像を外せませんでした');
      setMessage('チケット画像を外しました'); onUpdated();
    } catch (error) { setMessage(error instanceof Error ? error.message : '変更できませんでした'); }
    finally { setBusy(false); }
  }
  return <section className="panel"><h2>Eチケットの画像</h2><p className="muted">参加確定後のEチケットに表示します。PNG・JPEG・WebP、5MB以内。</p>
    {hasImage && <img className="ticket-artwork" src={'/api/ticket-image?event=' + encodeURIComponent(eventId) + '&v=' + version} alt="現在のチケット画像"/>}
    <label>画像をアップロード<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={event => { void upload(event.target.files?.[0]); event.currentTarget.value = ''; }}/></label>
    {hasImage && <button disabled={busy} onClick={() => void remove()}>画像を外す</button>}<p role="status">{message}</p>
  </section>;
}
