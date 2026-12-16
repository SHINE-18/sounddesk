import test from 'node:test';
import assert from 'node:assert/strict';
import {limits, recallStrips, defaults, validMix, gainResult, compressedLevel, choices, newQuestion} from '../src/audio-engine/practice.ts';

test('analog snapshots reject missing, malformed and unsafe parameters',()=>{
  const mix=[defaults,defaults,defaults];
  assert.ok(validMix(mix));
  assert.ok(!validMix([]));
  for(const patch of [{gain:Infinity},{mute:'false'},{ratio:0},{frequency:20000},{level:null},{q:NaN}])
    assert.ok(!validMix([{...defaults,...patch},defaults,defaults]));
});
test('gain exercise scores measured input peaks including target boundaries',()=>{
  for(const db of [-12,-9,-6]) assert.match(gainResult(db),/Good level/);
  assert.match(gainResult(0),/clipping/);
  assert.match(gainResult(-5),/hot/);
  assert.match(gainResult(-13),/quiet/);
});
test('compressor curve preserves quiet sounds and reduces peaks above threshold',()=>{
  assert.equal(compressedLevel(-30,-24,4),-30);
  assert.equal(compressedLevel(-8,-24,4),-20);
  assert.equal(compressedLevel(-8,-24,1),-8);
});
test('every ear training question has a selectable frequency and gain',()=>{
  for(let i=0;i<100;i++){
    const q=newQuestion();
    assert.ok(choices.includes(q.frequency));
    assert.equal(Math.abs(q.gain),9);
  }
});

test('console EQ accepts full boost and cut and adapts older sweeps on recall',()=>{
  const mix=[120,1000,8000].map(frequency=>({...defaults,frequency,high:15,low:-15,mid:15}));
  assert.ok(validMix(mix));
  assert.deepEqual(limits.frequency,[250,5000]);
  assert.deepEqual(recallStrips(mix).map(s=>s.frequency),[250,1000,5000]);
  assert.equal(mix[0].frequency,120);
  assert.ok(!validMix([{...defaults,high:16},defaults,defaults]));
});
