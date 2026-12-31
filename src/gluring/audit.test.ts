import {describe,expect,it} from 'vitest';
import {advance,choose,currentScene,emptyProgress,isEnded,pendingChoice,restartFrom,start,type State} from './engine';
import {glulinkStory,ownedSkin} from './glulink';
import {hasRealStory} from './testData';

// Whole-story audit: every scene, every option, played to its end with one pick per choice.
describe.runIf(hasRealStory)('Gluring whole-story audit',()=>{
 if(!hasRealStory)return;
 const story=glulinkStory('zh-Hans');
 const base=start(story,{...emptyProgress([ownedSkin(3393)]),unlockAll:true});
 it('no inline choice repeats right after itself and every reply line belongs to a choice in its scene',()=>{
  const problems:string[]=[];
  for(const sc of Object.values(story.scenes)){
   const ids=new Set<string>();
   sc.steps.forEach((st,i)=>{
    if(st.type==='choice'){if(ids.has(st.id))problems.push(`${sc.id}: choice ${st.id} twice`);ids.add(st.id);
     const prev=sc.steps[i-1];if(prev?.type==='choice'&&JSON.stringify(prev.options.map(o=>o.label))===JSON.stringify(st.options.map(o=>o.label)))problems.push(`${sc.id}: same options back to back at ${i}`);}
    if(st.type==='msg'){// Video calls have motion-only beats (no subtitle), as in the client table.
     if(!st.text.trim()&&!(sc.mode==='videocall'&&st.meta?.spine))problems.push(`${sc.id}: empty line ${i}`);
     if(st.when&&!ids.has(st.when.choice))problems.push(`${sc.id}: line ${i} needs unknown choice`);}
   });
  }
  expect(problems).toEqual([]);
 });
 it('every option of every scene plays to the scene end with one pick each, and no option is left without lines or a path',()=>{
  const problems:string[]=[];let paths=0;
  for(const sc of Object.values(story.scenes)){
   const choices=sc.steps.filter(s=>s.type==='choice');
   const width=Math.max(1,...choices.map(c=>c.type==='choice'?c.options.length:1));
   for(let pick=0;pick<width;pick++){
    let s:State=restartFrom(base,sc.id),clicks=0;
    for(let g=0;g<2000&&s.play.scene===sc.id&&!isEnded(s);g++){
     const c=pendingChoice(s);
     if(c){const o=c.options[Math.min(pick,c.options.length-1)];const before=s;s=choose(s,o.id);clicks++;
      if(s.play.scene===sc.id&&pendingChoice(s)?.id===c.id)problems.push(`${sc.id}: choice ${c.id} still pending after a pick`);
      if(before===s)problems.push(`${sc.id}: pick did nothing`);continue;}
     const n=advance(s);if(n===s){if(!sc.next)break;problems.push(`${sc.id}: stuck at step ${s.play.step}`);break;}s=n;
    }
    if(s.play.scene===sc.id&&!isEnded(s)&&sc.next)problems.push(`${sc.id}: did not finish (pick ${pick})`);
    if(clicks>choices.length)problems.push(`${sc.id}: ${clicks} picks for ${choices.length} choices`);
    paths++;
   }
  }
  expect(problems).toEqual([]);expect(paths).toBeGreaterThan(100);
 });
 it('lists video-call lines for the media audit',()=>{
  const calls=Object.values(story.scenes).filter(s=>s.mode==='videocall');
  const lines=calls.flatMap(sc=>sc.steps.flatMap(st=>st.type==='msg'&&st.meta?.spine?[{scene:sc.id,spine:st.meta.spine,motion:st.meta.motion,loop:st.meta.loop,variant:!!st.meta.variant,voice:st.meta.voice}]:[]));
  // eslint-disable-next-line no-undef
  (globalThis as any).process?.env?.GLURING_AUDIT_OUT&&require('node:fs').writeFileSync(process.env.GLURING_AUDIT_OUT,JSON.stringify({calls:calls.map(c=>c.id),lines}));
  expect(calls.length).toBeGreaterThan(0);
 });
});
