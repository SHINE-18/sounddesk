import { bassCoverage } from './bassCoverage';
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import {
  bassLevelDb,
  clamp,
  evaluatePointField,
  formatCoordM,
  formatLength,
  FT_TO_M,
  roomWidthAtY,
  type RoomAnalysis
} from '../../acoustics/roomPhysics';
import { useStationStore } from '../../store/useStationStore';
import { drawDimLine, drawTitleBlock } from './cadDrawHelpers';

type DragTarget = 'pa-l' | 'pa-r' | 'dly-l' | 'dly-r' | 'sub' | 'sub-l' | 'sub-r' | 'fill' | 'foh' | `extra:${string}` | null;

interface DragHandleMeta {
  id: Exclude<DragTarget, null>;
  px: number;
  py: number;
  label: string;
  anchorX?: number;
}

interface Props {
  analysis: RoomAnalysis;
}

export const CadFloorCanvas = forwardRef<HTMLCanvasElement, Props>(function CadFloorCanvas({ analysis }, ref) {
  const { room, updateRoomManual, updateRoom } = useStationStore();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const handlesRef = useRef<DragHandleMeta[]>([]);
  const pointerOffset = useRef({ x: 0, y: 0 });
  const transformRef = useRef({ originX: 74, centerY: 230, scale: 10 });

  const [hoveredHandle, setHoveredHandle] = useState<DragTarget>(null);
  const [draggingHandle, setDraggingHandle] = useState<DragTarget>(null);
  const [hoverPx, setHoverPx] = useState<{ px: number; py: number } | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(780);

  const bassMap = useMemo(() => analysis.layers.bass && analysis.bassSources.length ? bassCoverage(analysis) : null, [analysis]);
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

  // Re-render 2D Floor Blueprint cleanly on analysis / hover / drag / resize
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

    const padL = 74;
    const padR = 54;
    const padT = 56;
    const padB = 82;
    const availW = cw - padL - padR;
    const availH = ch - padT - padB;
    const maxWDisplay = ac.shape === 'fan' ? ac.Wm * 1.18 : ac.Wm;
    const scale = Math.min(availW / ac.Lm, availH / maxWDisplay);

    const drawLenPx = ac.Lm * scale;
    const originX = padL + (availW - drawLenPx) / 2;
    const centerY = padT + availH / 2;
    transformRef.current = { originX, centerY, scale };

    const toPx = (xM: number, yM: number) => ({
      px: originX + yM * scale,
      py: centerY + (xM - ac.Wm / 2) * scale
    });

    // Grid
    const gridStepM = room.unit === 'm' ? 1 : 5 * FT_TO_M;
    ctx.strokeStyle = 'rgba(28, 72, 118, 0.16)';
    ctx.lineWidth = 1;
    for (let x = padL % (gridStepM * scale); x < cw; x += gridStepM * scale) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, ch);
      ctx.stroke();
    }
    for (let y = padT % (gridStepM * scale); y < ch; y += gridStepM * scale) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(cw, y);
      ctx.stroke();
    }

    const traceRoomPath = () => {
      const fW = roomWidthAtY(ac.Wm, ac.Lm, ac.shape, 0);
      const rW = roomWidthAtY(ac.Wm, ac.Lm, ac.shape, ac.Lm);
      const fTop = toPx((ac.Wm - fW) / 2, 0);
      const fBot = toPx((ac.Wm + fW) / 2, 0);
      const rTop = toPx((ac.Wm - rW) / 2, ac.Lm);
      const rBot = toPx((ac.Wm + rW) / 2, ac.Lm);
      ctx.beginPath();
      ctx.moveTo(fTop.px, fTop.py);
      ctx.lineTo(rTop.px, rTop.py);
      ctx.lineTo(rBot.px, rBot.py);
      ctx.lineTo(fBot.px, fBot.py);
      ctx.closePath();
    };

    traceRoomPath();
    ctx.fillStyle = '#09121E';
    ctx.fill();

    ctx.save();
    traceRoomPath();
    ctx.clip();

    // Evenly spaced structural grid is a planning sketch, not a measured survey.
    for (let i = 1; i <= room.beamCount; i++) {
      const y = ac.Lm * i / (room.beamCount + 1);
      const width = roomWidthAtY(ac.Wm, ac.Lm, ac.shape, y);
      const a = toPx((ac.Wm - width) / 2, y), b = toPx((ac.Wm + width) / 2, y);
      ctx.save(); ctx.strokeStyle = 'rgba(255,190,90,.75)'; ctx.setLineDash([5, 4]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(a.px, a.py); ctx.lineTo(b.px, b.py); ctx.stroke(); ctx.restore();
    }

    // SPL & Bass Comb-Filtering Heatmap
    if (ac.layers.spl) {
      const cellPx = 11;
      const stepM = cellPx / scale;
      for (let yM = ac.stageM * 0.6; yM < ac.Lm; yM += stepM) {
        const wAtY = roomWidthAtY(ac.Wm, ac.Lm, ac.shape, yM);
        const xStart = (ac.Wm - wAtY) / 2;
        for (let xM = xStart; xM < xStart + wAtY; xM += stepM) {
          const ev = evaluatePointField(ac, xM, yM);
          const p = toPx(xM, yM);
          const norm = clamp(ev.directEnergy * 4.8 * ev.clarityScore, 0, 1);
          if (norm > 0.65) ctx.fillStyle = `rgba(28, 232, 181, ${(0.08 + norm * 0.14).toFixed(2)})`;
          else if (norm > 0.35) ctx.fillStyle = 'rgba(79, 140, 255, 0.12)';
          else ctx.fillStyle = 'rgba(255, 85, 110, 0.14)';
          ctx.fillRect(p.px, p.py - cellPx / 2, cellPx + 0.6, cellPx + 0.6);
        }
      }
    }

    // Stage Platform Box
    const stTop = toPx((ac.Wm - roomWidthAtY(ac.Wm, ac.Lm, ac.shape, 0)) / 2, 0);
    const stBot = toPx((ac.Wm + roomWidthAtY(ac.Wm, ac.Lm, ac.shape, ac.stageM)) / 2, ac.stageM);
    ctx.fillStyle = 'rgba(30, 48, 70, 0.72)';
    ctx.fillRect(stTop.px, Math.min(stTop.py, stBot.py), stBot.px - stTop.px, Math.abs(stBot.py - stTop.py));

    ctx.strokeStyle = '#3D6188';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(stBot.px, toPx((ac.Wm - roomWidthAtY(ac.Wm, ac.Lm, ac.shape, ac.stageM)) / 2, ac.stageM).py);
    ctx.lineTo(stBot.px, stBot.py);
    ctx.stroke();

    // Stage Curtain
    ctx.strokeStyle = '#1CE8B5';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(stTop.px + 6, stTop.py + 10);
    ctx.lineTo(stTop.px + 6, toPx((ac.Wm + roomWidthAtY(ac.Wm, ac.Lm, ac.shape, 0)) / 2, 0).py - 10);
    ctx.stroke();

    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.fillStyle = '#9EC1E6';
    const stageMid = toPx(ac.Wm * 0.28, ac.stageM * 0.42);
    ctx.textAlign = 'center';
    ctx.fillText('STAGE', stageMid.px, stageMid.py + 3);

    // Congregation Seating
    const seatStartY = ac.stageM + Math.max(1.4, (ac.Lm - ac.stageM) * 0.08);
    const seatEndY = ac.Lm - 1.4;
    ctx.fillStyle = 'rgba(138, 162, 194, 0.16)';
    for (let ry = seatStartY; ry < seatEndY; ry += 1.05) {
      const rw = roomWidthAtY(ac.Wm, ac.Lm, ac.shape, ry);
      const wingPad = Math.max(1.0, rw * 0.11);
      const aisleW = Math.max(1.2, rw * 0.09);
      const sideBlockW = (rw - 2 * wingPad - aisleW) / 2;
      if (sideBlockW > 0.8) {
        const pTop = toPx((ac.Wm - rw) / 2 + wingPad, ry);
        const pBot = toPx(ac.Wm / 2 + aisleW / 2, ry);
        const hPx = sideBlockW * scale;
        ctx.fillRect(pTop.px, pTop.py, Math.max(4, 0.45 * scale), hPx);
        ctx.fillRect(pBot.px, pBot.py, Math.max(4, 0.45 * scale), hPx);
      }
    }

    // Balcony Overhang
    if (ac.shape === 'balcony') {
      const balY = ac.Lm * 0.65;
      const bw = roomWidthAtY(ac.Wm, ac.Lm, ac.shape, balY);
      const bT = toPx((ac.Wm - bw) / 2, balY);
      const bB = toPx((ac.Wm + bw) / 2, balY);
      const rEnd = toPx(ac.Wm / 2, ac.Lm);

      ctx.fillStyle = 'rgba(124, 92, 255, 0.12)';
      ctx.fillRect(bT.px, bT.py, rEnd.px - bT.px, bB.py - bT.py);
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = '#9D85FF';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(bT.px, bT.py);
      ctx.lineTo(bB.px, bB.py);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = '700 9.5px "JetBrains Mono", monospace';
      ctx.fillStyle = '#C4B5FD';
      ctx.textAlign = 'left';
      ctx.fillText('BALCONY OVERHANG', bT.px + 8, bT.py + 16);
    }

    if (bassMap) {
      ctx.drawImage(bassMap.canvas, originX, centerY-bassMap.span*scale/2, ac.Lm*scale, bassMap.span*scale);
    }

    // Critical Distance Dc Dashed Arc
    const pStageMid = toPx(ac.Wm / 2, ac.mainY);
    const dcPx = ac.dcM * scale;
    ctx.save();
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = 'rgba(242, 178, 51, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(pStageMid.px, pStageMid.py, dcPx, -Math.PI * 0.44, Math.PI * 0.44);
    ctx.stroke();
    ctx.font = '600 9.5px "JetBrains Mono", monospace';
    ctx.fillStyle = '#F2B233';
    ctx.textAlign = 'left';
    if (pStageMid.px + dcPx < toPx(ac.Wm / 2, ac.Lm).px - 24) {
      ctx.fillText(`Dc ${formatCoordM(ac.dcM, room.unit)}`, pStageMid.px + dcPx * 0.72, pStageMid.py + dcPx * 0.56);
    }
    ctx.restore();

    // Dispersion Cones
    if (ac.layers.cones) {
      const drawCone = (
        xM: number,
        yM: number,
        toeDeg: number,
        hDeg: number,
        reachM: number,
        colorFill: string,
        colorStroke: string,
        isDashed: boolean
      ) => {
        const org = toPx(xM, yM);
        const reachPx = reachM * scale;
        const halfRad = (hDeg * 0.5 * Math.PI) / 180;
        const toeRad = (toeDeg * Math.PI) / 180;

        ctx.save();
        if (isDashed) ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(org.px, org.py);
        ctx.arc(org.px, org.py, reachPx, toeRad - halfRad, toeRad + halfRad);
        ctx.closePath();
        ctx.fillStyle = colorFill;
        ctx.fill();
        ctx.strokeStyle = colorStroke;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      };

      const mainReachM = Math.min(ac.throwM * 0.96, ac.needsDelay ? ac.throwM * 0.76 : ac.throwM * 1.05);
      drawCone(
        ac.mainXLeft,
        ac.mainY,
        ac.toeInDeg,
        ac.paSpecs.hDeg,
        mainReachM,
        'rgba(28, 232, 181, 0.08)',
        'rgba(28, 232, 181, 0.48)',
        false
      );
      drawCone(
        ac.mainXRight,
        ac.mainY,
        -ac.toeInDeg,
        ac.paSpecs.hDeg,
        mainReachM,
        'rgba(28, 232, 181, 0.08)',
        'rgba(28, 232, 181, 0.48)',
        false
      );

      const dly = ac.speakers.find((s) => s.kind === 'delay-lr');
      if (dly && dly.x2M !== undefined) {
        const dReach = (ac.Lm - dly.yM) * 1.05;
        drawCone(dly.xM, dly.yM, 0, 80, dReach, 'rgba(56, 189, 248, 0.09)', 'rgba(56, 189, 248, 0.55)', true);
        drawCone(dly.x2M, dly.yM, 0, 80, dReach, 'rgba(56, 189, 248, 0.09)', 'rgba(56, 189, 248, 0.55)', true);
      }

      const ff = ac.speakers.find((s) => s.kind === 'front-fill');
      if (ff) {
        drawCone(ff.xM, ff.yM, 0, 100, Math.min(6.0, ac.throwM * 0.3), 'rgba(177, 150, 247, 0.10)', 'rgba(177, 150, 247, 0.72)', true);
      }
    }

    // Reflections & Acoustic Panels
    if (ac.layers.rays) {
      const topWallAtRef = toPx((ac.Wm - roomWidthAtY(ac.Wm, ac.Lm, ac.shape, ac.reflectY)) / 2, ac.reflectY);
      const botWallAtRef = toPx((ac.Wm + roomWidthAtY(ac.Wm, ac.Lm, ac.shape, ac.reflectY)) / 2, ac.reflectY);
      const pL = toPx(ac.mainXLeft, ac.mainY);
      const pR = toPx(ac.mainXRight, ac.mainY);
      const targetCenter = toPx(ac.Wm / 2, Math.min(ac.Lm - 1.5, ac.reflectY * 1.55));

      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = ac.material === 'treated' ? 'rgba(28, 232, 181, 0.4)' : 'rgba(255, 85, 110, 0.55)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(pL.px, pL.py);
      ctx.lineTo(topWallAtRef.px, topWallAtRef.py);
      ctx.lineTo(targetCenter.px, targetCenter.py);
      ctx.moveTo(pR.px, pR.py);
      ctx.lineTo(botWallAtRef.px, botWallAtRef.py);
      ctx.lineTo(targetCenter.px, targetCenter.py);
      ctx.stroke();
      ctx.restore();

      const panelW = Math.max(22, 1.8 * scale);
      [ac.reflectY, ac.secondReflectY].forEach((ry, idx) => {
        const wY = roomWidthAtY(ac.Wm, ac.Lm, ac.shape, ry);
        const tP = toPx((ac.Wm - wY) / 2, ry);
        const bP = toPx((ac.Wm + wY) / 2, ry);

        ctx.fillStyle = '#22D3A7';
        ctx.fillRect(tP.px - panelW / 2, tP.py, panelW, 5);
        ctx.fillRect(bP.px - panelW / 2, bP.py - 5, panelW, 5);

        if (idx === 0) {
          ctx.font = '700 8.5px "JetBrains Mono", monospace';
          ctx.fillStyle = '#22D3A7';
          ctx.textAlign = 'center';
          ctx.fillText('PANEL A1', tP.px, tP.py + 15);
          ctx.fillText('PANEL A1', bP.px, bP.py - 10);
        }
      });

      const rW = roomWidthAtY(ac.Wm, ac.Lm, ac.shape, ac.Lm);
      const bwTop = toPx((ac.Wm - rW * 0.72) / 2, ac.Lm);
      const bwBot = toPx((ac.Wm + rW * 0.72) / 2, ac.Lm);
      ctx.fillStyle = '#F2B233';
      ctx.fillRect(bwTop.px - 6, bwTop.py, 6, bwBot.py - bwTop.py);

      const trapPx = Math.max(10, 0.9 * scale);
      const drawTrap = (xM: number, yM: number, dirX: number, dirY: number) => {
        const pt = toPx(xM, yM);
        ctx.fillStyle = 'rgba(242, 178, 51, 0.75)';
        ctx.beginPath();
        ctx.moveTo(pt.px, pt.py);
        ctx.lineTo(pt.px + dirX * trapPx, pt.py);
        ctx.lineTo(pt.px, pt.py + dirY * trapPx);
        ctx.closePath();
        ctx.fill();
      };
      drawTrap((ac.Wm - roomWidthAtY(ac.Wm, ac.Lm, ac.shape, 0)) / 2, 0, 1, 1);
      drawTrap((ac.Wm + roomWidthAtY(ac.Wm, ac.Lm, ac.shape, 0)) / 2, 0, 1, -1);
      drawTrap((ac.Wm - rW) / 2, ac.Lm, -1, 1);
      drawTrap((ac.Wm + rW) / 2, ac.Lm, -1, -1);
    }

    ctx.restore();

    // Outer Architectural Walls
    traceRoomPath();
    ctx.strokeStyle = '#5B84B1';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Vocal Mics
    [-0.18, 0, 0.18].forEach((frac) => {
      const mPt = toPx(ac.Wm / 2 + ac.Wm * frac, ac.stageM - 0.8);
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.arc(mPt.px, mPt.py, 3.2, 0, Math.PI * 2);
      ctx.fill();
    });

    // Build Draggable Handles & Draw Speakers
    const nextHandles: DragHandleMeta[] = [];

    const drawDraggableSpeaker = (
      handleId: Exclude<DragTarget, null>,
      xM: number,
      yM: number,
      label: string,
      color: string,
      isDelay: boolean
    ) => {
      const p = toPx(xM, yM);
      nextHandles.push({ id: handleId, px: p.px, py: p.py, label });
      const activeGlow = hoveredHandle === handleId || draggingHandle === handleId;

      ctx.save();
      ctx.translate(p.px, p.py);
      if (activeGlow) {
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      ctx.fillStyle = color;
      ctx.strokeStyle = '#04080E';
      ctx.lineWidth = 1.5;
      if (isDelay) {
        ctx.fillRect(-5.5, -5.5, 11, 11);
        ctx.strokeRect(-5.5, -5.5, 11, 11);
      } else {
        ctx.fillRect(-6.5, -7.5, 13, 15);
        ctx.strokeRect(-6.5, -7.5, 13, 15);
      }
      ctx.font = '700 9.5px "JetBrains Mono", monospace';
      ctx.fillStyle = color;
      ctx.textAlign = 'left';
      ctx.fillText(label, 10, 3);
      ctx.restore();
    };

    ac.speakers.forEach((sp) => {
      if (sp.kind === 'main-l') {
        drawDraggableSpeaker('pa-l', sp.xM, sp.yM, 'PA-L', '#1CE8B5', false);
      } else if (sp.kind === 'main-r') {
        drawDraggableSpeaker('pa-r', sp.xM, sp.yM, 'PA-R', '#1CE8B5', false);
      } else if (sp.kind === 'front-fill') {
        drawDraggableSpeaker('fill', sp.xM, sp.yM, 'FF', '#B196F7', true);
      } else if (sp.kind === 'delay-lr' && sp.x2M !== undefined) {
        drawDraggableSpeaker('dly-l', sp.xM, sp.yM, `DLY ${sp.delayMs}ms`, '#38BDF8', true);
        drawDraggableSpeaker('dly-r', sp.x2M, sp.yM, `DLY ${sp.delayMs}ms`, '#38BDF8', true);
      }
    });

    ac.subs.forEach((sb) => {
      if (sb.id === 'SUB-L/R' && sb.x2M !== undefined) {
        [sb.xM, sb.x2M].forEach((sx, idx) => {
          drawDraggableSpeaker(idx === 0 ? 'sub-l' : 'sub-r', sx, sb.yM, idx === 0 ? 'SUB-L' : 'SUB-R', '#F2B233', true);
        });
      } else {
        const p = toPx(sb.xM, sb.yM);
        nextHandles.push({ id: 'sub', px: p.px, py: p.py, label: sb.id });
        const activeGlow = hoveredHandle === 'sub' || draggingHandle === 'sub';
        if (activeGlow) {
          ctx.beginPath();
          ctx.arc(p.px, p.py, 15, 0, Math.PI * 2);
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
        ctx.fillStyle = sb.id === 'SUB-CARD' ? '#A78BFA' : '#F2B233';
        ctx.fillRect(p.px - 8, p.py - 8, 16, 16);
        if (sb.id === 'SUB-CARD') {
          const rear = toPx(sb.xM, ac.bassSources[1].yM);
          nextHandles.push({ id: 'sub', px: rear.px, py: rear.py, anchorX: p.px, label: 'Cardioid rear' });
          ctx.strokeStyle = '#A78BFA';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(rear.px - 5, rear.py - 8, 10, 16);
        }
        ctx.font = '700 9px "JetBrains Mono", monospace';
        ctx.fillStyle = sb.id === 'SUB-CARD' ? '#C4B5FD' : '#F2B233';
        ctx.textAlign = 'center';
        ctx.fillText(sb.id, p.px - (sb.id === 'SUB-CARD' ? 5 : 0), p.py + 21);
      }
    });

    ac.extraSpeakers.forEach((speaker, index) => {
      drawDraggableSpeaker(`extra:${speaker.id}`, speaker.xM, speaker.yM,
        `${speaker.role === 'monitor' ? 'MON' : speaker.role === 'fill' ? 'FILL' : 'SUB'} ${index + 1}`,
        speaker.role === 'monitor' ? '#fb7185' : speaker.role === 'fill' ? '#c4b5fd' : '#f2b233', true);
    });

    for (let i = 1; i <= room.columnPairs; i++) {
      const y = ac.Lm * i / (room.columnPairs + 1);
      const width = roomWidthAtY(ac.Wm, ac.Lm, ac.shape, y);
      const inset = Math.min(room.columnInsetM, width / 2 - 0.1);
      for (const x of [(ac.Wm - width) / 2 + inset, (ac.Wm + width) / 2 - inset]) {
        const p = toPx(x, y); ctx.fillStyle = '#dca95d'; ctx.strokeStyle = '#16120c'; ctx.lineWidth = 1;
        ctx.fillRect(p.px - 5, p.py - 5, 10, 10); ctx.strokeRect(p.px - 5, p.py - 5, 10, 10);
      }
    }

    // Draggable FOH Mix Desk
    const fohPt = toPx(ac.fohPosM.xM, ac.fohPosM.yM);
    nextHandles.push({ id: 'foh', px: fohPt.px, py: fohPt.py, label: 'FOH DESK' });
    const fohGlow = hoveredHandle === 'foh' || draggingHandle === 'foh';
    if (fohGlow) {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(fohPt.px - 11, fohPt.py - 19, 22, 38);
    }
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 1.4;
    ctx.fillRect(fohPt.px - 8, fohPt.py - 16, 16, 32);
    ctx.strokeRect(fohPt.px - 8, fohPt.py - 16, 16, 32);
    ctx.font = '700 8.5px "JetBrains Mono", monospace';
    ctx.fillStyle = '#38BDF8';
    ctx.textAlign = 'center';
    ctx.fillText('FOH DESK', fohPt.px, fohPt.py - 21);

    handlesRef.current = nextHandles;

    // Dimension Lines
    if (ac.layers.dims) {
      const fW = roomWidthAtY(ac.Wm, ac.Lm, ac.shape, 0);
      const rW = roomWidthAtY(ac.Wm, ac.Lm, ac.shape, ac.Lm);
      const topFront = toPx((ac.Wm - fW) / 2, 0);
      const topRear = toPx((ac.Wm - rW) / 2, ac.Lm);
      const botRear = toPx((ac.Wm + rW) / 2, ac.Lm);
      const botStage = toPx((ac.Wm + roomWidthAtY(ac.Wm, ac.Lm, ac.shape, ac.stageM)) / 2, ac.stageM);
      const botFront = toPx((ac.Wm + fW) / 2, 0);

      const topBoundaryY = Math.min(topFront.py, topRear.py);
      drawDimLine(ctx, topFront.px, topBoundaryY, topRear.px, topBoundaryY, `LENGTH ${formatLength(ac.Lf, room.unit)}`, -24, false);
      drawDimLine(ctx, botFront.px, Math.max(botFront.py, botRear.py), botStage.px, Math.max(botFront.py, botRear.py), `STAGE ${formatLength(ac.stageF, room.unit)}`, 24, false);
      drawDimLine(ctx, topRear.px, topRear.py, botRear.px, botRear.py, `WIDTH ${formatLength(rW / FT_TO_M, room.unit)}`, 24, true);
    }

    // Top Legend + Drag hint
    ctx.font = '600 9.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#F2B233';
    if (bassMap) ctx.fillText('70 Hz bass · 6 dB contours', 14, 20);
    ctx.fillStyle = '#A6B8C8';
    if (cw > 490) {
      ctx.textAlign = 'right';
      ctx.fillText('Drag a cabinet or the FOH desk', cw-14, 20);
    }

    // Live Acoustic Probe Readout
    if (hoverPx && !draggingHandle) {
      const yM = (hoverPx.px - originX) / scale;
      const xM = (hoverPx.py - centerY) / scale + ac.Wm / 2;
      if (yM >= 0 && yM <= ac.Lm && xM >= 0 && xM <= ac.Wm) {
        const ev = evaluatePointField(ac, xM, yM);
        const relDb = (20 * Math.log10(Math.max(0.05, ev.nearestMain / 5))).toFixed(1);
        const handleNote = hoveredHandle ? `Drag ${hoveredHandle.toUpperCase()} | ` : '';
        const boxTxt = `${handleNote}Throw: ${formatCoordM(ev.nearestMain, room.unit)} | Loss: -${Math.max(0, Number(relDb))} dB` +
          (bassMap ? ` | Bass ${bassLevelDb(ac.bassSources, xM, yM).toFixed(1)} dB rel.` : '');

        ctx.save();
        ctx.strokeStyle = 'rgba(28, 232, 181, 0.35)';
        ctx.setLineDash([2, 3]);
        ctx.beginPath();
        ctx.moveTo(hoverPx.px, padT - 10);
        ctx.lineTo(hoverPx.px, ch - padB + 10);
        ctx.moveTo(padL - 10, hoverPx.py);
        ctx.lineTo(cw - padR + 10, hoverPx.py);
        ctx.stroke();

        ctx.font = '600 9.5px "JetBrains Mono", monospace';
        const tw = ctx.measureText(boxTxt).width + 14;
        const bx = clamp(hoverPx.px + 12, 12, cw - tw - 12);
        const by = clamp(hoverPx.py - 26, 28, ch - 84);
        ctx.fillStyle = 'rgba(6, 12, 20, 0.94)';
        ctx.strokeStyle = hoveredHandle ? '#FFFFFF' : '#1CE8B5';
        ctx.setLineDash([]);
        ctx.fillRect(bx, by, tw, 20);
        ctx.strokeRect(bx, by, tw, 20);
        ctx.fillStyle = '#E2E8F0';
        ctx.textAlign = 'left';
        ctx.fillText(boxTxt, bx + 7, by + 13);
        ctx.restore();
      }
    }

    drawTitleBlock(ctx, cw, ch, ac, room.unit, '2D FLOOR PLAN');
  }, [analysis, bassMap, room.unit, room.beamCount, room.columnPairs, room.columnInsetM, hoverPx, hoveredHandle, draggingHandle, containerWidth]);

  const hitTestHandle = (px: number, py: number): DragHandleMeta | null => {
    let nearest: DragHandleMeta | null = null;
    let radius = 14;
    for (const handle of handlesRef.current) {
      const distance = Math.hypot(px-handle.px, py-handle.py);
      if (distance <= radius) { nearest = handle; radius = distance; }
    }
    return nearest;
  };

  const applyDragMove = (target: Exclude<DragTarget, null>, px: number, py: number) => {
    const { originX, centerY, scale } = transformRef.current;
    const ac = analysis;
    const yM = (px - originX) / scale;
    const xM = (py - centerY) / scale + ac.Wm / 2;

    if (target.startsWith('extra:')) {
      const id = target.slice(6);
      const y = clamp(yM, 0, ac.Lm);
      const width = roomWidthAtY(ac.Wm, ac.Lm, ac.shape, y);
      const x = clamp(xM, (ac.Wm - width) / 2, (ac.Wm + width) / 2);
      updateRoom({ extraSpeakers: room.extraSpeakers.map(s => s.id === id ? { ...s, xM: x, yM: y } : s) });
    } else if (target === 'pa-l' || target === 'pa-r') {
      const clampedY = clamp(yM, ac.stageM * 0.65, ac.Lm * 0.42);
      const wAtY = roomWidthAtY(ac.Wm, ac.Lm, ac.shape, clampedY);
      const leftEdge = (ac.Wm - wAtY) / 2;
      const rightEdge = leftEdge + wAtY;
      const distFromWall = target === 'pa-l' ? xM - leftEdge : rightEdge - xM;
      const inset = clamp(distFromWall, 0.4, wAtY * 0.38);
      updateRoomManual({ mainYM: clampedY, mainEdgeInsetM: inset });
    } else if (target === 'dly-l' || target === 'dly-r') {
      const clampedY = clamp(yM, ac.mainY + 2.5, ac.Lm - 1.5);
      const wAtY = roomWidthAtY(ac.Wm, ac.Lm, ac.shape, clampedY);
      const leftEdge = (ac.Wm - wAtY) / 2;
      const rightEdge = leftEdge + wAtY;
      const frac = clamp((target === 'dly-l' ? xM - leftEdge : rightEdge - xM) / wAtY, 0.08, 0.42);
      updateRoomManual({ delayYM: clampedY, delayEdgeFrac: frac });
    } else if (target === 'fill') {
      updateRoomManual({ fillXM: xM, fillYM: clamp(yM, 0.5, ac.Lm*0.5) });
    } else if (target === 'sub-l' || target === 'sub-r') {
      updateRoomManual({ splitSubYM: yM, splitSubInsetM: target === 'sub-l' ? xM : ac.Wm-xM });
    } else if (target === 'sub') {
      updateRoomManual({
        subXM: xM,
        subYM: clamp(yM, 0.5, ac.Lm * 0.5)
      });
    } else if (target === 'foh') {
      updateRoomManual({
        fohXM: clamp(xM, 1.2, ac.Wm - 1.2),
        fohYM: clamp(yM, ac.stageM + 2.0, ac.Lm - 1.0)
      });
    }
  };

  return (
    <canvas
      id="cadCanvas"
      ref={canvasRef}
      height={460}
      style={{
        display: 'block',
        width: '100%',
        cursor: draggingHandle ? 'grabbing' : hoveredHandle ? 'grab' : 'crosshair'
      }}
      onPointerDown={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const hit = hitTestHandle(e.clientX - rect.left, e.clientY - rect.top);
        if (hit && e.isPrimary && e.button === 0) {
          pointerOffset.current = { x: (hit.anchorX ?? hit.px) - (e.clientX-rect.left), y: hit.py - (e.clientY-rect.top) };
          e.currentTarget.setPointerCapture(e.pointerId);
          setDraggingHandle(hit.id);
        }
      }}
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        if (draggingHandle) {
          if (e.isPrimary) applyDragMove(draggingHandle, px+pointerOffset.current.x, py+pointerOffset.current.y);
        } else {
          setHoverPx({ px, py });
          setHoveredHandle(hitTestHandle(px, py)?.id ?? null);
        }
      }}
      onPointerUp={() => setDraggingHandle(null)}
      onLostPointerCapture={() => setDraggingHandle(null)}
      onPointerLeave={() => {
        setHoveredHandle(null);
        setHoverPx(null);
      }}
    />
  );
});
