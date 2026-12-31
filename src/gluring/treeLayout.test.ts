import {describe,expect,it} from 'vitest';
import {branchTree} from './engine';
import {glulinkStory} from './glulink';
import {layoutTree} from './treeLayout';
describe('tree layout',()=>{
 it('puts every scene in exactly one run and keeps children under their parent',()=>{
  const story=glulinkStory('zh-Hans'),{segs,columns,depth}=layoutTree(branchTree(story));
  const owned=segs.filter(s=>!s.joins).flatMap(s=>s.scenes);
  expect(new Set(owned).size).toBe(owned.length);
  expect(owned.length).toBe(Object.keys(story.scenes).length);
  for(const s of segs)for(const c of s.children)expect(c.depth).toBe(s.depth+1);
  console.log('segments',segs.length,'columns',columns,'depth',depth);
 });
});
