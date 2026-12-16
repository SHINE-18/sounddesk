import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validSession } from '../src/audio-engine/sessions.ts';
import { defaults } from '../src/audio-engine/practice.ts';

test('stored sessions require three valid strips and consistent recording metadata',()=>{
  const session={id:'abc',title:'Rehearsal',updated:1,kit:'trio',mode:'voice',vocal:true,
    selected:2,names:[null,'bass.wav','Mic recording'],strips:[defaults,defaults,defaults]};
  assert.equal(validSession(session),true);
  for(const patch of [{mode:'unknown'},{names:[null,null,null]},{selected:3},{strips:[]},{title:'  '},{kit:'unknown'}]){
    assert.equal(validSession({...session,...patch}),false);
  }
});

test('the three practice recordings are synchronized four-bar PCM loops at 88 BPM',()=>{
  for(const track of ['drums','bass','keys']){
    const wav=readFileSync(new URL('../public/assets/practice/'+track+'.wav',import.meta.url));
    assert.equal(wav.toString('ascii',0,4),'RIFF');
    assert.equal(wav.readUInt16LE(20),1);
    assert.equal(wav.readUInt16LE(22),1);
    assert.equal(wav.readUInt16LE(34),16);
    const rate=wav.readUInt32LE(24);
    assert.equal(rate,44100);
    assert.equal(wav.length-44,2*Math.round(rate*16*60/88));
    let peak=0;
    for(let i=44;i<wav.length;i+=2) peak=Math.max(peak,Math.abs(wav.readInt16LE(i)));
    assert.ok(peak>10000 && peak<32767);
  }
});
