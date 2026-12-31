// Spine Player 4.2 from npm (@esotericsoftware/spine-player), loaded on first use and exposed as window.spine,
// which is where the video-call and standing-Spine components look for SpinePlayer.
declare global{interface Window{spine:any}}
let loading:Promise<void>|undefined;
export function ensureSpineCore(_version:'4.2'='4.2'):Promise<void>{
 if(window.spine?.SpinePlayer)return Promise.resolve();
 loading??=Promise.all([import('@esotericsoftware/spine-player'),import('@esotericsoftware/spine-player/dist/spine-player.css')])
  .then(([core])=>{window.spine=core;})
  .catch(error=>{loading=undefined;throw error;});
 return loading;
}
