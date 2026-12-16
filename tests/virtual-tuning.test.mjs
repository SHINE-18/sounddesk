import {test} from 'node:test';
import assert from 'node:assert/strict';
import {virtualResponse,initialSetup,venues} from '../src/audio/virtualTuning.ts';
const neutral={gain:0,q:2,hz:250};
test('baseline is independent of adjustments and follows seat and venue',()=>{
  for(const venue of Object.keys(venues)){
    const s={...initialSetup,venue};
    const a=virtualResponse(s,neutral);
    assert.equal(a.before,a.after);
    const b=virtualResponse({...s,gain:3},neutral);
    assert.deepEqual(a.original,b.original);
    assert.ok(b.predicted.points.every((p,i)=>Math.abs(p.db-a.original.points[i].db-3)<1e-8));
    assert.notEqual(a.offset,virtualResponse({...s,micX:20},neutral).offset);
    assert.notEqual(a.main,virtualResponse({...s,mainX:40},neutral).main);
    assert.notEqual(a.sub,virtualResponse({...s,subX:20},neutral).sub);
  }
});
test('outdoor time alignment adds in phase, inversion cancels at crossover',()=>{
  const s={...initialSetup,venue:'Outdoors',crossover:20*1000**(96/480)};
  const {offset}=virtualResponse(s,neutral);
  const level=(opts)=>virtualResponse({...s,...opts},neutral).predicted.points[96].db;
  assert.ok(level({delay:offset})>level({}));
  assert.ok(level({delay:offset})>level({delay:offset,invert:true})+10);
});
test('manual EQ changes only the modeled curve at the selected frequency',()=>{
  const result=virtualResponse(initialSetup,{hz:20*1000**.5,gain:-6,q:1});
  assert.ok(Math.abs(result.predicted.points[240].db-result.original.points[240].db+6)<1e-8);
  assert.ok(result.target.points.every(p=>p.db===0));
});

test('room target changes the score without applying a boost to the audio model',()=>{
  const reference=virtualResponse(initialSetup,neutral);
  const room=virtualResponse(initialSetup,neutral,'worship');
  assert.deepEqual(room.predicted,reference.predicted);
  assert.deepEqual(room.original,reference.original);
  assert.equal(room.before,room.after);
  const errors=room.original.points.map((p,i)=>(p.db-room.target.points[i].db)**2);
  assert.equal(room.before, Math.sqrt(errors.reduce((sum,n)=>sum+n,0)/errors.length));
  assert.notEqual(room.before,reference.before);
});
