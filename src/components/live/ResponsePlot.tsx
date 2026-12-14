import type { Trace } from '../../audio/systemAnalysis';

export function ResponsePlot({ traces, phase, label, quality=false, delay=false }: { delay?:boolean; quality?:boolean; traces: (Trace | null)[]; phase: boolean; label?: string }) {
  const series = traces.map(t => quality
    ? t?.coherence?.map(p=>({hz:p.hz,db:p.value*100,phase:0})) ?? []
    : t?.points ?? []);
  const all = series.flat();
  if (!all.length) return null;
  const values = quality ? [] : all.map(p => p.db).sort((a,b) => a-b);
  const upper=values[Math.floor(values.length*.98)];
  const max = quality ? 100 : delay ? Math.ceil(upper)+2 : Math.ceil(upper / 6)*6+6;
  const min = quality ? 0 : delay ? Math.floor(values[Math.floor(values.length*.02)])-2 : max-48;
  const yOf = (n:number) => 12 + 110 * (phase ? (180 - ((n + 180) % 360 + 360) % 360 + 180) / 360 : Math.max(0,Math.min(1,(max-n)/(max-min))));
  return <svg className="lc-response" viewBox="-24 -4 696 158" role="img" aria-label={label ?? (delay ? 'Group delay in milliseconds' : quality ? 'Magnitude-squared coherence in percent' : phase ? 'Measured phase versus frequency' : 'Sub and main frequency responses')}>
    {[0,1,2,3,4].map(i => <g key={i}><line x1="37" x2="642" y1={12+i*27.5} y2={12+i*27.5}/><text x="31" y={15+i*27.5} textAnchor="end">{delay ? +(max-i*(max-min)/4).toFixed(2) : quality ? (100-i*25)+'%' : phase ? 180-i*90 : max-i*12}</text></g>)}
    {[20,100,1000,10000,20000].map(f => { const x = 38+Math.log10(f/20)/3*602; return <g key={f}><line x1={x} x2={x} y1="12" y2="122"/><text x={x} y="141" textAnchor="middle">{f>=1000 ? f/1000+'k' : f}</text></g>; })}
    {series.map((trace,index) => {
      let lastY = -1000;
      const points = trace.filter(p=> p.hz >=20 && p.hz <=20000) || [];
      const d = points.map((p, i) => {
        const x = 38+Math.log10(p.hz/20)/3*602, y = yOf(phase ? p.phase : p.db);
        const lift = !i || (phase && Math.abs(y-lastY)>55) || p.hz/points[i-1].hz > 1.45;
        lastY=y; return `${lift?'M':'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      }).join(' ');
      return <path key={index} d={d} stroke={['#8ee8d0', '#ffd56e', label?'#79baff':'#8ee8d0','#ffd56e'][index]} strokeDasharray={(index === 1 && label) || (!label && index>=2) ? '5 4' : undefined} fill="none" strokeWidth="1.6"/>;
    })}
  </svg>;
}

