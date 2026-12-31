import {describe,expect,it} from 'vitest';
import {advance,branchPath,routeOf,branchMap,canContinueAfterEnding,canRestartFrom,choose,completion,continueAfterEnding,emptyProgress,isEnded,optionAvailability,pendingChoice,restart,restartFrom,setPlayerName,skip,start,topOption,validateStory,type State} from './engine';
import {glulinkStory,ownedSkin} from './glulink';
import {hasRealStory} from './testData';

const story=glulinkStory();
const owned=()=>emptyProgress([ownedSkin(3393)]);
// Advance to the next branch choice, answering in-story replies with their first option.
const toChoice=(s:State)=>{for(let i=0;i<20000&&!isEnded(s);i++){const c=pendingChoice(s);if(c&&!c.inline)break;s=c?choose(s,c.options[0].id):advance(s);}return s;};
const play=(s:State,picks:string[])=>{for(const p of picks){s=toChoice(s);s=choose(s,p);}return toChoice(s);};
const avail=(s:State,id:string)=>{const c=pendingChoice(s)!;return optionAvailability(s,c.id,c.options.find(o=>o.id===id)!);};
const HAPPY=['S1','S4-2','S9-1','S14-2','S17-1'];

describe.runIf(hasRealStory)('gluring engine on the client Glulink graph',()=>{
 it('graph from the design tables is consistent: 100 nodes, 5 choices per route',()=>{
  expect(validateStory(story)).toEqual([]);
  expect(Object.keys(story.scenes)).toHaveLength(100);
  const choices=Object.values(story.scenes).filter(s=>s.steps.some(st=>st.type==='choice'&&!st.inline)).map(s=>s.id);
  expect(choices).toEqual(['P2','S4','S9','S14','S17','D5','D12','D15','D20']);
  expect(story.endings.filter(e=>e.kind==='bad').map(e=>e.id)).toEqual(['S4-1','S9-3','S14-1','D5-3','D12-1B','D15-3B']);
 });

 it('first run: skin 3393 opens 大切な記憶, the other route is force-locked, bad ends need a clear',()=>{
  let s=toChoice(start(story,owned()));
  expect(avail(s,'S1')).toEqual({ok:true});
  expect(avail(s,'D1')).toEqual({ok:false,reason:'force-locked'});
  expect(avail(toChoice(start(story)),'S1')).toEqual({ok:false,reason:'needs-story'});
  s=toChoice(choose(s,'S1'));
  expect(avail(s,'S4-1')).toEqual({ok:false,reason:'needs-clear'});
  expect(topOption(s)?.id).toBe('S4-2');
 });

 it('happy route clears, opens bad ends and the branch map; the special ending needs both happy ends',()=>{
  let s=play(start(story,owned()),HAPPY);
  expect(s.play.ended).toBe('S17-1E');
  expect(s.progress.cleared).toBe(true);
  expect(canContinueAfterEnding(s)).toBe(false);
  expect(canRestartFrom(s,'S4')).toBe(true);
  s=toChoice(restartFrom(s,'S4'));
  expect(avail(s,'S4-1')).toEqual({ok:true});
  s=toChoice(choose(s,'S4-1'));
  expect(s.play.ended).toBe('S4-1');
  s={...s,progress:{...s.progress,endingsSeen:[...s.progress.endingsSeen,'D20-2C']}};
  s=toChoice(restartFrom(s,'S17'));s=toChoice(choose(s,'S17-1'));
  expect(canContinueAfterEnding(s)).toBe(true);
  s=toChoice(continueAfterEnding(s));
  expect(s.play.ended).toBe('E3');
 });

 it('research mode unlocks every option',()=>{
  const s=toChoice(start(story,{...emptyProgress(),unlockAll:true}));
  expect(avail(s,'D1')).toEqual({ok:true});
 });

 it('before clearing, a replayed choice must repeat the earlier pick',()=>{
  let s=play(start(story,owned()),['S1','S4-3']);
  s=play(restart(s),['S1']);
  expect(avail(s,'S4-2')).toEqual({ok:false,reason:'replay-locked'});
  expect(avail(s,'S4-3')).toEqual({ok:true});
 });

 it('skip stops at choices and leaves a synopsis entry when the client has one',()=>{
  let s=start(story,owned());
  for(let i=0;i<50&&pendingChoice(s)?.id!=='P2';i++){s=skip(s);const c=pendingChoice(s);if(c?.inline)s=choose(s,c.options[0].id);}
  expect(pendingChoice(s)?.id).toBe('P2');
  expect(s.play.log.some(e=>e.kind==='synopsis')).toBe(true);
 });

 it('in-story replies (S9-2) show once and play only the picked option\'s lines',()=>{
  const story=glulinkStory('zh-Hans'),base=restartFrom(start(story,{...emptyProgress([ownedSkin(3393)]),unlockAll:true}),'S9-2');
  const toChoice=(s:State)=>{for(let i=0;i<100&&!pendingChoice(s);i++)s=advance(s);return s;};
  const run=(option:string)=>{let s=toChoice(base);const id=pendingChoice(s)!.id;s=choose(s,option);
   for(let i=0;i<3;i++)s=advance(s);return {id,next:pendingChoice(s)?.id,lines:s.play.log.slice(-3).map(e=>e.text)};};
  const cough=run('0'),ahead=run('1');
  expect(cough.next).not.toBe(cough.id);expect(ahead.next).not.toBe(ahead.id);
  expect(cough.lines[0]).toContain('清了清嗓子');
  expect(ahead.lines.join()).not.toContain('清了清嗓子');
 });
 it('branch path lists the choices from the start to a scene and names its route',()=>{
  const story=glulinkStory('zh-Hans'),path=branchPath(story,'S9-2');
  expect(path[0].id).toBe(story.start);expect(path.at(-1)!.id).toBe('S9-2');
  expect(path.find(p=>p.id==='S1')?.label).toContain('校服');
  expect(routeOf('S9-2').key).toBe('S');expect(routeOf('D3').key).toBe('D');
  for(const id of Object.keys(story.scenes))expect(branchPath(story,id).at(-1)!.id).toBe(id);
 });
 it('fills the player name and validates it',()=>{
  expect(()=>setPlayerName(emptyProgress(),'一')).toThrow();
  expect(()=>setPlayerName(emptyProgress(),'abc')).toThrow();
  expect(setPlayerName(emptyProgress(),'团长大人').playerName).toBe('团长大人');
 });

 it('branch map reaches every node and completion grows',()=>{
  expect(branchMap(story).order.sort()).toEqual(Object.keys(story.scenes).sort());
  const s=start(story,owned());
  expect(completion(play(s,HAPPY))).toBeGreaterThan(completion(s));
 });
});

describe.runIf(hasRealStory)('walkthrough tree',()=>{
 it('reaches every scene once in full and opens any scene in research mode',async()=>{
  const {branchTree}=await import('./engine');
  const {glulinkStory}=await import('./glulink');
  const story=glulinkStory('zh-Hans'),full=new Set<string>();
  const walk=(n:ReturnType<typeof branchTree>)=>{if(!n.repeat){expect(full.has(n.id)).toBe(false);full.add(n.id);}n.children.forEach(walk);};
  walk(branchTree(story));
  expect(full.size).toBe(Object.keys(story.scenes).length);
  const s=start(story,{...emptyProgress(),unlockAll:true});
  expect(canRestartFrom(s,'D20-2C')).toBe(true);
  expect(canRestartFrom(start(story),'D20-2C')).toBe(false);
 });
});
