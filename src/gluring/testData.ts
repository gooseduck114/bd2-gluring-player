// Tests that need the real story run only when you have exported it to public/story/ (it is never in Git).
import fs from 'node:fs';
import path from 'node:path';
import {setGlulinkData} from './glulink';
import {setLipsync} from './VideoCallSpine';
// Vitest runs from the repository root.
const dir=path.resolve('public/story');
const read=(name:string)=>{const f=path.join(dir,name);return fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8')):undefined;};
export const realStory=read('glulink-3303.json');
export const realLipsync=read('lipsync-3303.json');
export const hasRealStory=!!realStory;
export const sampleStory=JSON.parse(fs.readFileSync(path.resolve('public/sample/sample-story.json'),'utf8'));
setGlulinkData(realStory??sampleStory);setLipsync(realLipsync??{});
