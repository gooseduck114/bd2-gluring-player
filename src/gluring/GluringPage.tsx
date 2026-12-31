import {useEffect,useMemo,useState} from 'react';
import './gluring.css';
import {GluringApp} from './GluringApp';
import {glulinkStory,LANGS,ownedSkin,setGlulinkData,textCoverage,type Lang} from './glulink';
import {setLipsync} from './VideoCallSpine';
import {LIPSYNC_URL,MEDIA,SAMPLE_URL,STORY_URL,selectSampleMedia} from './paths';

const langNames:Record<Lang,string>={'zh-Hans':'简体中文','zh-Hant':'繁體中文',ko:'한국어',ja:'日本語',en:'English'};
const KEY='bd2-gluring-lang';
type Source='client'|'sample';

async function json(url:string){const r=await fetch(url);if(!r.ok)throw Error(`${url}: ${r.status}`);return r.json();}
/** Your exported story (public/story/) when it is there, otherwise the bundled sample. */
async function loadStory():Promise<Source>{
 try{setGlulinkData(await json(STORY_URL));}
 catch{setGlulinkData(await json(SAMPLE_URL));selectSampleMedia();return 'sample';}
 try{setLipsync(await json(LIPSYNC_URL));}catch{setLipsync({});}
 return 'client';
}

export default function GluringPage(){
 const [source,setSource]=useState<Source>(),[error,setError]=useState('');
 useEffect(()=>{loadStory().then(s=>{
  document.documentElement.style.setProperty('--gl-pattern',`url(${MEDIA}ui/glulink_window_pattern.png)`);setSource(s);
 },e=>setError(String(e)));},[]);
 const [lang,setLang]=useState<Lang>(()=>{try{const v=localStorage.getItem(KEY);return (LANGS as readonly string[]).includes(v??'')?v as Lang:'zh-Hans';}catch{return 'zh-Hans';}});
 const story=useMemo(()=>source?glulinkStory(lang):undefined,[lang,source]);
 if(error)return <p className="hint">加载失败：{error}</p>;
 if(!story)return <p className="hint">正在加载…</p>;
 const coverage=textCoverage();
 const footer=source==='sample'
  ?'正在播放内置示例剧情（原创占位内容）。按 README 从你自己的游戏客户端导出数据后，放进 public/story/ 和 public/gluring-media/ 即可播放完整剧情。'
  :`剧情、分支、文本、语音与动画来自你本机导出的客户端数据（文本 ${coverage.resolved}/${coverage.referenced} 条）。点击手机画面可立即显示下一条。`;
 const settings=<label>语言 <select value={lang} onChange={e=>{const v=e.target.value as Lang;setLang(v);try{localStorage.setItem(KEY,v);}catch{/* ignore */}}}>{LANGS.map(l=><option key={l} value={l}>{langNames[l]}</option>)}</select></label>;
 // Guide mode opens both routes; the 大切な記憶 skin (3393) is marked as owned for the route's own lock text.
 return <div className="gl-page"><GluringApp story={story} ownedStories={[ownedSkin(3393)]} footer={footer} settings={settings}/></div>;
}
