'use client';
import { useEffect, useState } from 'react';

export function TicketQr({ value }: { value: string }) {
  const [src, setSrc] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    setSrc(''); setError('');
    import('qrcode').then(qr => qr.toDataURL(value, { width: 320, margin: 4, errorCorrectionLevel: 'M' }))
      .then(data => { if (active) setSrc(data); })
      .catch(() => { if (active) setError('QRを表示できませんでした。再読み込みしてください。'); });
    return () => { active = false; };
  }, [value]);
  return <div className="ticket-qr">{src ? <img src={src} width={280} height={280} alt="受付用QRコード"/> : <p role="status">{error || 'QRを作成しています…'}</p>}<p className="muted">受付でこのQRを提示してください</p></div>;
}
