import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';

type Item = { id: number; type: string; model: string; quantity: number; notes: string };
const types = ['Main speaker', 'Subwoofer', 'Front fill', 'Delay speaker', 'Stage monitor', 'Mixer', 'Amplifier', 'DSP / crossover', 'Microphone', 'Other'];

export function SystemInventory() {
  const [items, setItems] = useState<Item[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('sounddesk.systemInventory') || '[]');
      return Array.isArray(saved) ? saved.filter(item => item && typeof item.id === 'number' && typeof item.type === 'string' && typeof item.model === 'string' && typeof item.quantity === 'number' && typeof item.notes === 'string') : [];
    } catch { return []; }
  });
  const [nextId, setNextId] = useState(() => Math.max(0, ...items.map(item => item.id)) + 1);
  useEffect(() => { try { localStorage.setItem('sounddesk.systemInventory', JSON.stringify(items)); } catch { /* Storage may be unavailable. */ } }, [items]);
  const update = (id: number, changes: Partial<Item>) => setItems(previous => previous.map(item => item.id === id ? { ...item, ...changes } : item));
  return <section className="ms-box cad-inventory">
    <div className="ms-box__hdr"><div><span className="ms-box__title">Your Sound System</span><p className="cad-inventory__intro">Keep a list of the equipment you plan to use.</p></div>
      <button type="button" className="btn btn--outline btn--sm" onClick={() => { setItems(previous => [...previous, { id: nextId, type: 'Main speaker', model: '', quantity: 1, notes: '' }]); setNextId(id => id + 1); }}><Plus size={14} /> Add equipment</button>
    </div>
    <div className="ms-box__body">
      <p className="cad-inventory__note">This list is for planning. Set the PA type, sub placement and speaker beam angles in the controls above to change the coverage model. Equipment names do not automatically load manufacturer data.</p>
      {items.length === 0 && <p className="cad-inventory__empty">No equipment added yet. Add speakers, microphones, amplifiers or a mixer to describe your system.</p>}
      <div className="cad-inventory__list">{items.map((item, index) => <div className="cad-equipment" key={item.id}>
        <div className="cad-equipment__head"><strong>Equipment {index + 1}</strong><button type="button" className="btn btn--ghost btn--sm" aria-label={`Remove equipment ${index + 1}`} onClick={() => setItems(previous => previous.filter(entry => entry.id !== item.id))}><Trash2 size={14} /> Remove</button></div>
        <div className="cad-equipment__fields">
          <label>Type<select value={item.type} onChange={e => update(item.id, { type: e.target.value })}>{types.map(type => <option key={type}>{type}</option>)}</select></label>
          <label>Brand and model<input value={item.model} placeholder="e.g. your speaker model" onChange={e => update(item.id, { model: e.target.value })} /></label>
          <label>Quantity<input type="number" min="1" max="100" value={item.quantity} onChange={e => update(item.id, { quantity: Math.max(1, Math.min(100, Number(e.target.value) || 1)) })} /></label>
          <label>Notes / specifications<input value={item.notes} placeholder="Power, impedance, placement…" onChange={e => update(item.id, { notes: e.target.value })} /></label>
        </div>
      </div>)}</div>
      <p className="cad-inventory__note">Equipment entries are saved in this browser when storage is available.</p>
    </div>
  </section>;
}
