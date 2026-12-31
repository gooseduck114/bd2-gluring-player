import type {TreeNode} from './engine';
/** A run of scenes with no choice between them; the story only branches where a run ends. */
export type Seg={key:string;scenes:string[];label?:string;lock?:string;depth:number;x:number;children:Seg[];joins?:string};
/** Tidy top-down layout: leaves take consecutive columns, a parent sits over the middle of its children.
 * A scene reached again from another branch (`repeat`) becomes a small leaf with `joins` = the run that holds it. */
export function layoutTree(root:TreeNode){
 const segs:Seg[]=[];let col=0;
 const owner=new Map<string,string>();
 const build=(node:TreeNode,depth:number,label?:string,lock?:string):Seg=>{
  const scenes=[node.id];let n=node;
  while(!n.repeat&&n.children.length===1&&!n.children[0].label&&!n.children[0].repeat){n=n.children[0];scenes.push(n.id);}
  const seg:Seg={key:`${scenes[0]}@${segs.length}`,scenes,label:label??node.label,lock:lock??node.lock,depth,x:0,children:[]};
  segs.push(seg);
  if(node.repeat){seg.joins=node.id;}
  else for(const id of scenes)owner.set(id,seg.key);
  const kids=n.repeat?[]:n.children;
  seg.children=kids.map(c=>build(c,depth+1,c.label,c.lock));
  if(!seg.children.length)seg.x=col++;
  else seg.x=(seg.children[0].x+seg.children[seg.children.length-1].x)/2;
  return seg;
 };
 const top=build(root,0);
 for(const s of segs)if(s.joins)s.joins=owner.get(s.joins);
 return {top,segs,columns:col,depth:Math.max(...segs.map(s=>s.depth))+1};
}
