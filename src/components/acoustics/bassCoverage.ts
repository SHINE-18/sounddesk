import { bassLevelDb, roomWidthAtY, type RoomAnalysis } from '../../acoustics/roomPhysics';

export function bassCoverage(ac: RoomAnalysis) {
  const span = Math.max(roomWidthAtY(ac.Wm, ac.Lm, ac.shape, 0), roomWidthAtY(ac.Wm, ac.Lm, ac.shape, ac.Lm));
  const canvas = document.createElement('canvas');
  canvas.width = 220;
  canvas.height = Math.max(32, Math.min(320, Math.round(220 * span / ac.Lm)));
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(canvas.width, canvas.height);
  const bands = new Int16Array(canvas.width * canvas.height);
  for (let col = 0; col < canvas.width; col++) {
    const y = (col + 0.5) * ac.Lm / canvas.width;
    const width = roomWidthAtY(ac.Wm, ac.Lm, ac.shape, y);
    for (let row = 0; row < canvas.height; row++) {
      const lateral = ((row + 0.5) / canvas.height - 0.5) * span;
      if (Math.abs(lateral) > width / 2) continue;
      const db = bassLevelDb(ac.bassSources, ac.Wm / 2 + lateral, y);
      const i = row * canvas.width + col;
      bands[i] = Math.floor(db / 6);
      const edge = (col > 0 && bands[i-1] !== bands[i]) || (row > 0 && bands[i-canvas.width] !== bands[i]);
      image.data[i*4] = 247;
      image.data[i*4+1] = 168;
      image.data[i*4+2] = 65;
      image.data[i*4+3] = edge ? 170 : Math.max(0, Math.min(104, (db+33)*3));
    }
  }
  ctx.putImageData(image, 0, 0);
  return { canvas, span };
}

