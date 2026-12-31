import {act,cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {GluringApp} from './GluringApp';
import {glulinkStory,ownedSkin} from './glulink';
import {hasRealStory} from './testData';

describe.runIf(hasRealStory)('GluringApp',()=>{
 beforeEach(()=>{localStorage.clear();vi.useFakeTimers();});
 afterEach(()=>{cleanup();vi.useRealTimers();});
 it('plays the client graph to the route choice with both routes open in guide mode',()=>{
  const {container}=render(<GluringApp story={glulinkStory()} ownedStories={[ownedSkin(3393)]}/>);
  const options=()=>container.querySelectorAll('.gl-choices button');
  // Answer in-story replies with their first option until the route choice at P2.
  for(let i=0;i<3000&&!(options().length===2&&/拿起校服/.test(options()[0].textContent??''));i++){
   if(options().length)fireEvent.click(options()[0]);else act(()=>{vi.advanceTimersByTime(1200);});
  }
  expect(options()).toHaveLength(2);
  expect(options()[0]).toHaveTextContent('拿起校服');
  expect(options()[1]).toBeEnabled();
  fireEvent.click(options()[0]);
  expect(screen.getByText(/^S1 ·/)).toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem('bd2-gluring-progress-glulink-3303')!).history.P2).toBe('S1');
 }); it('opens profile pictures large and browses them with the arrow keys',()=>{
  render(<GluringApp story={glulinkStory()} ownedStories={[ownedSkin(3393)]}/>);
  fireEvent.click(screen.getByText('联系人 / 收藏'));
  fireEvent.click(screen.getByAltText('头像 3').closest('button')!);
  const dialog=()=>screen.queryByRole('dialog');
  expect(dialog()).toHaveTextContent('3 / 32');
  fireEvent.keyDown(window,{key:'ArrowRight'});expect(dialog()).toHaveTextContent('4 / 32');
  fireEvent.keyDown(window,{key:'ArrowLeft'});fireEvent.keyDown(window,{key:'ArrowLeft'});expect(dialog()).toHaveTextContent('2 / 32');
  fireEvent.keyDown(window,{key:'Escape'});expect(dialog()).toBeNull();
  fireEvent.click(screen.getAllByTitle('查看大图')[0]);expect(dialog()).toHaveTextContent('内布利斯');
 });

 it('lists the 20 lobby wallpapers the scenes unlock and opens them large',()=>{
  const story=glulinkStory();
  expect(story.wallpapers).toHaveLength(20);
  expect(story.wallpapers!.filter(w=>w.animated).map(w=>[w.id,w.scene])).toEqual([[420,'S17-1E']]);
  render(<GluringApp story={story} ownedStories={[ownedSkin(3393)]}/>);
  fireEvent.click(screen.getByText('联系人 / 收藏'));
  expect(screen.getByText('壁纸（20）')).toBeInTheDocument();
  fireEvent.click(screen.getByAltText('壁纸 P0').closest('button')!);
  const img=screen.getByRole('dialog').querySelector('img')!;
  expect(img.getAttribute('src')).toBe('/gluring-media/wallpaper/SpecialIllust357.webp');
  expect(screen.getByRole('dialog')).toHaveTextContent('1 / 20');
 });
});

describe('RichText',()=>{
 it('renders Unity colour tags as coloured spans',async()=>{
  const {RichText}=await import('./GluringApp');
  const {container}=render(<RichText text={'<color=#FD84B9>#一点小心思</color>\n这次'}/>);
  expect(container.querySelector('span')).toHaveStyle({color:'#FD84B9'});
  expect(container.textContent).toBe('#一点小心思\n这次');
 });
});

describe.runIf(hasRealStory)('resume',()=>{
 it('reopens at the saved scene and line, and a #scene jump wins when the map allows it',async()=>{
  const {resume}=await import('./GluringApp');
  const {glulinkStory}=await import('./glulink');
  const {emptyProgress}=await import('./engine');
  const story=glulinkStory('zh-Hans');
  localStorage.setItem('bd2-gluring-play-'+story.id,JSON.stringify({scene:'S2',step:3,log:[],choices:{}}));
  expect(resume(story,emptyProgress()).play).toMatchObject({scene:'S2',step:3});
  expect(resume(story,{...emptyProgress(),unlockAll:true,visitedScenes:['D2']},'#D2').play.scene).toBe('D2');
  expect(resume(story,emptyProgress(),'#D2').play.scene).toBe('S2');
  localStorage.setItem('bd2-gluring-play-'+story.id,JSON.stringify({scene:'nope',step:0,log:[],choices:{}}));
  expect(resume(story,emptyProgress()).play.scene).toBe(story.start);
  localStorage.clear();
 });
});
describe.runIf(hasRealStory)('player name',()=>{
 it('fills {MASTER_NAME} from 设置, also in lines already shown',()=>{
  localStorage.clear();
  const story=glulinkStory('zh-Hans');
  const sc=Object.values(story.scenes).find(s=>s.steps.some(st=>st.type==='msg'&&st.text.includes('{MASTER_NAME}')))!;
  localStorage.setItem('bd2-gluring-progress-glulink-3303',JSON.stringify({playerName:'阿明'}));
  localStorage.setItem('bd2-gluring-play-glulink-3303',JSON.stringify({scene:sc.id,step:0,choices:{},log:[{scene:sc.id,step:0,from:'npc',text:'我是{MASTER_NAME}。',kind:'msg'}]}));
  const {container}=render(<GluringApp story={story} ownedStories={[ownedSkin(3393)]}/>);
  expect(container.textContent).toContain('我是阿明。');
  expect(container.textContent).not.toContain('{MASTER_NAME}');
  cleanup();
 });
});
