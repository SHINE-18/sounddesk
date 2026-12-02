import test from 'node:test';
import assert from 'node:assert/strict';
import { bassLevelDb, computeRoomAcoustics, evaluatePointField } from '../src/acoustics/roomPhysics.ts';
import { useStationStore } from '../src/store/useStationStore.ts';
import { ROOM_PRESETS } from '../src/store/useStationStore.ts';
const base = useStationStore.getState().room;
const room = (subMode, manual={}) => computeRoomAcoustics({...base,subMode,manual});
test('moving center, cardioid and split sub cabinets changes the 70 Hz listener field',()=>{
  for (const mode of ['center','lr','cardioid']) {
    const a=room(mode), b=room(mode,{subXM:4,subYM:8,splitSubYM:8,splitSubInsetM:3});
    const read = r => bassLevelDb(r.bassSources, r.fohPosM.xM, r.fohPosM.yM);
    assert.ok(Math.abs(read(a)-read(b))>1);
    assert.equal(b.bassSources[0].yM,b.subs[0].yM);
    assert.equal(b.bassSources[0].xM,b.subs[0].xM);
    if(mode==='lr') assert.equal(b.bassSources[1].xM,b.Wm-b.bassSources[0].xM);
    if(mode==='cardioid') {
      assert.equal(b.bassSources[1].polarity,-1);
      assert.ok(Math.abs(b.bassSources[0].yM-b.bassSources[1].yM-1.07)<1e-6);
      assert.ok(bassLevelDb(b.bassSources,4,13)>bassLevelDb(b.bassSources,4,3)+5);
    }
  }
  assert.equal(room('none').bassSources.length,0);
});
test('moving the front fill updates its direct field separately from the subs',()=>{
  const a=room('center'), b=room('center',{fillXM:2,fillYM:5});
  assert.notEqual(evaluatePointField(a,2,6).directEnergy,evaluatePointField(b,2,6).directEnergy);
  assert.deepEqual(a.bassSources,b.bassSources);
});
test('single-sub far-field level follows inverse distance',()=>{
  const a=room('center'), s=a.bassSources[0];
  assert.ok(Math.abs(bassLevelDb([s],s.xM,s.yM+6)-bassLevelDb([s],s.xM,s.yM+12)-6.02)<.1);
});

test('Indian venue scenarios produce finite coverage and scenario-specific planning limits',()=>{
  for (const [id,preset] of Object.entries(ROOM_PRESETS)) {
    const analysis=computeRoomAcoustics({...base,...preset,activePreset:id,manual:{}});
    assert.ok(analysis.coverage.percent>=0 && analysis.coverage.percent<=100,id);
    assert.ok(Number.isFinite(analysis.coverage.spreadDb),id);
    assert.equal(analysis.coverage.sampleCount,154,id);
    assert.equal(analysis.paSpecs.hDeg,preset.horizontalCoverageDeg,id);
    assert.equal(analysis.paSpecs.vDeg,preset.verticalCoverageDeg,id);
  }
  const school=computeRoomAcoustics({...base,...ROOM_PRESETS.school,manual:{}});
  assert.equal(school.boundaryLimitDbA,50);
  const pandal=computeRoomAcoustics({...base,...ROOM_PRESETS.pandal,manual:{}});
  assert.equal(pandal.grade,'OPEN / FREE-FIELD');
  assert.equal(pandal.boundaryLimitDbA,45);
});

test('audience layout changes capacity while keeping occupancy explicit',()=>{
  const seated=computeRoomAcoustics({...base,audienceLayout:'seated',crowd:.6,manual:{}});
  const standing=computeRoomAcoustics({...base,audienceLayout:'standing',crowd:.6,manual:{}});
  assert.ok(standing.maxSeats>seated.maxSeats);
  assert.equal(standing.seatedPeople,Math.round(standing.maxSeats*.6));
});

test('added fills and subs affect their modeled fields while stage monitors do not',()=>{
  const speaker={id:'test',model:'',xM:base.widFt*.3048/2,yM:2};
  const bare=computeRoomAcoustics({...base,subMode:'none',extraSpeakers:[],manual:{}});
  const fill=computeRoomAcoustics({...base,subMode:'none',extraSpeakers:[{...speaker,role:'fill'}],manual:{}});
  const monitor=computeRoomAcoustics({...base,subMode:'none',extraSpeakers:[{...speaker,role:'monitor'}],manual:{}});
  const sub=computeRoomAcoustics({...base,subMode:'none',extraSpeakers:[{...speaker,role:'sub'}],manual:{}});
  assert.ok(evaluatePointField(fill,speaker.xM,4).directEnergy>evaluatePointField(bare,speaker.xM,4).directEnergy);
  assert.equal(evaluatePointField(monitor,speaker.xM,4).directEnergy,evaluatePointField(bare,speaker.xM,4).directEnergy);
  assert.equal(sub.bassSources.length,1);
});

test('upper-floor preset initializes a structural sketch without treating it as acoustic simulation',()=>{
  useStationStore.getState().applyRoomPreset('building');
  const config=useStationStore.getState().room;
  assert.equal(config.floorNumber,3);
  assert.equal(config.beamCount,3);
  assert.equal(config.columnPairs,2);
  const withGrid=computeRoomAcoustics(config);
  const withoutGrid=computeRoomAcoustics({...config,beamCount:0,columnPairs:0});
  assert.equal(withGrid.rt1k,withoutGrid.rt1k);
  assert.deepEqual(withGrid.coverage,withoutGrid.coverage);
});

