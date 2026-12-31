// Phone-chat story engine for the Gluring-style interaction (chat + call scenes, choices, endings).
// Pure and serialisable: every function returns a new state, so the UI, tests and save slots share one model.
// System rules follow the public GameWith guide (2026-12-31) and the client's Glulink tables (docs/pipeline.md).

export type Speaker='npc'|'player'|'system';
export type EndingKind='happy'|'normal'|'bad'|'special'|'route';

/** A line inside an in-story reply block plays only after that option was picked at that inline choice. */
export type When={choice:string;option:string};
export type Step=
 |{type:'msg';from:Speaker;text:string;meta?:LineMeta;when?:When}
 |{type:'image';from:Speaker;src:string;caption?:string}
 |{type:'collect';id:string}
 /** Placeholder for content the player shows as a card until its assets are restored (visual-novel timeline, video call…). */
 |{type:'content';kind:string;ref?:string|number;text:string}
 |{type:'choice';id:string;options:ChoiceOption[];inline?:boolean}
 |{type:'ending';kind:EndingKind;id:string;title:string};

/** Visual-novel details carried by a line: speaker name, sprites, background and voice resource names. */
export type LineMeta={name?:string;face?:string;bg?:string;voice?:string;illust?:string;style?:'narration'|'thought'|'line';
 /** Video call: Spine model, motion played once, then its loop; variant adds the standalone build's _v3. */
 spine?:string;motion?:string;loop?:string;variant?:boolean;
 /** Visual novel: standing Spine in screen slot 0–5, its _face animation and CharAction (meaning not yet confirmed). */
 stand?:{skeleton:string;slot:number;face?:string;action?:number;speaking?:boolean}};

export type ChoiceOption={
 id:string;label:string;
 /** Scene that follows this option; without one the current scene goes on (in-story replies). */
 next?:string;
 /** Locked before the story is cleared once (bad-end branches). */
 afterClear?:boolean;
 /** Needs another purchasable story/skin, by story id. */
 requiresStory?:string;
 /** Locked by the client regardless of progress (unreleased route). */
 forceLocked?:boolean;
 /** Lock reason text from the client, shown instead of the generic one. */
 lockText?:string;
};

export type SceneMode='chat'|'call'|'videocall'|'novel'|'unknown';
export type Scene={id:string;title:string;mode:SceneMode;synopsis:string;steps:Step[];next?:string;
 /** After this scene's ending, the story may go on to this scene once every ending in unlockEndings is seen. */
 afterEnding?:string;unlockEndings?:string[]};
export type Collectible={id:string;name:string;scene:string;icon?:string};
/** Lobby wallpaper a scene unlocks (GlulinkNode reward type 25 → LobbySettingItemTable SpecialIllust<id>). src is unset for the animated one. */
export type Wallpaper={id:number;scene:string;src?:string;thumb:string;animated?:boolean};
export type Story={id:string;title:string;character:{name:string;avatar?:string};contacts?:{name:string;avatar?:string;note?:string}[];profilePictures?:string[];start:string;scenes:Record<string,Scene>;collectibles:Collectible[];wallpapers?:Wallpaper[];endings:{id:string;kind:EndingKind;title:string}[]};

export type LogEntry={scene:string;step:number;from:Speaker;text:string;src?:string;meta?:LineMeta;kind?:'msg'|'image'|'choice'|'ending'|'collect'|'synopsis'|'scene'|'content'};

export type Progress={
 /** Persistent across playthroughs. */
 cleared:boolean;endingsSeen:string[];collected:string[];visitedScenes:string[];
 /** Last choice taken per choice id; before clearing a replayed choice must repeat it. */
 history:Record<string,string>;
 ownedStories:string[];playerName:string;
 /** Research mode: ignore every lock to explore unreleased or post-clear branches. */
 unlockAll?:boolean;
};
export type Play={scene:string;step:number;log:LogEntry[];choices:Record<string,string>;ended?:string};
export type State={story:Story;progress:Progress;play:Play};

export const emptyProgress=(owned:string[]=[]):Progress=>({cleared:false,endingsSeen:[],collected:[],visitedScenes:[],history:{},ownedStories:owned,playerName:'团长'});

const add=(list:string[],value:string)=>list.includes(value)?list:[...list,value];
/** Puts the player name into a line: {player} (prototype data) and {MASTER_NAME} (client StoryText). */
export const fill=(text:string,progress:Progress)=>text.replaceAll('{player}',progress.playerName).replaceAll('{MASTER_NAME}',progress.playerName);

