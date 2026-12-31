import type {Collectible,Wallpaper,LineMeta,EndingKind,Scene,SceneMode,Step,Story} from './engine';
import {MEDIA} from './paths';
// Turns the client's Glulink tables (tools/build_story.py) into the player's Story.
// Text resolves once the text tables are exported; until then a line shows its text id.

export type Text={id:number;[lang:string]:string|number}|null;
type RawStep={type:string;from?:string;text?:Text;id?:string|number;kind?:string;title?:Text;options?:RawOption[];name?:Text;face?:string;bg?:string;voice?:string;illust?:string;replies?:Text[];speaker?:string;motion?:string;motionLoop?:string;spine?:string;variant?:boolean;charFace?:string[];costumes?:number[];actions?:number[];talk?:number|null;branch?:number};
type RawOption={id:string;label:Text;next:string;afterClear?:boolean;forceLocked?:boolean;requiresSkin?:number;lockText?:Text};
type RawScene={id:string;node:number;mode:string;contentId?:number;timeline?:string;title:Text;synopsis:Text;steps:RawStep[];next?:string;afterEnding?:string;unlockScenes?:string[];
 sns:{id:number;image:string;text:Text}[];profilePictures:{id:number;sprite:string}[];rewards?:{type:number;id:number;count:number}[]};
type Raw={id:string;costume:number;visibleSkins:number[];npc:{name:Text};defaults:{DefaultProfilePictureId?:number};start:string;scenes:RawScene[];collectibles:{id:number;sprite:string;name:Text}[];textCoverage:{referenced:number;resolved:number}};

export const LANGS=['zh-Hans','zh-Hant','ko','ja','en'] as const;
export type Lang=typeof LANGS[number];
const aliases:Record<Lang,string[]>={'zh-Hans':['zh-Hans','Chs','ChineseSimplified','zh_cn','CN','default'],'zh-Hant':['zh-Hant','Cht','ChineseTraditional','zh_tw','TW'],ko:['ko','Kr','Korean','KR'],ja:['ja','Jp','Japanese','JP'],en:['en','En','English','EN']};

export function textOf(text:Text|undefined,lang:Lang,fallback=''):string{
 if(!text)return fallback;
 for(const l of [lang,...LANGS])for(const key of aliases[l]){const v=text[key];if(typeof v==='string'&&v)return v;}
 return `#${text.id}`;
}

const modes:Record<string,SceneMode>={chat:'chat',videocall:'videocall',novel:'novel',call:'call',voicemail:'call'};
const contentLabel:Record<string,string>={novel:'视觉小说',videocall:'视频通话',call:'语音通话',voicemail:'语音留言'};

let current:Raw|undefined;
/** The story JSON from tools/build_story.py (or the bundled sample), fetched by the page before it renders. */
export function setGlulinkData(data:unknown){current=data as Raw;}
export function glulinkRaw():Raw{if(!current)throw Error('Gluring story data is not loaded');return current;}
/** Sprites unpacked from your own client's bundles, placed in public/gluring-media/ (never in Git). */
export const media=(name:string)=>`${MEDIA}${name}.png`;
/** Lobby wallpapers (common-specialillust_1 / common-lobbysettingthumb_1 bundles), converted to WebP, in gluring-media/wallpaper/. */
export const wallpaper=(name:string)=>`${MEDIA}wallpaper/${name}.webp`;
const ANIMATED_WALLPAPER=420;
export const ownedSkin=(id:number)=>`skin:${id}`;

/** Ending kinds from the branch layout: in each route the first option of the last choice reaches the special ending. */
function endingKind(scene:RawScene,step:RawStep):EndingKind{
 if(step.kind==='bad')return 'bad';
 if(scene.id.startsWith('E'))return 'special';
 return scene.afterEnding?'happy':'normal';
}

/** VN standing Spine: CostumeDesignTable.IllustName → illust_* prefab → its skeleton. One character per row in this story. */
export const STAND_SKELETON:Record<number,string>={3393:'char003393',3383:'char003383',3303:'char003303',1000001:'npc300701'};
function standOf(st:RawStep):LineMeta['stand']{
 const slot=st.costumes?.findIndex(c=>c>0)??-1;if(slot<0)return undefined;
 const skeleton=STAND_SKELETON[st.costumes![slot]];if(!skeleton)return undefined;
 const face=st.charFace?.[slot];
 return {skeleton,slot,face:face&&face!=='0'?face:undefined,action:st.actions?.[slot]||undefined,speaking:st.talk===slot};
}

const KNOWN_NEBRIS={'zh-Hans':'内布利斯','zh-Hant':'內布利斯',ja:'ネブリス',en:'Nebris',ko:'네브리스'} as unknown as Text;

