import {createContext,useCallback,useContext,useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {advance,branchMap,branchPath,routeOf,canContinueAfterEnding,canRestartFrom,choose,continueAfterEnding,sceneEnding,currentScene,currentStep,emptyProgress,isEnded,optionAvailability,pendingChoice,restart,restartFrom,setPlayerName,skip,start,topOption,type Availability,type Progress,type State,type Story} from './engine';
import {ThemeToggle} from '../ThemeToggle';
import {MEDIA} from './paths';
import type {LogEntry,Play} from './engine';
import {StandSpine} from './StandSpine';
import {BranchGraph} from './BranchGraph';
import {Lightbox} from './Lightbox';
import {VideoCallSpine} from './VideoCallSpine';

const SAVE='bd2-gluring-progress-';
const delays={npc:1100,player:450,system:500};
const lockText:Record<Exclude<Availability,{ok:true}>['reason'],string>={'needs-clear':'通关后开放','needs-story':'需要对应皮肤','replay-locked':'通关前只能重选上次的选项','force-locked':'尚未开放'};
const endingName:Record<string,string>={happy:'Happy',normal:'Normal',bad:'Bad',special:'特别',route:'路线结局'};
const modeText:Record<string,string>={chat:'聊天',call:'通话中',videocall:'视频通话',novel:'视觉小说',unknown:'未识别内容'};

function load(story:Story):Progress{
 try{const raw=localStorage.getItem(SAVE+story.id);if(raw)return {...emptyProgress(),...JSON.parse(raw)};}catch{/* storage may be blocked */}
 return emptyProgress();
}
function save(story:Story,progress:Progress){try{localStorage.setItem(SAVE+story.id,JSON.stringify(progress));}catch{/* ignore */}}
// The play position (scene, line, log, choices) is saved too, so reopening the page resumes where it was left.
// A #<scene id> in the address (for example #S2) jumps to that scene instead, when the branch map would allow it.
const PLAY='bd2-gluring-play-';
function savePlay(story:Story,play:Play){try{localStorage.setItem(PLAY+story.id,JSON.stringify(play));}catch{/* ignore */}}
export function resume(story:Story,progress:Progress,hash=''):State{
 const fresh=start(story,progress),jump=decodeURIComponent(hash.replace(/^#/,''));
 if(jump&&story.scenes[jump]&&canRestartFrom(fresh,jump))return restartFrom(fresh,jump);
 try{
  const play=JSON.parse(localStorage.getItem(PLAY+story.id)??'null') as Play|null;
  const scene=play&&story.scenes[play.scene];
  if(play&&scene&&play.step>=0&&play.step<=scene.steps.length&&Array.isArray(play.log))return {...fresh,play};
 }catch{/* ignore a broken save */}
 return fresh;
}

type Panel='none'|'map'|'collection'|'settings';

export const voiceSrc=(name:string)=>`${MEDIA}voice/${name}.ogg`;

export function GluringApp({story,ownedStories=[],footer,settings}:{story:Story;ownedStories?:string[];footer?:string;settings?:ReactNode}){
 const [state,setState]=useState<State>(()=>{const p=load(story);return resume(story,{...p,unlockAll:true,ownedStories:[...new Set([...p.ownedStories,...ownedStories])]},typeof location==='undefined'?'':location.hash);});
 const [panel,setPanel]=useState<Panel>('none');
 const [autoSelect,setAutoSelect]=useState(false);
 const [paused,setPaused]=useState(false);
 const [showLog,setShowLog]=useState(false);
 const logRef=useRef<HTMLDivElement>(null);
 const [voiceOn,setVoiceOn]=useState(()=>localStorage.getItem('bd2-gluring-voice')!=='off');
 const [voiceBusy,setVoiceBusy]=useState(false);
 const [audioEl,setAudioEl]=useState<HTMLAudioElement|null>(null);
 const audioRef=useRef<HTMLAudioElement|null>(null);
 const scene=currentScene(state),step=currentStep(state),choice=pendingChoice(state),ended=isEnded(state);
 const waiting=!choice&&!ended&&!paused&&panel==='none'&&!voiceBusy;
 const typing=waiting&&step?.type==='msg'&&step.from==='npc';

 useEffect(()=>save(story,state.progress),[story,state.progress]);
 useEffect(()=>savePlay(story,state.play),[story,state.play]);
 // A #scene jump applies once; drop it so a later reload resumes the saved position.
 useEffect(()=>{if(location.hash)history.replaceState(null,'',location.pathname+location.search);},[]);
 // A new story object (language switch) applies from the next line on; progress and position stay.
 useEffect(()=>setState(s=>s.story===story?s:{...s,story}),[story]);
 useEffect(()=>{logRef.current?.scrollTo?.({top:logRef.current.scrollHeight,behavior:'smooth'});},[state.play.log.length,typing]);
 // Messages reveal on a timer, like a chat arriving; a tap on the screen reveals the next one at once.
 useEffect(()=>{
  if(!waiting)return;
  const from=step?.type==='msg'||step?.type==='image'?step.from:'system';
  const t=setTimeout(()=>setState(s=>advance(s)),step?delays[from]:delays.system);
  return ()=>clearTimeout(t);
 },[waiting,state.play.scene,state.play.step,step]);
 useEffect(()=>{
  if(!choice||!autoSelect||(scene.mode!=='call'&&scene.mode!=='videocall'))return;
  const t=setTimeout(()=>setState(s=>{const o=topOption(s);return o?choose(s,o.id):s;}),1500);
  return ()=>clearTimeout(t);
 },[choice,autoSelect,scene.mode]);


 // Japanese voice (Local_Video003303_JP_R18): each call line names its FMOD event; the next line waits for it to finish.
 const voiced=[...state.play.log].reverse().find(e=>e.scene===scene.id&&(e.kind==='msg'||e.kind==='content'||e.kind==='choice'));
 const voiceName=voiced?.meta?.voice?.split('/').pop();
 useEffect(()=>{
  audioRef.current?.pause();
  if(!voiceOn||!voiceName){setVoiceBusy(false);return;}
  const a=new Audio(voiceSrc(voiceName));audioRef.current=a;setAudioEl(a);setVoiceBusy(true);
  const done=()=>setVoiceBusy(false);
  a.addEventListener('ended',done);a.addEventListener('error',done);
  try{const p=a.play();if(p)p.catch(done);else done();}catch{done();}
  return ()=>{a.pause();a.removeEventListener('ended',done);a.removeEventListener('error',done);};
 },[voiceOn,voiceName,state.play.log.length]);
 useEffect(()=>localStorage.setItem('bd2-gluring-voice',voiceOn?'on':'off'),[voiceOn]);

 const map=useMemo(()=>branchMap(story),[story]);
 const [mapView,setMapView]=useState<'tree'|'list'>('tree');
 const [viewer,setViewer]=useState<{images:{src:string;caption?:string}[];index:number;large?:boolean}|null>(null);
 const closeViewer=useCallback(()=>setViewer(null),[]);
 const contactImages=(story.contacts??[]).filter(c=>c.avatar).map(c=>({src:c.avatar!,caption:c.name}));
 const pictureImages=(story.profilePictures??[]).map((src,i)=>({src,caption:`头像 ${i+1}`}));
 const wallpapers=story.wallpapers??[];
 const wallpaperImages=wallpapers.map(w=>({src:w.src??w.thumb,caption:`${w.scene} ${story.scenes[w.scene]?.title??''}${w.animated?'（动态壁纸，这里是缩略图）':''}`}));
 const visible=state.play.log;
 const lastLine=[...visible].reverse().find(e=>e.scene===scene.id&&(e.kind==='msg'||e.kind==='content'||e.kind==='choice'));
 const lastNpc=[...visible].reverse().find(e=>(e.from==='npc'||e.kind==='content')&&e.scene===scene.id);
 const [nameDraft,setNameDraft]=useState(state.progress.playerName),[nameError,setNameError]=useState('');

 return <PlayerName.Provider value={state.progress.playerName}><div className="gluring">
  {viewer&&<Lightbox images={viewer.images} index={viewer.index} large={viewer.large} setIndex={i=>setViewer(v=>v&&{...v,index:i})} close={closeViewer}/>}
  <header className="gl-toolbar">
   <strong>Gluring 原型 · {story.character.name}「{story.title}」</strong>
   <button type="button" onClick={()=>setState(s=>skip(s))} disabled={!!choice||ended}>跳过</button>
   <button type="button" aria-pressed={paused} onClick={()=>setPaused(p=>!p)}>{paused?'继续':'暂停'}</button>
   <button type="button" aria-pressed={voiceOn} onClick={()=>setVoiceOn(v=>!v)} title="日语语音">{voiceOn?'语音 开':'语音 关'}</button>
   <button type="button" aria-pressed={showLog} onClick={()=>setShowLog(v=>!v)}>记录</button>
   <button type="button" onClick={()=>setPanel(p=>p==='map'?'none':'map')}>分支图</button>
   <button type="button" onClick={()=>setPanel(p=>p==='collection'?'none':'collection')}>联系人 / 收藏</button>
   <button type="button" onClick={()=>setPanel(p=>p==='settings'?'none':'settings')}>设置</button>
   <ThemeToggle/>
  </header>
  <RouteBar story={story} sceneId={scene.id} openMap={()=>{setMapView('tree');setPanel('map');}}/>
  <main className="gl-stage">
   <div className={`gl-phone gl-mode-${scene.mode}`} onClick={()=>{if(!choice&&!ended&&!paused&&panel==='none'){audioRef.current?.pause();setVoiceBusy(false);setState(s=>advance(s));}}}>
    <div className="gl-status"><span>{scene.id} · {scene.title}</span><span>{modeText[scene.mode]}</span></div>
    {scene.mode==='novel'?<NovelView entry={lastLine} scene={visible.filter(e=>e.scene===scene.id)} typing={waiting} name={story.character.name} talking={voiceBusy}/>:
     scene.mode==='call'||scene.mode==='videocall'?
     <div className={`gl-call${scene.mode==='videocall'?' gl-video':''}`}>
      {scene.mode==='videocall'?<VideoCallSpine meta={lastNpc?.meta} audio={audioEl}/>:<Avatar story={story} big/>}
      <div className="gl-caller">{lastNpc?.meta?.name??story.character.name}</div>
      {/* Motion-only beats (no line in the client table) show no empty subtitle box. */}
      {(lastNpc?lastNpc.text.trim():typing)&&<div className="gl-subtitle">{lastNpc?.meta?.name&&<b>{lastNpc.meta.name}：</b>}{lastNpc?<RichText text={lastNpc.text}/>:(typing?'…':'')}</div>}
      <div className="gl-hangup" aria-hidden="true">✆</div>
      <label className="gl-auto" onClick={e=>e.stopPropagation()}><input type="checkbox" checked={autoSelect} onChange={e=>setAutoSelect(e.target.checked)}/> 自动选择</label>
     </div>:
     <div className="gl-chat-head"><Avatar story={story}/>{story.character.name}</div>}
    <div className={`gl-log${scene.mode!=="chat"?" gl-overlay":""}`} ref={logRef} hidden={scene.mode!=='chat'&&!showLog}>
     {visible.map((e,i)=>e.kind==='scene'?<div key={i} className="gl-divider">{e.text}</div>:
      <div key={i} className={`gl-row gl-${e.from} gl-k-${e.kind}`}>
       {e.from==='npc'&&<Avatar story={story}/>}
       <div className="gl-bubble">{e.src?<img src={e.src} alt=""/>:null}<RichText text={e.text}/></div>
      </div>)}
     {typing&&<div className="gl-row gl-npc"><Avatar story={story}/><div className="gl-bubble gl-typing"><i/><i/><i/></div></div>}
    </div>
    {choice&&<div className="gl-choices" onClick={e=>e.stopPropagation()}>
     {choice.options.map(o=>{const a=optionAvailability(state,choice.id,o,choice.inline);
      return <button key={o.id} type="button" disabled={!a.ok} title={a.ok?'':o.lockText??lockText[a.reason]} onClick={()=>setState(s=>choose(s,o.id))}>
       <RichText text={o.label}/>{!a.ok&&<small>🔒 {o.lockText??lockText[a.reason]}</small>}</button>;})}
    </div>}
    {ended&&<div className="gl-ending" onClick={e=>e.stopPropagation()}>
     <h2>{story.endings.find(e=>e.id===state.play.ended)?.title}</h2>
     <button type="button" onClick={()=>setState(s=>restart(s))}>从头再玩</button>
     {canContinueAfterEnding(state)&&<button type="button" onClick={()=>setState(s=>continueAfterEnding(s))}>继续（特别结局）</button>}
     {state.progress.cleared&&<button type="button" onClick={()=>setPanel('map')}>打开分支图</button>}
    </div>}
   </div>
   {panel!=='none'&&<aside className={`gl-panel${panel==='map'?' gl-panel-wide':''}`}>
    <button type="button" className="gl-close" onClick={()=>setPanel('none')}>关闭</button>
    {panel==='map'&&<><h3>分支图</h3>
     <div className="gl-seg"><button type="button" aria-pressed={mapView==='tree'} onClick={()=>setMapView('tree')}>攻略树</button><button type="button" aria-pressed={mapView==='list'} onClick={()=>setMapView('list')}>列表</button>
</div>
     {mapView==='tree'?<BranchGraph story={story} state={state} jump={id=>{setState(s=>restartFrom(s,id));setPanel('none');}}/>:
     <ol className="gl-scene-list">{map.order.map(id=>{const sc=story.scenes[id],end=sceneEnding(sc);
      const walked=state.progress.visitedScenes.includes(id);
      return <li key={id} className={walked?'seen walked':'seen'}><span className="gl-check" aria-label={walked?'已走过':'未走过'}>{walked?'✓':''}</span><b>{id}</b> {sc.title} <span className="gl-tree-mode">{modeText[sc.mode]??sc.mode}</span>
       {end&&<span className={`gl-tree-end ${end.kind}`}>{endingName[end.kind]??end.kind}：{end.title}</span>}
       <button type="button" onClick={()=>{setState(s=>restartFrom(s,id));setPanel('none');}}>从这里开始</button></li>;})}</ol>}</>}
    {panel==='collection'&&<><Fold title="联系人" count={story.contacts?.length} open><div className="gl-contacts">{(story.contacts??[]).map(c=><div key={c.name} className="gl-contact">{c.avatar&&<button type="button" className="gl-zoom" title="查看大图" onClick={()=>setViewer({images:contactImages,index:contactImages.findIndex(x=>x.src===c.avatar)})}><img src={c.avatar} alt={c.name} onError={e=>{e.currentTarget.hidden=true;}}/></button>}<b>{c.name}</b>{c.note&&<small>{c.note}</small>}</div>)}</div></Fold>
     {!!story.profilePictures?.length&&<Fold title="头像" count={story.profilePictures.length}><div className="gl-avatars">{story.profilePictures.map((src,i)=><button key={src} type="button" className="gl-zoom" title="查看大图" onClick={()=>setViewer({images:pictureImages,index:i})}><img src={src} alt={`头像 ${i+1}`} loading="lazy" onError={e=>{e.currentTarget.hidden=true;}}/></button>)}</div></Fold>}
     {!!wallpapers.length&&<Fold title="壁纸" count={wallpapers.length} open><div className="gl-wallpapers">{wallpapers.map((w,i)=><figure key={w.id}><button type="button" className="gl-zoom" title="查看大图" onClick={()=>setViewer({images:wallpaperImages,index:i,large:true})}><img src={w.thumb} alt={`壁纸 ${w.scene}`} loading="lazy" onError={e=>{e.currentTarget.hidden=true;}}/>{w.animated&&<span className="gl-wp-tag">动态</span>}</button>
      <figcaption><b>{w.scene}</b> {story.scenes[w.scene]?.title}<button type="button" onClick={()=>{setState(s=>restartFrom(s,w.scene));setPanel('none');}}>去 {w.scene}</button></figcaption></figure>)}</div></Fold>}
     <Fold title="收藏" count={story.collectibles.length} open><ul className="gl-collect-list">{story.collectibles.map(c=><li key={c.id} className="gl-collect seen">{c.icon&&<img src={c.icon} alt="" onError={e=>{e.currentTarget.hidden=true;}}/>}{c.name}<button type="button" onClick={()=>{setState(s=>restartFrom(s,c.scene));setPanel('none');}}>去 {c.scene}</button></li>)}</ul></Fold></>}
    {panel==='settings'&&<><h3>设置</h3>
     {settings}
     <label>玩家名称 <input value={nameDraft} onChange={e=>setNameDraft(e.target.value)}/></label>
     <button type="button" onClick={()=>{try{setState(s=>({...s,progress:setPlayerName(s.progress,nameDraft)}));setNameError('');}catch(e){setNameError((e as Error).message);}}}>保存</button>
     {nameError&&<p className="gl-error">{nameError}</p>}
     <button type="button" className="gl-danger" onClick={()=>{setState(start(story,{...emptyProgress(ownedStories),unlockAll:true}));setPanel('none');}}>清除进度</button></>}
   </aside>}
  </main>
  <footer className="gl-foot">{footer??'点击手机画面可立即显示下一条。'}</footer>
 </div></PlayerName.Provider>;
}

/** A collapsible section of the 联系人 / 收藏 panel; its body scrolls inside a fixed-height box. */
function Fold({title,count,open,children}:{title:string;count?:number;open?:boolean;children:ReactNode}){
 return <details className="gl-fold" open={open}><summary>{title}{count!==undefined&&`（${count}）`}</summary><div className="gl-fold-body">{children}</div></details>;
}

/** Visual-novel scene: background, speaker name and the current line, like the game's timeline dialogue box. */
/** Where the player is now: the route, and the choices from the start that lead to this scene (as in the 攻略树). */
function RouteBar({story,sceneId,openMap}:{story:Story;sceneId:string;openMap:()=>void}){
 const path=useMemo(()=>branchPath(story,sceneId),[story,sceneId]),route=routeOf(sceneId);
 const picks=path.filter(p=>p.label),end=sceneEnding(story.scenes[sceneId]);
 return <nav className={`gl-route gl-route-${route.key}`} aria-label="当前支线">
  <span className="gl-route-name">{route.name}</span>
  <ol>{picks.map((p,i)=><li key={p.id+i} title={`${p.id} ${story.scenes[p.id]?.title??''}`}><RichText text={p.label!}/></li>)}
   <li className="gl-route-here" aria-current="step"><b>{sceneId}</b> {story.scenes[sceneId]?.title}{end&&<em> · {endingName[end.kind]??end.kind}</em>}</li></ol>
  <button type="button" onClick={openMap}>在攻略树中查看</button>
 </nav>;
}
function NovelView({entry,scene,typing,name,talking}:{entry?:LogEntry;scene:LogEntry[];typing:boolean;name:string;talking?:boolean}){
 // A reply the player just picked has no stage data: keep the last line's background and character on screen.
 const meta=entry?.meta??[...scene].reverse().find(e=>e.meta?.bg)?.meta;
 const speaker=entry?.kind==='choice'||meta?.style==='thought'?'我':meta?.name??(entry?.from==='npc'?name:'');
 const img=(file?:string)=>file?`${MEDIA}vn/${file}`:undefined;
 return <div className={`gl-novel${meta?.stand&&!meta.illust?' gl-has-stand':''}`}>
  <div className="gl-novel-bg" title={meta?.bg}>{meta?.bg&&<MediaImage src={img(`${meta.bg}.webp`)} label={meta.bg}/>}</div>
  <StandSpine stand={meta?.illust?undefined:meta?.stand} talking={talking}/>
  {meta?.illust&&<div className="gl-novel-illust"><MediaImage src={img(`${meta.illust}.webp`)} label={meta.illust}/></div>}
  <div className={`gl-novel-box gl-style-${meta?.style??'line'}`}>
   {meta?.face&&entry?.kind!=='choice'&&<div className="gl-novel-face"><MediaImage src={img(`${meta.face}.png`)} label=""/></div>}
   {speaker&&meta?.style!=='narration'&&<div className="gl-novel-name">{speaker}</div>}
   <div className="gl-novel-text"><RichText text={entry?.text??''}/>{typing&&<span className="gl-caret">▼</span>}</div>
  </div>
 </div>;
}

/** An unpacked sprite; shows its resource name instead when the media pack is not restored. */
function MediaImage({src,label}:{src?:string;label:string}){
 const [broken,setBroken]=useState(false);
 useEffect(()=>setBroken(false),[src]);
 return src&&!broken?<img src={src} alt={label} onError={()=>setBroken(true)}/>:<span>{label}</span>;
}

function Avatar({story,big}:{story:Story;big?:boolean}){
 const [broken,setBroken]=useState(false);
 const src=story.character.avatar;
 return <div className={`gl-avatar${big?' big':''}`}>{src&&!broken?<img src={src} alt={story.character.name} onError={()=>setBroken(true)}/>:story.character.name.slice(0,1)}</div>;
}

/** Unity rich text in the client strings: <color=#hex>, <b>, <i>, <size=n> (size is dropped). */
/** The player name from 设置; RichText puts it in place of {MASTER_NAME}/{player}, so lines already shown follow a rename too. */
const PlayerName=createContext('');
export function RichText({text:raw}:{text:string}){
 const name=useContext(PlayerName),text=name?raw.replaceAll('{MASTER_NAME}',name).replaceAll('{player}',name):raw;
 const parts:ReactNode[]=[];const re=/<color=(#[0-9a-fA-F]{3,8})>([\s\S]*?)<\/color>|<b>([\s\S]*?)<\/b>|<i>([\s\S]*?)<\/i>|<size=[^>]*>([\s\S]*?)<\/size>/g;
 let last=0,m:RegExpExecArray|null,k=0;
 while((m=re.exec(text))){
  if(m.index>last)parts.push(text.slice(last,m.index));
  if(m[1])parts.push(<span key={k++} style={{color:m[1]}}><RichText text={m[2]}/></span>);
  else if(m[3]!==undefined)parts.push(<b key={k++}><RichText text={m[3]}/></b>);
  else if(m[4]!==undefined)parts.push(<i key={k++}><RichText text={m[4]}/></i>);
  else parts.push(<RichText key={k++} text={m[5]}/>);
  last=re.lastIndex;
 }
 if(last<text.length)parts.push(text.slice(last));
 return <>{parts}</>;
}