export function validateStory(story:Story):string[]{
 const errors:string[]=[];
 if(!story.scenes[story.start])errors.push(`start scene ${story.start} missing`);
 const endingIds=new Set(story.endings.map(e=>e.id));
 for(const scene of Object.values(story.scenes)){
  if(scene.next&&!story.scenes[scene.next])errors.push(`${scene.id}: next ${scene.next} missing`);
  if(scene.afterEnding&&!story.scenes[scene.afterEnding])errors.push(`${scene.id}: afterEnding ${scene.afterEnding} missing`);
  const terminal=scene.steps.some(s=>s.type==='choice'||s.type==='ending');
  if(!terminal&&!scene.next)errors.push(`${scene.id}: no choice, ending or next scene`);
  for(const step of scene.steps){
   if(step.type==='choice')for(const o of step.options)if(o.next&&!story.scenes[o.next])errors.push(`${scene.id}/${step.id}/${o.id}: next ${o.next} missing`);
   if(step.type==='ending'&&!endingIds.has(step.id))errors.push(`${scene.id}: ending ${step.id} not listed`);
   if(step.type==='collect'&&!story.collectibles.some(c=>c.id===step.id))errors.push(`${scene.id}: collectible ${step.id} not listed`);
  }
 }
 return errors;
}

function enterScene(state:State,sceneId:string):State{
 const scene=state.story.scenes[sceneId];
 if(!scene)throw Error(`Unknown scene ${sceneId}`);
 return {...state,progress:{...state.progress,visitedScenes:add(state.progress.visitedScenes,sceneId)},
  play:{...state.play,scene:sceneId,step:0,log:[...state.play.log,{scene:sceneId,step:-1,from:'system',text:scene.title,kind:'scene'}]}};
}

export function start(story:Story,progress:Progress=emptyProgress()):State{
 return enterScene({story,progress,play:{scene:story.start,step:0,log:[],choices:{}}},story.start);
}

export const currentScene=(state:State)=>state.story.scenes[state.play.scene];
export const currentStep=(state:State):Step|undefined=>currentScene(state).steps[state.play.step];
/** Index of the first step at or after `from` that applies, skipping reply lines of options not picked. */
function applicable(scene:Scene,from:number,choices:Record<string,string>){
 let i=from;
 for(;i<scene.steps.length;i++){const st=scene.steps[i];if(st.type!=='msg'||!st.when||choices[st.when.choice]===st.when.option)break;}
 return i;
}

/** The step waiting for the player: a choice, or undefined when the story can advance on its own or has ended. */
export function pendingChoice(state:State){const s=currentStep(state);return s?.type==='choice'?s:undefined;}
export const isEnded=(state:State)=>state.play.ended!==undefined;

export type Availability={ok:true}|{ok:false;reason:'needs-clear'|'needs-story'|'replay-locked'|'force-locked'};
export function optionAvailability(state:State,choiceId:string,option:ChoiceOption,inline=false):Availability{
 const p=state.progress;
 if(p.unlockAll)return {ok:true};
 if(option.forceLocked)return {ok:false,reason:'force-locked'};
 if(option.requiresStory&&!p.ownedStories.includes(option.requiresStory))return {ok:false,reason:'needs-story'};
 if(option.afterClear&&!p.cleared)return {ok:false,reason:'needs-clear'};
 // Before the first clear, replaying a scene only allows the choice already made there.
 const previous=p.history[choiceId];
 if(!inline&&!p.cleared&&previous&&previous!==option.id)return {ok:false,reason:'replay-locked'};
 return {ok:true};
}

