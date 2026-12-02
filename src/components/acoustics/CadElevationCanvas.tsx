import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import {
  clamp,
  formatCoordM,
  formatLength,
  FT_TO_M,
  type RoomAnalysis
} from '../../acoustics/roomPhysics';
import { useStationStore } from '../../store/useStationStore';
import { drawDimLine, drawTitleBlock } from './cadDrawHelpers';

interface Props {
  analysis: RoomAnalysis;
}

export const CadElevationCanvas = forwardRef<HTMLCanvasElement, Props>(function CadElevationCanvas({ analysis }, ref) {
  const { room, updateRoomManual } = useStationStore();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paPxRef = useRef({ px: 120, py: 120 });
  const scaleRef = useRef({ groundY: 380, scaleY: 20 });

  const [hoveredPa, setHoveredPa] = useState(false);
  const [draggingPa, setDraggingPa] = useState(false);
  const [containerWidth, setContainerWidth] = useState<number>(780);

  useImperativeHandle(ref, () => canvasRef.current as HTMLCanvasElement, []);

  useEffect(() => {
    const el = canvasRef.current?.parentElement;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect?.width;
      if (w && Math.abs(w - containerWidth) > 2) setContainerWidth(w);
    });
    ro.observe(el);
    setContainerWidth(el.clientWidth || 780);
    return () => ro.disconnect();
  }, [containerWidth]);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ac = analysis;

    const cw = Math.max(280, Math.floor(cv.parentElement?.clientWidth || containerWidth));
    const ch = cw < 560 ? 380 : 460;
    const dpr = window.devicePixelRatio || 1;

    cv.width = Math.round(cw * dpr);
    cv.height = Math.round(ch * dpr);

    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = '#04080E';
    ctx.fillRect(0, 0, cw, ch);

    const padL = 70;
    const padR = 54;
    const padT = 56;
    const padB = 82;
    const availW = cw - padL - padR;
    const availH = ch - padT - padB;

    const scaleX = availW / ac.Lm;
    const scaleY = Math.min(availH / (ac.Hm * 1.15), scaleX * 1.75);
    const drawLenPx = ac.Lm * scaleX;
    const originX = padL + (availW - drawLenPx) / 2;
    const groundY = padT + (availH + ac.Hm * scaleY) / 2;
    scaleRef.current = { groundY, scaleY };

    const toPx = (distM: number, heightM: number) => ({
      px: originX + distM * scaleX,
      py: groundY - heightM * scaleY
    });

    // Grid
    const gridM = room.unit === 'm' ? 1 : 4 * FT_TO_M;
    ctx.strokeStyle = 'rgba(28, 72, 118, 0.16)';
    ctx.lineWidth = 1;
    for (let x = originX; x <= originX + drawLenPx + 1; x += gridM * scaleX) {
      ctx.beginPath();
      ctx.moveTo(x, groundY - ac.Hm * scaleY);
      ctx.lineTo(x, groundY);
      ctx.stroke();
    }
    for (let h = 0; h <= ac.Hm; h += gridM) {
      const py = groundY - h * scaleY;
      ctx.beginPath();
      ctx.moveTo(originX, py);
      ctx.lineTo(originX + drawLenPx, py);
      ctx.stroke();
    }

    const tl = toPx(0, ac.Hm);
    const br = toPx(ac.Lm, 0);
    ctx.fillStyle = '#09121E';
    ctx.fillRect(tl.px, tl.py, br.px - tl.px, br.py - tl.py);

    for (let i = 1; i <= room.beamCount; i++) {
      const y = ac.Lm * i / (room.beamCount + 1);
      const p = toPx(y, ac.Hm);
      ctx.fillStyle = '#9b7140'; ctx.strokeStyle = '#e8bd79';
      ctx.fillRect(p.px - 4, p.py, 8, Math.min(room.beamDepthM, ac.Hm) * scaleY);
      ctx.strokeRect(p.px - 4, p.py, 8, Math.min(room.beamDepthM, ac.Hm) * scaleY);
    }

    // Stage Riser
    const stEnd = toPx(ac.stageM, ac.stageH_m);
    ctx.fillStyle = '#1E3046';
    ctx.fillRect(tl.px, stEnd.py, stEnd.px - tl.px, groundY - stEnd.py);
    ctx.strokeStyle = '#4B729E';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(tl.px, stEnd.py, stEnd.px - tl.px, groundY - stEnd.py);

    // Worship Leader Silhouette
    const leaderFoot = toPx(ac.stageM - 0.8, ac.stageH_m);
    const leaderHead = toPx(ac.stageM - 0.8, ac.stageH_m + 1.72);
    ctx.strokeStyle = '#9EC1E6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(leaderFoot.px, leaderFoot.py);
    ctx.lineTo(leaderHead.px, leaderHead.py + 5);
    ctx.stroke();
    ctx.fillStyle = '#9EC1E6';
    ctx.beginPath();
    ctx.arc(leaderHead.px, leaderHead.py, 4, 0, Math.PI * 2);
    ctx.fill();

    // Seated Congregation
    const seatEnd = ac.shape === 'balcony' ? ac.Lm * 0.94 : ac.Lm - 1.2;
    for (let y = ac.stageM + 1.8; y < seatEnd; y += 1.25) {
      const earPt = toPx(y, 1.15);
      const hipPt = toPx(y, 0.45);
      ctx.strokeStyle = 'rgba(138, 162, 194, 0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(hipPt.px, groundY);
      ctx.lineTo(earPt.px, earPt.py + 3);
      ctx.stroke();
      ctx.fillStyle = 'rgba(180, 200, 224, 0.5)';
      ctx.beginPath();
      ctx.arc(earPt.px, earPt.py, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Balcony Deck
    if (ac.shape === 'balcony') {
      const balStartM = ac.Lm * 0.65;
      const balHeightM = clamp(ac.Hm * 0.44, 2.7, 5.0);
      const b1 = toPx(balStartM, balHeightM);
      const b2 = toPx(ac.Lm, balHeightM + 1.8);
      ctx.fillStyle = '#1E2540';
      ctx.strokeStyle = '#9D85FF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b1.px, b1.py);
      ctx.lineTo(b2.px, b2.py);
      ctx.lineTo(b2.px, b2.py + 12);
      ctx.lineTo(b1.px, b1.py + 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Main PA Mount (Pole vs Flown)
    const mainSpk = toPx(ac.mainY, ac.mainZ);
    paPxRef.current = mainSpk;
    const poleBot = toPx(ac.mainY, ac.stageH_m);
    if (ac.mainZ < ac.Hm * 0.62 && ac.resolvedPa !== 'linearray') {
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(poleBot.px, poleBot.py);
      ctx.lineTo(mainSpk.px, mainSpk.py);
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(mainSpk.px, mainSpk.py);
      ctx.lineTo(mainSpk.px, tl.py);
      ctx.stroke();
    }

    if (ac.layers.cones) {
      const aimEndM = ac.mainY + (ac.needsDelay ? ac.throwM * 0.72 : ac.throwM * 0.85);
      const aimEnd = toPx(aimEndM, 1.15);
      const aimTopDist = Math.min(ac.throwM * 0.92, ac.needsDelay ? ac.throwM * 0.78 : ac.throwM * 0.98);
      const halfV = (ac.paSpecs.vDeg * 0.5 * Math.PI) / 180;
      const tiltRad = (ac.downtiltDeg * Math.PI) / 180;
      const upperZ = clamp(ac.mainZ - aimTopDist * Math.tan(tiltRad - halfV), 0.2, ac.Hm);
      const lowerZ = clamp(ac.mainZ - aimTopDist * Math.tan(tiltRad + halfV), 0.2, ac.Hm);
      const upperEnd = toPx(ac.mainY + aimTopDist, upperZ);
      const lowerEnd = toPx(ac.mainY + aimTopDist, lowerZ);

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(mainSpk.px, mainSpk.py);
      ctx.lineTo(upperEnd.px, upperEnd.py);
      ctx.lineTo(lowerEnd.px, lowerEnd.py);
      ctx.closePath();
      ctx.fillStyle = 'rgba(28, 232, 181, 0.12)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(28, 232, 181, 0.55)';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = '#F2B233';
      ctx.beginPath();
      ctx.moveTo(mainSpk.px, mainSpk.py);
      ctx.lineTo(aimEnd.px, aimEnd.py);
      ctx.stroke();

      const midAim = {
        px: mainSpk.px + (aimEnd.px - mainSpk.px) * 0.45,
        py: mainSpk.py + (aimEnd.py - mainSpk.py) * 0.45 - 8
      };
      ctx.font = '700 9.5px "JetBrains Mono", monospace';
      ctx.fillStyle = '#F2B233';
      ctx.textAlign = 'center';
      ctx.fillText(`−${ac.downtiltDeg}° TILT`, midAim.px, midAim.py);
      ctx.restore();
    }

    if (ac.layers.rays) {
      const ceilHitY = ac.mainY + Math.max(4.0, (ac.Hm - ac.mainZ) * 2.1);
      if (ceilHitY < ac.Lm - 1.5) {
        const hitPt = toPx(ceilHitY, ac.Hm);
        const dropPt = toPx(Math.min(ac.Lm - 1, ceilHitY + 5.5), 1.2);
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = ac.material === 'treated' ? 'rgba(28,232,181,0.4)' : 'rgba(255,85,110,0.6)';
        ctx.beginPath();
        ctx.moveTo(mainSpk.px, mainSpk.py);
        ctx.lineTo(hitPt.px, hitPt.py);
        ctx.lineTo(dropPt.px, dropPt.py);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.fillStyle = '#22D3A7';
        ctx.fillRect(hitPt.px - 22, hitPt.py + 4, 44, 5);
        ctx.font = '700 8.5px "JetBrains Mono", monospace';
        ctx.fillStyle = '#22D3A7';
        ctx.textAlign = 'center';
        ctx.fillText('CEILING CLOUD', hitPt.px, hitPt.py - 8);
        ctx.restore();
      }
    }

    const dly = ac.speakers.find((s) => s.kind === 'delay-lr');
    if (dly) {
      const dPt = toPx(dly.yM, dly.zM);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(dPt.px - 6, dPt.py - 6, 12, 12);
      ctx.font = '700 9.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`DELAY (${dly.delayMs} ms)`, dPt.px + 10, dPt.py - 8);
      if (ac.layers.cones) {
        const dEnd = toPx(ac.Lm - 0.8, 1.15);
        ctx.beginPath();
        ctx.moveTo(dPt.px, dPt.py);
        ctx.lineTo(dEnd.px, dEnd.py - 18);
        ctx.lineTo(toPx(dly.yM + 1.5, 1.15).px, toPx(dly.yM + 1.5, 1.15).py);
        ctx.closePath();
        ctx.fillStyle = 'rgba(56, 189, 248, 0.11)';
        ctx.fill();
      }
    }

    for (const s of ac.bassSources) {
      const pt = toPx(s.yM, s.zM);
      ctx.fillStyle = s.polarity === 1 ? '#F2B233' : '#B196F7';
      ctx.fillRect(pt.px-6, pt.py-4, 12, 8);
    }
    const fill = ac.speakers.find(s => s.kind === 'front-fill');
    if (fill) {
      const pt = toPx(fill.yM, fill.zM);
      ctx.fillStyle = '#B196F7';
      ctx.fillRect(pt.px-4, pt.py-3, 8, 6);
    }
    if (hoveredPa || draggingPa) {
      ctx.beginPath();
      ctx.arc(mainSpk.px, mainSpk.py, 15, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    ctx.fillStyle = '#1CE8B5';
    ctx.fillRect(mainSpk.px - 7, mainSpk.py - 10, 14, 20);
    ctx.font = '700 9.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`PA (${formatCoordM(ac.mainZ, room.unit)} H)`, mainSpk.px - 11, mainSpk.py + 3);

    ctx.strokeStyle = '#5B84B1';
    ctx.lineWidth = 3;
    ctx.strokeRect(tl.px, tl.py, br.px - tl.px, br.py - tl.py);

    if (ac.layers.dims) {
      drawDimLine(ctx, tl.px, br.py, br.px, br.py, `LENGTH ${formatLength(ac.Lf, room.unit)}`, 24, false);
      drawDimLine(ctx, tl.px, tl.py, tl.px, br.py, `CEILING ${formatLength(ac.Hf, room.unit)}`, -24, true);
      drawDimLine(ctx, mainSpk.px, mainSpk.py, mainSpk.px, groundY, `MOUNT ${formatCoordM(ac.mainZ, room.unit)}`, 44, true);
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = '#38BDF8';
    ctx.font = '600 9px "JetBrains Mono", monospace';
    ctx.fillText('DRAG PA CABINET VERTICALLY TO CHANGE MOUNT HEIGHT & TILT', cw - 14, 19);

    drawTitleBlock(ctx, cw, ch, ac, room.unit, 'SIDE ELEVATION');
  }, [analysis, room.unit, room.beamCount, room.beamDepthM, hoveredPa, draggingPa, containerWidth]);

  const isNearPa = (px: number, py: number) => Math.hypot(px - paPxRef.current.px, py - paPxRef.current.py) <= 18;

  return (
    <canvas
      id="cadCanvas"
      ref={canvasRef}
      height={460}
      style={{
        display: 'block',
        width: '100%',
        cursor: draggingPa ? 'ns-resize' : hoveredPa ? 'ns-resize' : 'crosshair'
      }}
      onPointerDown={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        if (e.isPrimary && isNearPa(e.clientX - rect.left, e.clientY - rect.top)) { e.currentTarget.setPointerCapture(e.pointerId); setDraggingPa(true); }
      }}
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        if (draggingPa) {
          const { groundY, scaleY } = scaleRef.current;
          const nextZ = clamp((groundY - py) / scaleY, Math.max(analysis.stageH_m + 1.4, 2.2), analysis.Hm - 0.55);
          updateRoomManual({ mainZM: nextZ });
        } else {
          setHoveredPa(isNearPa(px, py));
        }
      }}
      onPointerUp={() => setDraggingPa(false)}
      onLostPointerCapture={() => setDraggingPa(false)}
      onPointerLeave={() => {
        setHoveredPa(false);
      }}
    />
  );
});
