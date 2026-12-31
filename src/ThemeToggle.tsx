import {useState} from 'react';
// Auto follows the OS; light/dark pin <html data-theme>. index.html applies the stored choice before first paint.
export type Theme='auto'|'light'|'dark';
const KEY='bd2-theme';
export function storedTheme():Theme{try{const v=localStorage.getItem(KEY);return v==='light'||v==='dark'?v:'auto';}catch{return 'auto';}}
export function applyTheme(theme:Theme){
 const root=document.documentElement;if(theme==='auto')delete root.dataset.theme;else root.dataset.theme=theme;
 try{if(theme==='auto')localStorage.removeItem(KEY);else localStorage.setItem(KEY,theme);}catch{/* storage may be blocked */}
}
const options:{id:Theme;label:string;title:string}[]=[{id:'auto',label:'自动',title:'跟随系统浅色/深色设置'},{id:'light',label:'浅色',title:'浅色主题'},{id:'dark',label:'深色',title:'深色主题'}];
export function ThemeToggle(){
 const [theme,setTheme]=useState<Theme>(storedTheme);
 return <div className="segmented theme-toggle" role="group" aria-label="主题">{options.map(o=><button key={o.id} type="button" title={o.title} aria-pressed={theme===o.id} onClick={()=>{applyTheme(o.id);setTheme(o.id);}}>{o.label}</button>)}</div>;
}