/** Reveal the next step. Returns the same state when a choice is pending or the story has ended. */
export function advance(state:State):State{
 if(isEnded(state))return state;
 const scene=currentScene(state),step=scene.steps[state.play.step];
 if(!step){
  if(!scene.next)return state;
  return enterScene(state,scene.next);
 }
 if(step.type==='choice')return state;
 const at={scene:scene.id,step:state.play.step};
 let progress=state.progress,entry:LogEntry,ended:string|undefined;
 if(step.type==='msg')entry={...at,from:step.from,text:fill(step.text,progress),kind:'msg',meta:step.meta};
 else if(step.type==='content')entry={...at,from:'system',text:step.text,kind:'content'};
 else if(step.type==='image')entry={...at,from:step.from,text:step.caption??'',src:step.src,kind:'image'};
 else if(step.type==='collect'){
  const item=state.story.collectibles.find(c=>c.id===step.id);
  progress={...progress,collected:add(progress.collected,step.id)};
  entry={...at,from:'system',text:`获得收藏：${item?.name??step.id}`,kind:'collect'};
 }else{
  const first=!progress.cleared;
  // Only happy/normal routes clear the story; bad ends never erase progress.
  const clears=step.kind!=='bad'&&step.kind!=='special';
  progress={...progress,endingsSeen:add(progress.endingsSeen,step.id),cleared:progress.cleared||clears};
  entry={...at,from:'system',text:`${step.title}${first&&clears?'（通关，分支图已开放）':''}`,kind:'ending'};
  ended=step.id;
 }
 return {...state,progress,play:{...state.play,step:applicable(scene,state.play.step+1,state.play.choices),log:[...state.play.log,entry],ended}};
}

export function choose(state:State,optionId:string):State{
 const choice=pendingChoice(state);
 if(!choice)throw Error('No choice pending');
 const option=choice.options.find(o=>o.id===optionId);
 if(!option)throw Error(`Unknown option ${optionId}`);
 const availability=optionAvailability(state,choice.id,option,choice.inline);
 if(!availability.ok)throw Error(`Option ${optionId} locked: ${availability.reason}`);
 const scene=currentScene(state),choices={...state.play.choices,[choice.id]:option.id};
 const next:State={...state,
  progress:{...state.progress,history:{...state.progress.history,[choice.id]:option.id}},
  play:{...state.play,step:applicable(scene,state.play.step+1,choices),choices,
   log:[...state.play.log,{scene:scene.id,step:state.play.step,from:'player',text:fill(option.label,state.progress),kind:'choice'}]}};
 return option.next?enterScene(next,option.next):next;
}

/** A route ending that leads on (to the special ending) once the listed endings are all seen. */
export function canContinueAfterEnding(state:State){
 const scene=currentScene(state);
 return isEnded(state)&&!!scene.afterEnding&&(state.progress.unlockAll||(scene.unlockEndings??[]).every(e=>state.progress.endingsSeen.includes(e)));
}
export function continueAfterEnding(state:State):State{
 if(!canContinueAfterEnding(state))throw Error('Nothing unlocked after this ending');
 return enterScene({...state,play:{...state.play,ended:undefined}},currentScene(state).afterEnding!);
}

/** First available option, used by the call screen's auto-select toggle. */
export function topOption(state:State){
 const choice=pendingChoice(state);
 return choice?.options.find(o=>optionAvailability(state,choice.id,o,choice.inline).ok);
}

/** Skip: advance until a choice or ending, replacing skipped scenes with their synopsis. */
export function skip(state:State):State{
 let s=state;const skipped:string[]=[];
 for(let guard=0;guard<10_000&&!pendingChoice(s)&&!isEnded(s);guard++){
  const before=s.play.scene,step=currentStep(s);
  // Stop before an ending so the ending is still shown, not summarised.
  if(step?.type==='ending')break;
  s=advance(s);
  if(s.play.scene!==before&&!skipped.includes(before))skipped.push(before);
 }
 if(!skipped.length&&s===state)return s;
 const synopsis=[...skipped,s.play.scene].map(id=>s.story.scenes[id].synopsis).filter(Boolean).join(' ');
 // Keep the earlier log, replace what was skipped with one synopsis entry, keep collectibles and the new scene's header.
 const added=s.play.log.slice(state.play.log.length);
 const landing=s.play.scene!==state.play.scene?added.filter(e=>e.scene===s.play.scene&&e.kind==='scene').slice(-1):[];
 const summary:LogEntry[]=synopsis?[{scene:s.play.scene,step:-1,from:'system',text:`（跳过）${synopsis}`,kind:'synopsis'}]:[];
 return {...s,play:{...s.play,log:[...state.play.log,...summary,...added.filter(e=>e.kind==='collect'),...landing]}};
}

/** Branch map: after clearing, restart from any visited scene with the choices made before it. */
// Research mode opens the whole branch map; otherwise a clear opens the scenes already seen.
export function canRestartFrom(state:State,sceneId:string){
 if(!state.story.scenes[sceneId])return false;
 return !!state.progress.unlockAll||(state.progress.cleared&&state.progress.visitedScenes.includes(sceneId));
}

