import {test} from 'node:test';
import assert from 'node:assert/strict';
import {targetLevel} from '../src/audio/roomTarget.ts';
import {modelEq} from '../src/audio/systemAnalysis.ts';

test('room reference uses log interpolation and retains the presence dip',()=>{
  const level=hz=>targetLevel(hz,'worship');
  assert.equal(level(20),18);
  assert.equal(level(63),14);
  assert.equal(level(125),10);
  assert.ok(Math.abs(level(Math.sqrt(125*250))-7.5)<1e-8);
  assert.equal(level(500),0);
  assert.equal(level(3000),-2.5);
  assert.equal(level(16000),0);
  assert.equal(targetLevel(250,-1),2);
});

test('Auto EQ fits a relative target to measured levels and leaves a matching trace alone',()=>{
  const points=Array.from({length:481},(_,i)=>{
    const hz=20*1000**(i/480);
    return {hz,phase:0,db:targetLevel(hz,'worship')-14};
  });
  const model=modelEq({name:'Matching room',points},'worship',75,12000);
  assert.ok(model);
  assert.equal(model.target(3000),-16.5);
  assert.equal(model.target(125),-4);
  assert.deepEqual(model.filters,[]);
});
