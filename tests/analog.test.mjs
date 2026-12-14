import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults, validMix, gainResult, compressedLevel, choices, newQuestion} from '../src/audio-engine/practice.ts';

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