export type TreeNode={id:string;label?:string;lock?:string;repeat?:boolean;children:TreeNode[]};
/** Walkthrough tree from the start: each choice option (with its label and lock) or plain continuation is a child.
 * A scene reached again from another branch appears once in full and afterwards as a `repeat` leaf pointing back to it. */
export function branchTree(story:Story):TreeNode{
 const shown=new Set<string>();
 const build=(id:string,label?:string,lock?:string):TreeNode=>{
  if(shown.has(id))return {id,label,lock,repeat:true,children:[]};
  shown.add(id);const scene=story.scenes[id],children:TreeNode[]=[];
  for(const step of scene.steps)if(step.type==='choice'&&!step.inline)for(const o of step.options)if(o.next&&story.scenes[o.next]){
   const why=o.forceLocked?'尚未开放':o.requiresStory?'需要对应皮肤':o.afterClear?'通关后':undefined;
   children.push(build(o.next,o.label,why));
  }
  for(const [to,why] of [[scene.next,undefined],[scene.afterEnding,'特别结局']] as const)if(to&&story.scenes[to])children.push(build(to,undefined,why));
  return {id,label,lock,children};
 };
 return build(story.start);
}
/** Where a scene sits in the walkthrough tree: the scenes from the start to it, each with the choice label that led
 * there (none for plain continuations). Follows the tree's first, full occurrence of each scene. */
export function branchPath(story:Story,sceneId:string):{id:string;label?:string;lock?:string}[]{
 const walk=(n:TreeNode,trail:{id:string;label?:string;lock?:string}[]):typeof trail|undefined=>{
  if(n.repeat)return;const here=[...trail,{id:n.id,label:n.label,lock:n.lock}];
  if(n.id===sceneId)return here;
  for(const c of n.children){const r=walk(c,here);if(r)return r;}
  return;
 };
 return walk(branchTree(story),[])??[{id:sceneId}];
}
/** The route a scene belongs to, from its id: P prologue, S 大切な記憶, D 夢見た未来, E special ending. */
export function routeOf(sceneId:string){
 return ({P:{key:'P',name:'序章'},S:{key:'S',name:'JK 线「大切な記憶」'},D:{key:'D',name:'新婚线「夢見た未来」'},E:{key:'E',name:'特别结局'}} as const)[sceneId[0] as 'P'|'S'|'D'|'E']??{key:'?',name:'支线'};
}
export function sceneEnding(scene:Scene){for(const st of scene.steps)if(st.type==='ending')return st;return undefined;}
export function restartFrom(state:State,sceneId:string):State{
 if(!canRestartFrom(state,sceneId))throw Error(`Scene ${sceneId} not unlocked in the branch map`);
 return enterScene({...state,play:{scene:sceneId,step:0,log:[],choices:{}}},sceneId);
}
export function restart(state:State):State{return start(state.story,state.progress);}

/** Completion as the share of endings, collectibles and scenes seen. */
export function completion(state:State){
 const {story,progress}=state;
 const total=story.endings.length+story.collectibles.length+Object.keys(story.scenes).length;
 const done=progress.endingsSeen.length+progress.collected.length+progress.visitedScenes.length;
 return total?Math.round(done/total*100):0;
}

/** Branch map nodes in story order (breadth-first from start). */
export function branchMap(story:Story){
 const order:string[]=[],queue=[story.start],edges:{from:string;to:string;label?:string}[]=[];
 while(queue.length){
  const id=queue.shift()!;if(order.includes(id))continue;order.push(id);
  const scene=story.scenes[id];
  for(const step of scene.steps)if(step.type==='choice')for(const o of step.options)if(o.next){edges.push({from:id,to:o.next,label:o.label});queue.push(o.next);}
  for(const to of [scene.next,scene.afterEnding])if(to){edges.push({from:id,to});queue.push(to);}
 }
 return {order,edges};
}

export function setPlayerName(progress:Progress,name:string):Progress{
 const trimmed=name.trim();
 // Guide: 2–8 full-width or 4–24 half-width characters.
 const chars=[...trimmed],wide=chars.some(c=>!/[\u0000-\u00ff\uff61-\uff9f]/.test(c));
 const ok=wide?chars.length>=2&&chars.length<=8:chars.length>=4&&chars.length<=24;
 if(!ok)throw Error('名称需为 2–8 个全角或 4–24 个半角字符');
 return {...progress,playerName:trimmed};
}
