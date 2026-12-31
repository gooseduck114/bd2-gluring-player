import {describe,expect,it} from 'vitest';
import {MOUTH,phonemeAt} from './VideoCallSpine';
import {realLipsync} from './testData';
const lipsync=realLipsync??{};

describe('video-call lip sync',()=>{
 it('picks the segment that has started',()=>{
  const s:[number,number][]=[[0,0],[1,0.02],[4,0.14],[8,0.5]];
  expect(phonemeAt(s,0.01)).toBe(0);expect(phonemeAt(s,0.2)).toBe(4);expect(phonemeAt(s,9)).toBe(8);
 });
 it('maps every exported phoneme to a mouth pose',()=>{
  const used=new Set(Object.values(lipsync as unknown as Record<string,[number,number][]>).flat().map(([p])=>p));
  for(const p of used)expect(MOUTH[p]).toMatch(/^mouth_/);
 });
});
