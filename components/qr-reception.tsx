'use client';
import { useEffect, useRef, useState } from 'react';
type Guest = {
    id: string;
    name: string;
    remaining: number;
    checkedIn: boolean;
};
export function QrReception({ eventId, onUpdated }: {
    eventId: string;
    onUpdated: () => void;
}) {
    const video = useRef<HTMLVideoElement>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const frameRef = useRef<number | null>(null);
    const reading = useRef(false);
    const generation = useRef(0);
    const [running, setRunning] = useState(false);
    const [busy, setBusy] = useState(false);
    const [guest, setGuest] = useState<Guest | null>(null);
    const [message, setMessage] = useState('');
    const stop = () => {
        generation.current += 1;
        if (frameRef.current !== null)
            cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
        streamRef.current?.getTracks().forEach(track => track.stop());
        streamRef.current = null;
        const stream = video.current?.srcObject;
        if (stream instanceof MediaStream)
            stream.getTracks().forEach(track => track.stop());
        setRunning(false);
    };
    useEffect(() => () => { generation.current += 1; if (frameRef.current !== null)
        cancelAnimationFrame(frameRef.current); streamRef.current?.getTracks().forEach(track => track.stop()); }, [eventId]);
    async function post(action: string, values: object) {
        const response = await fetch('/api/accounting', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, eventId, ...values }) });
        const result = await response.json() as {
            error?: string;
            participant?: Guest;
            already?: boolean;
        };
        if (!response.ok)
            throw Error(result.error || '受付情報を確認できませんでした');
        return result;
    }
    async function lookup(code: string) {
        if (reading.current)
            return;
        reading.current = true;
        stop();
        setBusy(true);
        setGuest(null);
        setMessage('');
        try {
            const result = await post('lookup-ticket', { code });
            setGuest(result.participant!);
        }
        catch (error) {
            setMessage(error instanceof Error ? error.message : 'QRを確認できませんでした');
        }
        finally {
            reading.current = false;
            setBusy(false);
        }
    }
    async function start() {
        stop();
        setGuest(null);
        setMessage('');
        setRunning(true);
        const attempt = generation.current;
        try {
            const { default: decode } = await import('jsqr');
            if (attempt !== generation.current)
                return;
            const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
            if (attempt !== generation.current || !video.current) {
                stream.getTracks().forEach(track => track.stop());
                return;
            }
            streamRef.current = stream;
            video.current.srcObject = stream;
            await video.current.play();
            const canvas = document.createElement('canvas');
            const context = canvas.getContext('2d', { willReadFrequently: true });
            if (!context)
                throw Error('カメラ画像を処理できません');
            let lastRead = 0;
            const scan = (time: number) => {
                if (attempt !== generation.current)
                    return;
                const current = video.current;
                if (current?.videoWidth && time - lastRead > 120) {
                    lastRead = time;
                    const scale = Math.min(1, 960 / current.videoWidth);
                    canvas.width = Math.round(current.videoWidth * scale);
                    canvas.height = Math.round(current.videoHeight * scale);
                    context.drawImage(current, 0, 0, canvas.width, canvas.height);
                    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
                    const result = decode(pixels.data, pixels.width, pixels.height);
                    if (result) {
                        void lookup(result.data);
                        return;
                    }
                }
                frameRef.current = requestAnimationFrame(scan);
            };
            frameRef.current = requestAnimationFrame(scan);
        }
        catch (error) {
            if (attempt === generation.current) {
                stop();
                setMessage('カメラを開けませんでした。ブラウザーのカメラ許可を確認するか、QR画像を選択してください。');
            }
        }
    }
    async function readFile(file?: File) {
        if (!file)
            return;
        stop();
        setMessage('');
        setGuest(null);
        setBusy(true);
        const url = URL.createObjectURL(file);
        try {
            const { default: decode } = await import('jsqr');
            const image = new Image();
            await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(Error('画像を開けません')); image.src = url; });
            const scale = Math.min(1, 1600 / image.naturalWidth, 1600 / image.naturalHeight);
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(image.naturalWidth * scale);
            canvas.height = Math.round(image.naturalHeight * scale);
            const context = canvas.getContext('2d');
            if (!context)
                throw Error('画像を処理できません');
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
            const result = decode(pixels.data, pixels.width, pixels.height);
            if (!result)
                throw Error('QRが見つかりません');
            await lookup(result.data);
        }
        catch {
            setMessage('画像からQRを読み取れませんでした。QR全体が写る画像を選択してください。');
        }
        finally {
            URL.revokeObjectURL(url);
            setBusy(false);
        }
    }
    async function accept() {
        if (!guest || busy)
            return;
        setBusy(true);
        setMessage('');
        try {
            const result = await post('checkin', { participantId: guest.id, checkedIn: true });
            setGuest({ ...guest, checkedIn: true });
            setMessage(result.already ? 'すでに受付済みです。' : '受付が完了しました。');
            onUpdated();
        }
        catch (error) {
            setMessage(error instanceof Error ? error.message : '受付できませんでした');
        }
        finally {
            setBusy(false);
        }
    }
    return <section className="panel"><h2>QR受付</h2>
    <p className="muted">このオフ会の確定済みチケットを読み取ります。</p>
    <video ref={video} autoPlay muted playsInline className={running ? 'reception-video' : 'reception-video hidden-video'} aria-label="QR読取カメラ"/>
    <div className="actions"><button className="primary" disabled={busy || running} onClick={() => void start()}>カメラで読み取る</button>{running && <button onClick={stop}>カメラを停止</button>}<label className="button">QR画像から読み取る<input type="file" accept="image/*" disabled={busy} onChange={event => { void readFile(event.target.files?.[0]); event.currentTarget.value = ''; }}/></label></div>
    {guest && <div className="reception-result"><h3>{guest.name}さん</h3><p>未収残額 {guest.remaining.toLocaleString('ja-JP')}円</p>{guest.checkedIn ? <strong>受付済み</strong> : <button className="primary" disabled={busy} onClick={() => void accept()}>この参加者を受付する</button>}</div>}
    <p role="status">{message}</p>
  </section>;
}
