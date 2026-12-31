// Where the player finds the files you generate from your own game client (see README).
// They live next to index.html, so the built player works from any folder or sub-path.
const BASE=import.meta.env.BASE_URL;
export const STORY_URL=`${BASE}story/glulink-3303.json`;
export const LIPSYNC_URL=`${BASE}story/lipsync-3303.json`;
export const SAMPLE_URL=`${BASE}sample/sample-story.json`;
/** Sprites, Spine models, VN pictures and voice: public/gluring-media/ (your own export), or the sample's placeholders. */
export let MEDIA=`${BASE}gluring-media/`;
export function selectSampleMedia(){MEDIA=`${BASE}sample/media/`;}
