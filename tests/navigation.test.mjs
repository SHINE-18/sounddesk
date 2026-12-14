import test from 'node:test';
import assert from 'node:assert/strict';
import { currentPage, exercises, groups, pages, path, resumePage } from '../src/navigation.ts';

test('all tools have a unique menu destination and active state',()=>{
  const keys=[...groups.flatMap(g=>g.items),'measure'];
  assert.deepEqual(keys.sort(),Object.keys(pages).sort());
  for(const key of keys){
    const url=new URL(pages[key].to,'https://localhost');
    assert.equal(currentPage(url.pathname,url.search),key);
  }
  assert.equal(new Set(path).size,path.length);
  assert.deepEqual(path.map(k=>pages[k].label),['Guided lessons','Analog mixer','Multitrack mixer','Room planner','Virtual tuning lab','Challenges']);
});

test('resume preserves the selected tool and only links to known pages',()=>{
  for(const route of ['/analog?practice=compress&from=lessons','/measure?tool=fill','/mixing-station?tab=pivots',pages.lab.to]){
    assert.equal(resumePage(route).to,route);
  }
  for(const route of ['/','//other.site','/missing']) assert.equal(resumePage(route),null);
  assert.equal(currentPage('/measure','?tool=alignment'),'measure');
  assert.equal(currentPage('/live-sound','?tool=alignment&mode=beginner'),'lab');
  assert.deepEqual(Object.values(exercises).map(e=>e.mode),['ear','mix','compress','gain']);
});