export function glulinkStory(lang:Lang='zh-Hans',r:Raw=glulinkRaw()):Story{
 const collectibles:Collectible[]=[],wallpapers:Wallpaper[]=[],endings:Story['endings']=[];
 const scenes:Record<string,Scene>={};
 for(const s of r.scenes){
  const steps:Step[]=[];let reply:string|undefined;
  if(s.mode!=='chat'&&!s.steps.some(st=>st.type==='line'))steps.push({type:'content',kind:s.mode,ref:s.timeline??s.contentId,text:`【${contentLabel[s.mode]??s.mode}】${s.timeline??s.contentId??''}（台词待导出）`});
  for(const p of s.sns)steps.push({type:'image',from:'npc',src:media(p.image),caption:`【动态】${textOf(p.text,lang)}`});
  for(const st of s.steps){
   if(st.type==='line'){
    const meta={name:st.name?textOf(st.name,lang):st.speaker==='veila'?textOf(r.npc.name,lang,'贝拉'):undefined,face:st.face,bg:st.bg,voice:st.voice,illust:st.illust,spine:st.spine,motion:st.motion,loop:st.motionLoop,variant:st.variant,stand:standOf(st),style:st.kind==='narration'?'narration' as const:st.kind==='player'?'thought' as const:'line' as const};
    if(st.replies){reply=`${s.id}#${st.id}`;steps.push({type:'choice',id:reply,inline:true,options:st.replies.map((r,i)=>({id:String(i),label:textOf(r,lang)}))});}
    else steps.push({type:'msg',from:st.kind==='narration'?'system':st.kind==='player'?'player':'npc',text:textOf(st.text,lang),meta,
     ...(st.branch!==undefined&&reply?{when:{choice:reply,option:String(st.branch)}}:{})});
   }
   else if(st.type==='msg')steps.push({type:'msg',from:st.from==='player'?'player':'npc',text:textOf(st.text,lang)});
   else if(st.type==='choice')steps.push({type:'choice',id:String(st.id),options:st.options!.map(o=>({id:o.id,next:o.next,label:textOf(o.label,lang,o.id),afterClear:o.afterClear,forceLocked:o.forceLocked,
    requiresStory:o.requiresSkin?ownedSkin(o.requiresSkin):undefined,lockText:o.lockText?textOf(o.lockText,lang):undefined}))});
   else if(st.type==='ending'){const kind=endingKind(s,st),title=`${{happy:'Happy End',normal:'Normal End',bad:'Bad End',special:'Special End',route:'End'}[kind]} · ${s.id}`;
    endings.push({id:s.id,kind,title});steps.push({type:'ending',kind,id:s.id,title});}
  }
  for(const reward of s.rewards??[])if(reward.type===75){const c=r.collectibles.find(c=>c.id===reward.id);
   if(c){collectibles.push({id:String(c.id),name:textOf(c.name,lang,c.sprite),scene:s.id,icon:media(c.sprite)});steps.splice(steps.length-(steps.at(-1)?.type==='choice'||steps.at(-1)?.type==='ending'?1:0),0,{type:'collect',id:String(c.id)});}}
  // Reward type 25 is a lobby wallpaper; 420 (S17-1E) is the animated Spine one (Illust_dating1), shown by its thumbnail.
  for(const reward of s.rewards??[])if(reward.type===25)wallpapers.push({id:reward.id,scene:s.id,thumb:wallpaper(`thumb_specialIllust_${reward.id}`),
   ...(reward.id===ANIMATED_WALLPAPER?{animated:true}:{src:wallpaper(`SpecialIllust${reward.id}`)})});
  const title=textOf(s.title,lang,s.id);
  scenes[s.id]={id:s.id,title:title.startsWith('#')?s.id:title,mode:modes[s.mode]??'unknown',synopsis:s.synopsis?textOf(s.synopsis,lang):'',steps,next:s.next,afterEnding:s.afterEnding,
   unlockEndings:s.afterEnding?r.scenes.find(x=>x.id===s.afterEnding)?.unlockScenes:undefined};
 }
 // Collectibles not handed out by a node reward (type 75) are listed so the panel shows the full set of 8.
 for(const c of r.collectibles)if(!collectibles.some(x=>x.id===String(c.id)))collectibles.push({id:String(c.id),name:textOf(c.name,lang,c.sprite),scene:'?',icon:media(c.sprite)});
 return {id:r.id,title:'格鲁铃',character:{name:'内布利斯',avatar:media(`icon_glulink_profile_illust_${r.defaults.DefaultProfilePictureId??1}`)},contacts:[{name:textOf(KNOWN_NEBRIS,lang,'内布利斯'),avatar:media(`icon_glulink_profile_illust_${r.defaults.DefaultProfilePictureId??1}`),note:'主角'},{name:textOf(r.npc.name,lang,'贝拉'),avatar:media('icon_glulink_npc_illust_1'),note:'视频通话'}],profilePictures:Array.from({length:32},(_,i)=>media(`icon_glulink_profile_illust_${i+1}`)),start:r.start,scenes,collectibles,wallpapers,endings};
}

export const textCoverage=()=>glulinkRaw().textCoverage??{referenced:0,resolved:0};
