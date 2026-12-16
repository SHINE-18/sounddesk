// Approximate relative levels read from Collaborate Worship's Room EQ Cheat Sheet.
// Interpolate on the log frequency axis. Hold the endpoints outside the drawing.
const anchors = [
  [31.5,18], [63,14], [125,10], [250,5], [500,0],
  [2000,0], [3000,-2.5], [3500,-2.5], [5000,0], [16000,0]
] as const;

export type RoomTarget = number | 'worship';

export function targetLevel(hz:number, target:RoomTarget) {
  if (typeof target === 'number') return target * Math.log2(hz/1000);
  if (hz <= anchors[0][0]) return anchors[0][1];
  for (let i=1;i<anchors.length;i++){
    const [end,b] = anchors[i];
    if (hz>end) continue;
    if (hz===end) return b;
    const [start,a] = anchors[i-1];
    return a+(b-a)*Math.log(hz/start)/Math.log(end/start);
  }
  return 0;
}
