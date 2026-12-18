/**
 * SignaturePad.tsx — signature à l'écran (doigt, stylet ou souris).
 * Aucune dépendance autre que React. Sortie : PNG à fond TRANSPARENT, rogné
 * automatiquement, en encre bleue — directement utilisable par le générateur PDF.
 *
 * Utilisation :
 *   const pad = useRef<SignaturePadHandle>(null);
 *   <SignaturePad ref={pad} />
 *   <button onClick={() => pad.current?.clear()}>Effacer</button>
 *   const blob = await pad.current?.toPngBlob();   // null si le pad est vide
 */
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';

export interface SignaturePadHandle {
  clear: () => void;
  isEmpty: () => boolean;
  /** PNG transparent, rogné ; null si rien n'a été dessiné. */
  toPngBlob: () => Promise<Blob | null>;
}

interface Props {
  height?: number;
  color?: string;
  lineWidth?: number;
  value?: string;
  onChange?: (value: string) => void;
}

export const SignaturePad = forwardRef<SignaturePadHandle, Props>(function SignaturePad(
  { height = 180, color = '#0A3DFF', lineWidth = 2.4, value = '', onChange },
  ref,
) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const empty = useRef(true);
  const [showHint, setShowHint] = useState(true);

  const setupCanvas = () => {
    const canvas = canvasRef.current, wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const dpr = window.devicePixelRatio || 1;
    const w = wrap.clientWidth;
    // conserve le dessin existant lors d'un redimensionnement
    const snapshot = empty.current ? null : canvas.toDataURL();
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${height}px`;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(dpr, dpr);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    if (snapshot) {
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0, w, height);
      img.src = snapshot;
    }
  };

  useEffect(() => {
    setupCanvas();
    const ro = new ResizeObserver(() => setupCanvas());
    if (wrapRef.current) ro.observe(wrapRef.current);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [height, color, lineWidth]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const bounds = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, bounds.width, height);
    if (!value) {
      empty.current = true;
      setShowHint(true);
      return;
    }
    const image = new Image();
    image.onload = () => {
      const currentBounds = canvas.getBoundingClientRect();
      ctx.clearRect(0, 0, currentBounds.width, height);
      // Le canevas stocke des pixels DPR, mais le dessin se fait en pixels CSS.
      ctx.drawImage(image, 0, 0, currentBounds.width, height);
      empty.current = false;
      setShowHint(false);
    };
    image.src = value;
  }, [value]);

  const pos = (e: React.PointerEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    canvasRef.current!.setPointerCapture(e.pointerId);
    drawing.current = true;
    last.current = pos(e);
    const ctx = canvasRef.current!.getContext('2d')!;
    ctx.beginPath(); // point simple (clic sans glisser)
    ctx.arc(last.current.x, last.current.y, lineWidth / 2, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    if (empty.current) { empty.current = false; setShowHint(false); }
  };

  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current || !last.current) return;
    e.preventDefault();
    const ctx = canvasRef.current!.getContext('2d')!;
    const p = pos(e);
    const mid = { x: (last.current.x + p.x) / 2, y: (last.current.y + p.y) / 2 };
    ctx.beginPath();
    ctx.moveTo(last.current.x, last.current.y);
    ctx.quadraticCurveTo(last.current.x, last.current.y, mid.x, mid.y); // lissage
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    last.current = p;
  };

  const up = () => {
    if (drawing.current && canvasRef.current && !empty.current) onChange?.(canvasRef.current.toDataURL('image/png'));
    drawing.current = false;
    last.current = null;
  };

  const clear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.getContext('2d')!.clearRect(0, 0, canvas.width, canvas.height);
    empty.current = true;
    setShowHint(true);
    onChange?.('');
  };

  useImperativeHandle(ref, () => ({
    clear,
    isEmpty: () => empty.current,
    toPngBlob: async () => {
      const canvas = canvasRef.current;
      if (!canvas || empty.current) return null;
      const ctx = canvas.getContext('2d')!;
      const { width, height: h } = canvas;
      const px = ctx.getImageData(0, 0, width, h).data;
      let minX = width, minY = h, maxX = -1, maxY = -1;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < width; x++) {
          if (px[(y * width + x) * 4 + 3] > 8) {
            if (x < minX) minX = x; if (x > maxX) maxX = x;
            if (y < minY) minY = y; if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX < 0) return null;
      const pad = 6;
      minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad);
      maxX = Math.min(width - 1, maxX + pad); maxY = Math.min(h - 1, maxY + pad);
      const out = document.createElement('canvas');
      out.width = maxX - minX + 1; out.height = maxY - minY + 1;
      out.getContext('2d')!.drawImage(canvas, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
      return await new Promise<Blob | null>((res) => out.toBlob(res, 'image/png'));
    },
  }));

  return (
    <div ref={wrapRef} style={{ position: 'relative', width: '100%' }}>
      <canvas
        ref={canvasRef}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        style={{
          touchAction: 'none', // indispensable : empêche le défilement pendant la signature
          display: 'block', width: '100%', height,
          border: '1.5px dashed #9AA3B8', borderRadius: 10, background: '#fff', cursor: 'crosshair',
        }}
      />
      {showHint && (
        <span style={{
          position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: '#9AA3B8', fontSize: 14, pointerEvents: 'none',
        }}>
          Signez ici avec le doigt ou la souris
        </span>
      )}
    </div>
  );
});
