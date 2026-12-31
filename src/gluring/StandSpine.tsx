import {useEffect,useRef,useState} from 'react';
import {ensureSpineCore} from '../spine-core';
import {MEDIA} from './paths';
import type {LineMeta} from './engine';
// Visual-novel standing Spine (4.2, cutscenes/character skeletons): idle loops on track 0, the row's CharFace
// (_faceN, same names as the skeleton's animations) on track 1. The standalone build's _v3 idle is used when present,
// as for video calls; that VN rows follow the same variant rule is an assumption.
const base=(name:string)=>`${MEDIA}spine/stand/${name}/${name}`;
const SLOT_X=['8%','25%','50%','50%','75%','92%'];

export function StandSpine({stand,talking}:{stand?:LineMeta['stand'];talking?:boolean}){
 const host=useRef<HTMLDivElement>(null),player=useRef<any>(null),[model,setModel]=useState<string>();
 // Narration rows have no character: hide the stand but keep its player, instead of rebuilding it on the next line.
 const sticky=useRef<string|undefined>(undefined);if(stand?.skeleton)sticky.current=stand.skeleton;
 const skeleton=sticky.current;
 useEffect(()=>{
  if(!skeleton||!host.current)return;
  let disposed=false;host.current.replaceChildren();
  ensureSpineCore('4.2').then(()=>{
   if(disposed||!host.current)return;
   player.current=new window.spine.SpinePlayer(host.current,{binaryUrl:`${base(skeleton)}.skel`,atlasUrl:`${base(skeleton)}.atlas`,animation:'idle',
    showControls:false,alpha:true,viewport:{padLeft:0,padRight:0,padTop:'4%',padBottom:0,transitionTime:0},backgroundColor:'#00000000',premultipliedAlpha:false,
    success:(p:any)=>{if(disposed)return;
     // Swap to the _v3 idle after the player has started config.animation; doing it inside success leaves the player paused.
     setTimeout(()=>{if(disposed)return;const idle=['idle_v3','idle'].find(n=>p.skeleton.data.findAnimation(n));if(idle&&idle!=='idle')p.setAnimation(idle,true);setModel(skeleton);},0);}});
  }).catch(()=>{});
  return ()=>{disposed=true;try{player.current?.dispose?.();}catch{/* ignore */}player.current=null;setModel(undefined);};
 },[skeleton]);
 // While the line's voice plays, the speaking slot uses the skeleton's _faceN_talk (mouth flap) when it has one.
 const face=stand?.face??(talking&&stand?.speaking?'_face0':undefined),talk=!!(talking&&stand?.speaking);
 useEffect(()=>{
  const p=player.current;if(!p?.animationState||model!==skeleton)return;
  const has=(n?:string)=>!!n&&!!p.skeleton.data.findAnimation(n);
  const name=talk&&has(face+'_talk')?face+'_talk':face;
  if(has(name))p.animationState.setAnimation(1,name,true);
  else p.animationState.setEmptyAnimation(1,0.1);
 },[face,talk,model,skeleton]);
 if(!skeleton)return null;
 return <div className="gl-stand" hidden={!stand} style={{left:SLOT_X[stand?.slot??2]??'50%'}} ref={host} data-skeleton={skeleton} data-face={face??''}/>;
}
