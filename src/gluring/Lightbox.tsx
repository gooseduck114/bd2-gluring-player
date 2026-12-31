import {useEffect} from 'react';
/** Full-size image viewer: ← → browse the set, Esc or a click on the backdrop closes it. */
export function Lightbox({images,index,setIndex,close,large}:{images:{src:string;caption?:string}[];index:number;setIndex:(i:number)=>void;close:()=>void;large?:boolean}){
 const n=images.length,cur=images[index];
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{
   if(e.key==='Escape')close();
   else if(e.key==='ArrowRight'&&n>1)setIndex((index+1)%n);
   else if(e.key==='ArrowLeft'&&n>1)setIndex((index-1+n)%n);
  };
  window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key);
 },[index,n,close,setIndex]);
 if(!cur)return null;
 return <div className={`gl-lightbox${large?' gl-lb-large':''}`} role="dialog" aria-modal="true" aria-label="查看大图" onClick={close}>
  <figure onClick={e=>e.stopPropagation()}>
   <img src={cur.src} alt={cur.caption??''}/>
   <figcaption>{cur.caption}{n>1&&<span>{index+1} / {n}</span>}</figcaption>
  </figure>
  {n>1&&<><button type="button" className="gl-lb-prev" aria-label="上一张" onClick={e=>{e.stopPropagation();setIndex((index-1+n)%n);}}>‹</button>
   <button type="button" className="gl-lb-next" aria-label="下一张" onClick={e=>{e.stopPropagation();setIndex((index+1)%n);}}>›</button></>}
  <button type="button" className="gl-lb-close" aria-label="关闭" onClick={close}>×</button>
 </div>;
}
