import { useState, useEffect, useRef, useCallback } from 'react';
import { compressDataUrl, cropImageToDataUrl, rotateImageToDataUrl } from '../utils/imageUpload';

const ASPECT_OPTIONS = [
  { key: '2:3', label: '2:3 Card', ratio: 2 / 3 },
  { key: '4:5', label: '4:5 Portrait', ratio: 4 / 5 },
  { key: '1:1', label: '1:1 Square', ratio: 1 },
  { key: '16:9', label: '16:9 Banner', ratio: 16 / 9 },
  { key: 'free', label: 'Free Crop', ratio: null },
];

const HANDLE_CURSORS = {
  nw: 'nwse-resize',
  se: 'nwse-resize',
  ne: 'nesw-resize',
  sw: 'nesw-resize',
  n: 'ns-resize',
  s: 'ns-resize',
  e: 'ew-resize',
  w: 'ew-resize',
};

function fitCropForAspect(natW, natH, ratio) {
  if (!natW || !natH) {
    return { x: 8, y: 8, width: 84, height: 84 };
  }
  if (!ratio) {
    return { x: 6, y: 6, width: 88, height: 88 };
  }
  const imgRatio = natW / natH;
  let widthPct;
  let heightPct;

  if (imgRatio > ratio) {
    heightPct = 88;
    widthPct = heightPct * ratio * (natH / natW);
  } else {
    widthPct = 88;
    heightPct = widthPct / (ratio * (natH / natW));
  }

  widthPct = Math.min(96, Math.max(12, widthPct));
  heightPct = Math.min(96, Math.max(12, heightPct));

  return {
    x: (100 - widthPct) / 2,
    y: (100 - heightPct) / 2,
    width: widthPct,
    height: heightPct,
  };
}

