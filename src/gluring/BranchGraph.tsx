import {useEffect,useMemo,useRef,useState} from 'react';
import {branchTree,canRestartFrom,sceneEnding,type State,type Story} from './engine';
import {layoutTree,type Seg} from './treeLayout';
// Node-and-line walkthrough graph: each box is a run of scenes with no choice inside it, lines fork where the
// player chooses (labelled with the reply), and colours mark the ending at the end of a run.
const W=176,H=72,GX=200,GY=150,PAD=28,R=14;
const endColor:Record<string,string>={happy:'#ff5fa2',normal:'#4a8fe7',bad:'#8a8f98',special:'#e0a800',route:'#3ba55c'};
const endText:Record<string,string>={happy:'Happy',normal:'Normal',bad:'Bad',special:'特别',route:'路线结局'};
// Elbow connector with rounded corners: down from the parent, across at mid-height, down into the child.
function elbow(x1:number,y1:number,x2:number,y2:number){
 const my=y1+26;if(Math.abs(x1-x2)<1)return `M${x1},${y1} V${y2}`;
 const r=Math.min(R,Math.abs(x2-x1)/2),dir=x2>x1?1:-1;
 return `M${x1},${y1} V${my-r} Q${x1},${my} ${x1+dir*r},${my} H${x2-dir*r} Q${x2},${my} ${x2},${my+r} V${y2}`;
}
const short=(t:string,n:number)=>[...t].length>n?[...t].slice(0,n-1).join('')+'…':t;

