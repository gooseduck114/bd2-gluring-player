import {describe,expect,it} from 'vitest';
import {advance,choose,emptyProgress,isEnded,pendingChoice,start,validateStory} from './engine';
import {glulinkStory} from './glulink';
import {sampleStory} from './testData';

describe('bundled sample story',()=>{
 const story=glulinkStory('zh-Hans',sampleStory);
 it('is a valid story',()=>{expect(validateStory(story)).toEqual([]);});
 it('plays from the first chat to the route ending',()=>{
  let s=start(story,emptyProgress());
  for(let i=0;i<200&&!isEnded(s);i++){const c=pendingChoice(s);s=c?choose(s,c.options[0].id):advance(s);}
  expect(isEnded(s)).toBe(true);expect(s.play.scene).toBe('B1');
 });
});
