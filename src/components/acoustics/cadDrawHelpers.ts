import { formatCoordM, formatLength, type RoomAnalysis } from '../../acoustics/roomPhysics';
import type { RoomUnit } from '../../store/useStationStore';

export function drawDimLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  text: string,
  offset: number,
  vertical: boolean
): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(138, 162, 194, 0.65)';
  ctx.fillStyle = '#A8C0DC';
  ctx.lineWidth = 1;
  ctx.font = '600 10px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (!vertical) {
    const yy = y1 + offset;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1, yy + (offset > 0 ? 4 : -4));
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2, yy + (offset > 0 ? 4 : -4));
    ctx.moveTo(x1, yy);
    ctx.lineTo(x2, yy);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x1, yy);
    ctx.lineTo(x1 + 6, yy - 3);
    ctx.lineTo(x1 + 6, yy + 3);
    ctx.closePath();
    ctx.moveTo(x2, yy);
    ctx.lineTo(x2 - 6, yy - 3);
    ctx.lineTo(x2 - 6, yy + 3);
    ctx.closePath();
    ctx.fill();

    const midX = (x1 + x2) / 2;
    const tw = ctx.measureText(text).width + 10;
    ctx.fillStyle = '#04080E';
    ctx.fillRect(midX - tw / 2, yy - 7, tw, 14);
    ctx.fillStyle = '#CFE0F5';
    ctx.fillText(text, midX, yy);
  } else {
    const xx = x1 + offset;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(xx + (offset > 0 ? 4 : -4), y1);
    ctx.moveTo(x2, y2);
    ctx.lineTo(xx + (offset > 0 ? 4 : -4), y2);
    ctx.moveTo(xx, y1);
    ctx.lineTo(xx, y2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(xx, y1);
    ctx.lineTo(xx - 3, y1 + 6);
    ctx.lineTo(xx + 3, y1 + 6);
    ctx.closePath();
    ctx.moveTo(xx, y2);
    ctx.lineTo(xx - 3, y2 - 6);
    ctx.lineTo(xx + 3, y2 - 6);
    ctx.closePath();
    ctx.fill();

    const midY = (y1 + y2) / 2;
    ctx.save();
    ctx.translate(xx, midY);
    ctx.rotate(-Math.PI / 2);
    const tw = ctx.measureText(text).width + 10;
    ctx.fillStyle = '#04080E';
    ctx.fillRect(-tw / 2, -7, tw, 14);
    ctx.fillStyle = '#CFE0F5';
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

export function drawTitleBlock(
  ctx: CanvasRenderingContext2D,
  cw: number,
  ch: number,
  ac: RoomAnalysis,
  unit: RoomUnit,
  viewLabel: string
): void {
  const bw = 258;
  const bh = 62;
  const bx = cw - bw - 12;
  const by = ch - bh - 12;

  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(7, 13, 22, 0.92)';
  ctx.strokeStyle = '#29425F';
  ctx.lineWidth = 1.2;
  ctx.fillRect(bx, by, bw, bh);
  ctx.strokeRect(bx, by, bw, bh);

  ctx.beginPath();
  ctx.moveTo(bx, by + 20);
  ctx.lineTo(bx + bw, by + 20);
  ctx.moveTo(bx, by + 42);
  ctx.lineTo(bx + bw, by + 42);
  ctx.strokeStyle = '#1D3048';
  ctx.stroke();

  ctx.font = '700 9px "JetBrains Mono", monospace';
  ctx.fillStyle = '#1CE8B5';
  ctx.fillText(`SOUNDDESK ACOUSTIC CAD · ${viewLabel}`, bx + 9, by + 13);

  ctx.font = '500 9px "JetBrains Mono", monospace';
  ctx.fillStyle = '#CFE0F5';
  ctx.fillText(
    `DIMS: ${formatLength(ac.Lf, unit)} × ${formatLength(ac.Wf, unit)} × ${formatLength(ac.Hf, unit)}`,
    bx + 9,
    by + 34
  );
  ctx.fillStyle = ac.gradeColor;
  ctx.fillText(`${ac.reverbApplicable ? `RT60(1k): ${ac.rt1k}s` : 'OPEN / FREE-FIELD'} | Dc: ${formatCoordM(ac.dcM, unit)}`, bx + 9, by + 54);
  ctx.restore();
}