export function BranchGraph({story,state,jump}:{story:Story;state:State;jump:(id:string)=>void}){
 const {segs,columns,depth}=useMemo(()=>layoutTree(branchTree(story)),[story]);
 const byKey=useMemo(()=>new Map(segs.map(s=>[s.key,s])),[segs]);
 const [sel,setSel]=useState<string>();
 const [zoom,setZoom]=useState(1);
 const box=useRef<HTMLDivElement>(null);
 const open=(id:string)=>state.progress.visitedScenes.includes(id)||!!state.progress.unlockAll;
 const pos=(s:Seg)=>({x:PAD+s.x*GX,y:PAD+s.depth*GY});
 const width=PAD*2+(columns-1)*GX+W,height=PAD*2+(depth-1)*GY+H;
 const selected=sel?byKey.get(sel):undefined;
 const root=segs[0];
 // Open centred on the prologue, which sits over the middle of the two routes.
 useEffect(()=>{const el=box.current;if(el&&root)el.scrollLeft=(PAD+root.x*GX+W/2)*zoomRef.current-el.clientWidth/2;},[root]);
 // Mouse wheel zooms around the pointer (the listener is non-passive so the page itself does not scroll).
 const zoomRef=useRef(zoom);zoomRef.current=zoom;
 useEffect(()=>{
  const el=box.current;if(!el)return;
  const onWheel=(e:WheelEvent)=>{
   e.preventDefault();
   const old=zoomRef.current,next=Math.min(1.5,Math.max(0.3,old*Math.exp(-e.deltaY*0.0015)));if(next===old)return;
   const r=el.getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top;
   const gx=(el.scrollLeft+px)/old,gy=(el.scrollTop+py)/old;
   zoomRef.current=next;setZoom(next);
   requestAnimationFrame(()=>{el.scrollLeft=gx*next-px;el.scrollTop=gy*next-py;});
  };
  el.addEventListener('wheel',onWheel,{passive:false});
  return ()=>el.removeEventListener('wheel',onWheel);
 },[]);
 // Drag with the mouse to pan.
 const drag=useRef<{x:number;y:number;l:number;t:number;moved:boolean}|null>(null);
 const fit=()=>{const el=box.current;if(el)setZoom(Math.min(1,(el.clientWidth-8)/width));};
 return <div className="gl-graph">
  <div className="gl-graph-tools"><button type="button" onClick={()=>setZoom(z=>Math.max(0.3,+(z-0.1).toFixed(2)))}>－</button><span>{Math.round(zoom*100)}%</span><button type="button" onClick={()=>setZoom(z=>Math.min(1.5,+(z+0.1).toFixed(2)))}>＋</button><button type="button" onClick={fit}>看全图</button><button type="button" onClick={()=>setZoom(1)}>100%</button></div>
  <div className="gl-graph-scroll" ref={box}
   onPointerDown={e=>{if(e.button!==0)return;const el=box.current!;drag.current={x:e.clientX,y:e.clientY,l:el.scrollLeft,t:el.scrollTop,moved:false};}}
   onPointerMove={e=>{const d=drag.current,el=box.current;if(!d||!el)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;if(Math.abs(dx)+Math.abs(dy)>4)d.moved=true;if(d.moved){el.scrollLeft=d.l-dx;el.scrollTop=d.t-dy;}}}
   onPointerUp={()=>{setTimeout(()=>{drag.current=null;},0);}} onPointerLeave={()=>{drag.current=null;}}
   onClickCapture={e=>{if(drag.current?.moved){e.stopPropagation();e.preventDefault();}}}>
   <svg width={width*zoom} height={height*zoom} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="攻略树">
    <defs>
     <linearGradient id="glCard" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff"/><stop offset="1" stopColor="#f1fbf5"/></linearGradient>
     <filter id="glShadow" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="#1f8a55" floodOpacity=".14"/></filter>
     <pattern id="glDots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.2" fill="#c6ead5"/></pattern>
    </defs>
    <rect width={width} height={height} fill="url(#glDots)"/>
    {segs.flatMap(s=>s.children.map(c=>{const a=pos(s),b=pos(c),x2=b.x+W/2;
     return <path key={s.key+c.key} d={elbow(a.x+W/2,a.y+H,x2,b.y)} fill="none" stroke={c.lock?'#9cc9b0':'#3fbf7f'} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={c.lock?'6 5':undefined}/>;}))}
    {segs.flatMap(s=>s.children.filter(c=>c.label).map(c=>{const a=pos(s),b=pos(c),x2=b.x+W/2,ly=(a.y+H+26+b.y)/2+2,text=short(c.label!,12)+(c.lock?` · ${c.lock}`:''),w=Math.min(W+10,[...text].length*11+22);
     return <g key={'l'+s.key+c.key} transform={`translate(${x2},${ly})`}>
      <rect x={-w/2} y={-12} width={w} height={24} rx={12} fill={c.lock?'#f2faf5':'#fff'} stroke={c.lock?'#b6dcc6':'#7fd3a8'} filter="url(#glShadow)"/>
      <text textAnchor="middle" y={4} fontSize={11.5} fill={c.lock?'#2f5d45':'#1f6e45'} fontWeight={600}>{text}</text></g>;}))}
    {segs.map(s=>{const {x,y}=pos(s),first=s.scenes[0],lastId=s.scenes[s.scenes.length-1],last=story.scenes[lastId],end=sceneEnding(last);
     const walked=s.scenes.filter(id=>state.progress.visitedScenes.includes(id)).length,seen=walked>0,all=walked===s.scenes.length,accent=end?endColor[end.kind]:'#7fd3a8';
     if(s.joins)return <g key={s.key} transform={`translate(${x+20},${y+12})`} className="gl-node join" onClick={()=>setSel(s.joins)} style={{cursor:'pointer'}}>
      <rect width={W-40} height={H-24} rx={24} fill="#fff" stroke="#b9dcc8" strokeDasharray="4 4"/>
      <text x={(W-40)/2} y={(H-24)/2+4} textAnchor="middle" fontSize={11.5} fill="#2f6b4c">↪ 汇入 {first}</text></g>;
     return <g key={s.key} transform={`translate(${x},${y})`} className={`gl-node${seen?' seen':''}${sel===s.key?' sel':''}`} onClick={()=>setSel(s.key)} style={{cursor:'pointer'}}>
      <rect width={W} height={H} rx={R} fill="url(#glCard)" stroke={sel===s.key?'#1f8a55':'#bfe6cf'} strokeWidth={sel===s.key?2.5:1.2} filter="url(#glShadow)"/>
      <rect x={0} y={10} width={4} height={H-20} rx={2} fill={accent}/>
      <text x={14} y={20} fontSize={10.5} fill="#2f6b4c" fontWeight={600} letterSpacing=".02em">{first}{s.scenes.length>1?`  →  ${lastId}`:''}</text>
      <text x={14} y={42} fontSize={13.5} fill="#2b2230" fontWeight={700}>{open(first)?short(story.scenes[first].title,11):'？？？'}</text>
      <text x={14} y={61} fontSize={10.5} fill={seen?'#1f6e45':'#4a5a52'} fontWeight={seen?600:400}>{seen&&!all?`已走 ${walked}/${s.scenes.length} 个场景`:`${s.scenes.length} 个场景`}</text>
      {all&&<g transform={`translate(${W-16},16)`} aria-label="已走过"><circle r={9} fill="#1f8a55"/><path d="M-4 0.5 L-1.2 3.3 L4.2 -2.6" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"/></g>}
      {end&&<g transform={`translate(${W-10},${H-10})`}><rect x={-60} y={-15} width={60} height={20} rx={10} fill={accent}/><text x={-30} y={-1} textAnchor="middle" fontSize={10.5} fill="#fff" fontWeight={700}>{endText[end.kind]}</text></g>}
     </g>;})}
   </svg>
  </div>
  <div className="gl-graph-legend">{Object.entries(endText).map(([k,t])=><span key={k}><i style={{background:endColor[k]}}/>{t}</span>)}<span><i className="dash"/>有条件的分支</span><span>滚轮缩放，拖动平移，点方框查看场景</span></div>
  {selected&&!selected.joins&&<div className="gl-graph-detail">
   <b>{selected.label?`「${selected.label}」之后`:'开头'}{selected.lock?`（${selected.lock}）`:''}</b>
   <ol>{selected.scenes.map(id=>{const sc=story.scenes[id],end=sceneEnding(sc);return <li key={id} className={state.progress.visitedScenes.includes(id)?'seen':''}>
    <span className="gl-check" aria-label={state.progress.visitedScenes.includes(id)?'已走过':'未走过'}>{state.progress.visitedScenes.includes(id)?'✓':''}</span>{id} {open(id)?sc.title:'？？？'}{end&&<em style={{color:endColor[end.kind]}}> {endText[end.kind]}{open(id)?`：${end.title}`:''}</em>}
    {canRestartFrom(state,id)&&<button type="button" onClick={()=>jump(id)}>从这里开始</button>}</li>;})}</ol>
  </div>}
 </div>;
}
