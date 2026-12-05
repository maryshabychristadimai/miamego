import { useEffect, useRef } from 'react';

export function ShareQr({ url }: { url: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let active = true;
    void import('qrcode').then(async QRCode => {
      const canvas = ref.current;
      if (active && canvas) await QRCode.toCanvas(canvas, url, { width: 200, margin: 2 });
    });
    return () => { active = false; };
  }, [url]);
  return <canvas ref={ref} className="share-qr" role="img" aria-label="Guest link QR code" />;
}