function ImageCropModal({
  isOpen,
  imageSrc,
  initialAspect = '2:3',
  maxWidth = 960,
  title = 'Crop Image',
  onConfirm,
  onUseFull,
  onCancel,
}) {
  const [aspectKey, setAspectKey] = useState(initialAspect);
  const [rotation, setRotation] = useState(0);
  const [workingSrc, setWorkingSrc] = useState('');
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const [crop, setCrop] = useState({ x: 8, y: 8, width: 84, height: 84 });
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const stageRef = useRef(null);
  const dragRef = useRef(null);

  const activeAspectObj = ASPECT_OPTIONS.find((opt) => opt.key === aspectKey) || ASPECT_OPTIONS[0];
  const activeRatio = activeAspectObj.ratio;

  useEffect(() => {
    if (!isOpen || !imageSrc) return;
    setAspectKey(initialAspect);
    setRotation(0);
    setWorkingSrc(imageSrc);
    setNaturalSize({ width: 0, height: 0 });
    setErrorMsg('');
    setProcessing(false);
  }, [isOpen, imageSrc, initialAspect]);

  const handleImageLoad = (e) => {
    const natW = e.currentTarget.naturalWidth || 0;
    const natH = e.currentTarget.naturalHeight || 0;
    setNaturalSize({ width: natW, height: natH });
    setCrop(fitCropForAspect(natW, natH, activeRatio));
  };

  const handleAspectSelect = (opt) => {
    setAspectKey(opt.key);
    if (naturalSize.width && naturalSize.height) {
      setCrop(fitCropForAspect(naturalSize.width, naturalSize.height, opt.ratio));
    }
  };

  const handleRotate = async (deltaDeg) => {
    if (!imageSrc || processing) return;
    setErrorMsg('');
    const nextRot = (((rotation + deltaDeg) % 360) + 360) % 360;
    try {
      setProcessing(true);
      const rotatedUrl = await rotateImageToDataUrl(imageSrc, nextRot);
      setRotation(nextRot);
      setWorkingSrc(rotatedUrl);
    } catch (err) {
      setErrorMsg(err.message || 'Could not rotate this image.');
    } finally {
      setProcessing(false);
    }
  };

  const handleReset = () => {
    if (naturalSize.width && naturalSize.height) {
      setCrop(fitCropForAspect(naturalSize.width, naturalSize.height, activeRatio));
    }
  };

  const handlePointerMove = useCallback(
    (e) => {
      const drag = dragRef.current;
      const stage = stageRef.current;
      if (!drag || !stage) return;

      const rect = stage.getBoundingClientRect();
      const W = rect.width;
      const H = rect.height;
      if (!W || !H) return;

      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      const minPx = Math.min(34, W * 0.25, H * 0.25);

      const origLeft = (drag.origCrop.x / 100) * W;
      const origTop = (drag.origCrop.y / 100) * H;
      const origW = (drag.origCrop.width / 100) * W;
      const origH = (drag.origCrop.height / 100) * H;
      const origRight = origLeft + origW;
      const origBottom = origTop + origH;

      if (drag.mode === 'move') {
        const nextLeft = Math.max(0, Math.min(W - origW, origLeft + dx));
        const nextTop = Math.max(0, Math.min(H - origH, origTop + dy));
        setCrop({
          x: (nextLeft / W) * 100,
          y: (nextTop / H) * 100,
          width: drag.origCrop.width,
          height: drag.origCrop.height,
        });
        return;
      }

      const handle = drag.mode;
      const ratio = activeRatio;

      if (!ratio) {
        let nextLeft = origLeft;
        let nextTop = origTop;
        let nextRight = origRight;
        let nextBottom = origBottom;

        if (handle.includes('w')) {
          nextLeft = Math.max(0, Math.min(origRight - minPx, origLeft + dx));
        }
        if (handle.includes('e')) {
          nextRight = Math.min(W, Math.max(origLeft + minPx, origRight + dx));
        }
        if (handle.includes('n')) {
          nextTop = Math.max(0, Math.min(origBottom - minPx, origTop + dy));
        }
        if (handle.includes('s')) {
          nextBottom = Math.min(H, Math.max(origTop + minPx, origBottom + dy));
        }

        setCrop({
          x: (nextLeft / W) * 100,
          y: (nextTop / H) * 100,
          width: ((nextRight - nextLeft) / W) * 100,
          height: ((nextBottom - nextTop) / H) * 100,
        });
        return;
      }

      // Aspect-ratio-locked corner or edge resize
      const isCorner = handle.length === 2;
      if (isCorner) {
        const anchorX = handle.includes('w') ? origRight : origLeft;
        const anchorY = handle.includes('n') ? origBottom : origTop;
        const availW = handle.includes('w') ? anchorX : W - anchorX;
        const availH = handle.includes('n') ? anchorY : H - anchorY;

        const maxW = Math.min(availW, availH * ratio);
        const minW = Math.max(minPx, minPx * ratio);

        const rawW = handle.includes('w') ? origW - dx : origW + dx;
        const rawH = handle.includes('n') ? origH - dy : origH + dy;
        const candidateW = Math.max(rawW, rawH * ratio);

        const finalW = Math.max(Math.min(minW, maxW), Math.min(maxW, candidateW));
        const finalH = finalW / ratio;

        const nextLeft = handle.includes('w') ? anchorX - finalW : anchorX;
        const nextTop = handle.includes('n') ? anchorY - finalH : anchorY;

        setCrop({
          x: (nextLeft / W) * 100,
          y: (nextTop / H) * 100,
          width: (finalW / W) * 100,
          height: (finalH / H) * 100,
        });
        return;
      }

      if (handle === 'e' || handle === 'w') {
        const anchorX = handle === 'w' ? origRight : origLeft;
        const availW = handle === 'w' ? anchorX : W - anchorX;
        const maxW = Math.min(availW, H * ratio);
        const minW = Math.max(minPx, minPx * ratio);
        const rawW = handle === 'w' ? origW - dx : origW + dx;
        const finalW = Math.max(Math.min(minW, maxW), Math.min(maxW, rawW));
        const finalH = finalW / ratio;
        const centerY = origTop + origH / 2;
        const nextTop = Math.max(0, Math.min(H - finalH, centerY - finalH / 2));
        const nextLeft = handle === 'w' ? anchorX - finalW : anchorX;

        setCrop({
          x: (nextLeft / W) * 100,
          y: (nextTop / H) * 100,
          width: (finalW / W) * 100,
          height: (finalH / H) * 100,
        });
        return;
      }

      // handle === 'n' or 's'
      const anchorY = handle === 'n' ? origBottom : origTop;
      const availH = handle === 'n' ? anchorY : H - anchorY;
      const maxH = Math.min(availH, W / ratio);
      const minH = Math.max(minPx, minPx / ratio);
      const rawH = handle === 'n' ? origH - dy : origH + dy;
      const finalH = Math.max(Math.min(minH, maxH), Math.min(maxH, rawH));
      const finalW = finalH * ratio;
      const centerX = origLeft + origW / 2;
      const nextLeft = Math.max(0, Math.min(W - finalW, centerX - finalW / 2));
      const nextTop = handle === 'n' ? anchorY - finalH : anchorY;

      setCrop({
        x: (nextLeft / W) * 100,
        y: (nextTop / H) * 100,
        width: (finalW / W) * 100,
        height: (finalH / H) * 100,
      });
    },
    [activeRatio]
  );

  const handlePointerUp = useCallback(() => {
    dragRef.current = null;
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [isOpen, handlePointerMove, handlePointerUp]);

  const startDrag = (mode, e) => {
    e.preventDefault();
    e.stopPropagation();
    dragRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      origCrop: { ...crop },
    };
  };

  const handleApplyCrop = async () => {
    if (!workingSrc || processing) return;
    setProcessing(true);
    setErrorMsg('');
    try {
      const croppedUrl = await cropImageToDataUrl(workingSrc, crop, maxWidth, 0.86);
      onConfirm(croppedUrl);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to crop image.');
    } finally {
      setProcessing(false);
    }
  };

  const handleUseFullClick = async () => {
    if (!workingSrc || !onUseFull || processing) return;
    setProcessing(true);
    setErrorMsg('');
    try {
      const compressed = await compressDataUrl(workingSrc, maxWidth, 0.86);
      onUseFull(compressed);
    } catch {
      onUseFull(workingSrc);
    } finally {
      setProcessing(false);
    }
  };

  if (!isOpen) return null;

  const selectedW = Math.round((crop.width / 100) * naturalSize.width);
  const selectedH = Math.round((crop.height / 100) * naturalSize.height);

  const handles = [
    { id: 'nw', style: { top: '-6px', left: '-6px' } },
    { id: 'ne', style: { top: '-6px', right: '-6px' } },
    { id: 'sw', style: { bottom: '-6px', left: '-6px' } },
    { id: 'se', style: { bottom: '-6px', right: '-6px' } },
    { id: 'n', style: { top: '-5px', left: '50%', transform: 'translateX(-50%)' } },
    { id: 's', style: { bottom: '-5px', left: '50%', transform: 'translateX(-50%)' } },
    { id: 'w', style: { left: '-5px', top: '50%', transform: 'translateY(-50%)' } },
    { id: 'e', style: { right: '-5px', top: '50%', transform: 'translateY(-50%)' } },
  ];

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 3000,
        backgroundColor: 'rgba(15, 23, 42, 0.78)',
        backdropFilter: 'blur(3px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
      }}
    >
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: '720px',
          maxHeight: '94vh',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.85rem',
          padding: '1.25rem',
          margin: 0,
          overflowY: 'auto',
          backgroundColor: 'var(--card-bg)',
          color: 'var(--text-main)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.1rem' }}>✂️ {title}</h3>
            <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Drag the selection box or corner handles to upload only the highlighted design area.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close crop modal"
            style={{
              background: 'transparent',
              border: '1px solid var(--border)',
              color: 'var(--text-main)',
              borderRadius: '6px',
              width: '32px',
              height: '32px',
              cursor: 'pointer',
              fontSize: '1rem',
              flexShrink: 0,
            }}
          >
            ✕
          </button>
        </div>

        {/* Aspect Ratio & Rotate Controls */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
            {ASPECT_OPTIONS.map((opt) => {
              const active = aspectKey === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => handleAspectSelect(opt)}
                  style={{
                    padding: '0.35rem 0.7rem',
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    borderRadius: '999px',
                    border: active ? '1px solid var(--gold-accent)' : '1px solid var(--border)',
                    backgroundColor: active ? 'var(--gold-accent)' : 'var(--surface-subtle)',
                    color: active ? '#111827' : 'var(--text-main)',
                    cursor: 'pointer',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', gap: '0.4rem' }}>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => handleRotate(-90)}
              disabled={processing}
              style={{ padding: '0.32rem 0.65rem', fontSize: '0.76rem' }}
            >
              ↺ -90°
            </button>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => handleRotate(90)}
              disabled={processing}
              style={{ padding: '0.32rem 0.65rem', fontSize: '0.76rem' }}
            >
              ↻ +90°
            </button>
            <button
              type="button"
              className="btn btn-outline"
              onClick={handleReset}
              disabled={processing}
              style={{ padding: '0.32rem 0.65rem', fontSize: '0.76rem' }}
            >
              Reset
            </button>
          </div>
        </div>

        {/* Interactive Image Stage */}
        <div
          style={{
            backgroundColor: '#0F172A',
            borderRadius: '8px',
            padding: '0.75rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            minHeight: '240px',
          }}
        >
          <div
            ref={stageRef}
            style={{
              position: 'relative',
              display: 'inline-block',
              lineHeight: 0,
              userSelect: 'none',
              touchAction: 'none',
              overflow: 'hidden',
            }}
          >
            <img
              src={workingSrc}
              alt="Crop source"
              crossOrigin={workingSrc.startsWith('data:') || workingSrc.startsWith('blob:') ? undefined : 'anonymous'}
              onLoad={handleImageLoad}
              draggable={false}
              style={{
                display: 'block',
                maxWidth: '100%',
                maxHeight: '52vh',
                width: 'auto',
                height: 'auto',
                userSelect: 'none',
                pointerEvents: 'none',
              }}
            />

            {naturalSize.width > 0 && (
              <div
                onPointerDown={(e) => startDrag('move', e)}
                style={{
                  position: 'absolute',
                  left: `${crop.x}%`,
                  top: `${crop.y}%`,
                  width: `${crop.width}%`,
                  height: `${crop.height}%`,
                  border: '2px solid #F5D061',
                  boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.58)',
                  cursor: 'move',
                  touchAction: 'none',
                  boxSizing: 'border-box',
                }}
              >
                {/* Rule-of-thirds guides */}
                <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
                  <div style={{ position: 'absolute', left: '33.33%', top: 0, bottom: 0, width: '1px', background: 'rgba(255,255,255,0.3)' }} />
                  <div style={{ position: 'absolute', left: '66.66%', top: 0, bottom: 0, width: '1px', background: 'rgba(255,255,255,0.3)' }} />
                  <div style={{ position: 'absolute', top: '33.33%', left: 0, right: 0, height: '1px', background: 'rgba(255,255,255,0.3)' }} />
                  <div style={{ position: 'absolute', top: '66.66%', left: 0, right: 0, height: '1px', background: 'rgba(255,255,255,0.3)' }} />
                </div>

                {/* Resize Handles */}
                {handles.map((h) => (
                  <div
                    key={h.id}
                    onPointerDown={(e) => startDrag(h.id, e)}
                    style={{
                      position: 'absolute',
                      width: '12px',
                      height: '12px',
                      backgroundColor: '#FFFFFF',
                      border: '2px solid #C59B27',
                      borderRadius: '2px',
                      cursor: HANDLE_CURSORS[h.id],
                      touchAction: 'none',
                      ...h.style,
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {errorMsg && (
          <div style={{ backgroundColor: '#FEE2E2', color: '#991B1B', padding: '0.6rem 0.85rem', borderRadius: '6px', fontSize: '0.82rem', fontWeight: 600 }}>
            {errorMsg}
          </div>
        )}

        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            {naturalSize.width > 0
              ? `Selected area: ${selectedW} × ${selectedH} px (${activeAspectObj.label})`
              : 'Loading image...'}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <button type="button" className="btn btn-outline" onClick={onCancel} disabled={processing}>
              Cancel
            </button>
            {onUseFull && (
              <button type="button" className="btn btn-outline" onClick={handleUseFullClick} disabled={processing}>
                Use Full Image
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleApplyCrop}
              disabled={processing || naturalSize.width === 0}
              style={{ minWidth: '140px' }}
            >
              {processing ? 'Cropping...' : '✂️ Crop & Use'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ImageCropModal;
