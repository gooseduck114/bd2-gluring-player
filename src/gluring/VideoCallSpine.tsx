import {useEffect,useRef,useState} from 'react';
import {ensureSpineCore} from '../spine-core';
import type {LineMeta} from './engine';
import {MEDIA} from './paths';
// Lip sync is optional data (tools/export_lipsync.py); the page loads it with the story.
let LIP:Record<string,[number,number][]>={};
export function setLipsync(data:unknown){LIP=(data??{}) as Record<string,[number,number][]>;}
// LipSyncSegment.Phoneme → the skeletons' mouth_* poses. The enum is obfuscated in the client; this order was read from
// the decoded JP voice (tools/lipsync_vowel_bands.py): 1 open a, 2 e, 3 i (F2 > 2.5 kHz), 4 o,
// 5 u, 0 and 8 near silent. 6 and 7 are rare and unconfirmed (6 sounds rounded, 7 sits between e and i).
export const MOUTH=['mouth_rest','mouth_a','mouth_e','mouth_i','mouth_o','mouth_u','mouth_u','mouth_e','mouth_rest'];
const LIP_TRACK=8;
const MIX=0.2; // GluLinkCallingUI_Video._motionMixDuration (value not read; 0.2 s is a guess)
export function phonemeAt(segments:[number,number][],t:number){let p=0;for(const [ph,start] of segments){if(start>t)break;p=ph;}return p;}
// Video-call Spine (4.2) from the unpacked videocall_* skeletons: each line plays its motion once, then its loop.
// Motions flagged IsResourceVariantEnabled get the standalone build's _v3 (GetGluLinkVersionPostFix), if the skeleton has it.
const VERSION='_v3';
const base=(name:string)=>`${MEDIA}spine/${name}/${name}`;

export function motionNames(meta:LineMeta,has:(name:string)=>boolean){
 const first=(...names:(string|undefined)[])=>names.find(n=>n&&has(n));
 const loop=meta.loop??(meta.motion?`${meta.motion}_loop`:undefined);
 return meta.variant
  ?{once:first(meta.motion&&meta.motion+VERSION,meta.motion),loop:first(loop&&loop+VERSION,loop)}
  :{once:first(meta.motion),loop:first(loop)};
}

export function VideoCallSpine({meta,audio}:{meta?:LineMeta;audio?:HTMLAudioElement|null}){
 const host=useRef<HTMLDivElement>(null),player=useRef<any>(null),[model,setModel]=useState<string>();
 const [error,setError]=useState('');
 // Keep the model while lines without one (the player's replies, narration) play: recreating the WebGL player
 // for every such line reloads its textures and stalls the page, which made taps on the choices feel unresponsive.
 const sticky=useRef<string|undefined>(undefined);if(meta?.spine)sticky.current=meta.spine;
 const spine=sticky.current;
 useEffect(()=>{
  if(!spine||spine===model||!host.current)return;
  let disposed=false;setError('');
  host.current.replaceChildren();
  ensureSpineCore('4.2').then(()=>{
   if(disposed||!host.current)return;
   player.current=new window.spine.SpinePlayer(host.current,{binaryUrl:`${base(spine)}.skel`,atlasUrl:`${base(spine)}.atlas`,
    // config.animation must be set: without it SpinePlayer pauses after loading and never advances the motions.
    animation:'idle',showControls:false,alpha:true,viewport:{padLeft:0,padRight:0,padTop:0,padBottom:0,transitionTime:0},backgroundColor:'#00000000',premultipliedAlpha:false,preserveDrawingBuffer:false,
    success:()=>{if(!disposed){setModel(spine);}},error:(_p:unknown,message:string)=>setError(message)});
  }).catch(e=>setError(String(e)));
  return ()=>{disposed=true;try{player.current?.dispose?.();}catch{/* ignore */}player.current=null;setModel(undefined);};
 },[spine]);
 useEffect(()=>{
  const p=player.current;if(!p?.animationState||!meta||model!==meta.spine)return;
  const has=(n:string)=>!!p.skeleton?.data?.findAnimation(n);
  const {once,loop}=motionNames(meta,has);
  // Every video-call skeleton has an `idle` (2–33 s, breathing and handheld sway) and its *_loop animations are
  // zero-length held poses, so idle runs underneath on track 0 and the line's motion and pose layer on track 1.
  const idle=has('idle'+VERSION)&&meta.variant?'idle'+VERSION:'idle';
  if(has(idle)&&p.animationState.getCurrent(0)?.animation?.name!==idle)p.animationState.setAnimation(0,idle,true);
  const track=has(idle)?1:0;
  if(once){const e=p.animationState.setAnimation(track,once,false);e.mixDuration=MIX;if(loop)p.animationState.addAnimation(track,loop,true,0).mixDuration=MIX;}
  else if(loop){p.animationState.setAnimation(track,loop,true).mixDuration=MIX;}
  // Exposed for the page audit and for debugging: which model and motion this line asked for.
  if(host.current)Object.assign(host.current.dataset,{model:spine??'',motion:once??loop??'',idle:has(idle)?idle:''});
 },[meta,model]);
 // Lip sync: follow the playing voice's clock and switch the mouth pose on its own track, over the motion.
 const sample=meta?.voice?.split('/').pop();
 useEffect(()=>{
  const p=player.current,segments=sample?LIP[sample]:undefined;
  if(!p?.animationState||model!==meta?.spine||!segments||!audio)return;
  const has=(n:string)=>!!p.skeleton?.data?.findAnimation(n);
  let last=-1,frame=0;
  const tick=()=>{
   const ph=audio.ended?0:phonemeAt(segments,audio.currentTime),name=MOUTH[ph]??'mouth_rest';
   if(ph!==last&&has(name)){const e=p.animationState.setAnimation(LIP_TRACK,name,false);e.mixDuration=0.06;last=ph;}
   if(!audio.ended)frame=requestAnimationFrame(tick);
   else p.animationState.setEmptyAnimation(LIP_TRACK,0.1);
  };
  frame=requestAnimationFrame(tick);
  return ()=>{cancelAnimationFrame(frame);try{p.animationState.setEmptyAnimation(LIP_TRACK,0.1);}catch{/* disposed */}};
 },[sample,audio,model,meta?.spine]);
 return <div className="gl-spine" ref={host}>{error&&<div className="gl-note">{error}</div>}</div>;
}
