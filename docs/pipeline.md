# Export pipeline

**English** | [简体中文](pipeline.zh-CN.md)

The player reads only two things, both under `public/` and both **kept out of Git**:

| Path | Contents | Made by |
| --- | --- | --- |
| `public/story/glulink-3303.json` | Node graph, branches, options, all text (five languages), staging data for every line | `tools/build_story.py` |
| `public/story/lipsync-3303.json` | Video-call lip sync (optional) | `tools/export_lipsync.py` |
| `public/gluring-media/` | Profile pictures, feed pictures, visual-novel backgrounds and faces, Spine models, UI textures, voice | Unpacked, then arranged by hand (below) |

Without `public/story/glulink-3303.json` the player falls back to the original sample story in `public/sample/`.

## Requirements

Where each client file comes from: [getting-assets.md](getting-assets.md).

- Your own legitimately installed Brown Dust 2 **PC standalone** client, played far enough to reach Gluring (the game then downloads the bundles it needs to your machine).
- Python 3.11+ and `pip install -r tools/requirements.txt`.
- For voice: [vgmstream-cli](https://github.com/vgmstream/vgmstream) and [FFmpeg](https://ffmpeg.org/) with libopus.

> This repository does **not** contain, and will not accept, code that decrypts or circumvents protection of the game's files. `export_glulink*.py` expect the design-table cache as plain SQLite files (`<cache dir>/sqlite/*.sqlite`); how you get those is outside the scope of this repository.

## Step 1: field numbers

Each design-table row is a protobuf message. The field numbers come from the `*FieldNumber` constants in the client assembly and **can be renumbered by any client update** (the 12-24 build reordered them alphabetically by field name), so read them again for every version:

```bash
mkdir -p tools/out
python3 -I tools/field_numbers.py "<install dir>/BrownDust II_Data/Managed/Assembly-CSharp.dll" > tools/out/field-numbers.json
```

This takes about two minutes (the assembly is about 56 MB).

## Step 2: design tables → JSON

```bash
python3 -I tools/export_glulink.py <cache dir>                           # Glulink* tables → tools/out/design-decoded/
python3 -I tools/export_glulink_text.py <cache dir>                      # text and visual-novel tables
python3 -I tools/export_glulink_calls.py <cache dir> <catalog_alpha.json> # call tables, speaker names, which bundle holds each asset
python3 -I tools/build_story.py                                          # → public/story/glulink-3303.json
```

`catalog_alpha.json` is the client's Addressables catalog (on Windows in `%USERPROFILE%\AppData\LocalLow\Gamfs\BrownDust II\com.unity.addressables\`). `export_glulink_calls.py` writes the bundle that holds every background, face and special illustration to `tools/out/asset-bundles.json`; step 4 uses it to find the files.

`build_story.py` ends by printing the text coverage, for example `100 scenes, text 3676/3676`. Text ids it can't resolve show up on the page as `#<id>`.

## Step 3: unpack the bundles

```bash
python3 -I tools/unpack_bundles.py <bundle dir> tools/out/unpack [name filter]
```

One folder per bundle: TextAssets as-is (Spine `.skel` / `.atlas`, FMOD `.bank`), Texture2D as PNG, plus `sprites.json` (each sprite's rectangle in its atlas), `objects.json` (GameObject / MonoBehaviour type trees) and `container.json`. UnityPy 1.26.2 crashes on these bundles when the interpreter exits (after the files are written), so the script runs one subprocess per bundle.

`tools/catalog_lookup.py <catalog_alpha.json> <name fragment>` tells you which bundle holds an asset.

## Step 4: arrange `public/gluring-media/`

The player looks for these names (this step is manual for now; a PR that automates it is welcome):

```text
public/gluring-media/
├── icon_glulink_profile_illust_1..32.png   profile pictures (sprites of the glulink profile1 atlas, cut out with sprites.json)
├── icon_glulink_npc_illust_1.png           NPC profile picture
├── icon_glulink_collection_1..8.png        collectible icons
├── bg_glulink_sns_picture_1..17.png        feed pictures
├── ui/glulink_window_pattern.png etc.      UI textures from the glulinkgui atlas
├── vn/<bg>.webp, vn/<illust>.webp          visual-novel backgrounds novel_background_* and special illustrations SpecialIllust* (as WebP)
├── vn/<face>.png                           face portraits beside the text box, illust_face* / illust_npcface*
├── spine/videocall_<name>/<name>.skel|.atlas|.png    the 6 video-call Spine 4.2 models
├── spine/stand/<skeleton>/<skeleton>.skel|.atlas|.png visual-novel standing Spine (char003303, char003383, char003393, npc300701)
├── wallpaper/SpecialIllust<id>.webp, wallpaper/thumb_specialIllust_<id>.webp   lobby wallpapers the scenes unlock (node reward type 25) and their thumbnails
└── voice/Call_<id>.ogg                     voice
```

File names in `vn/` are the values of the `bg`, `illust` and `face` fields in the story JSON plus an extension: `.webp` for backgrounds and illustrations (for example `python3 -c "from PIL import Image; Image.open('a.png').save('a.webp', quality=88)"`), `.png` for faces.

### Voice

The video-call voice bank `Local_Video003303_JP_R18` is FSB5 FADPCM (1578 samples, 24 kHz mono). Sample names `Call_<id>` match the last part of each line's `voice` field one to one. Once the FSB is out of the `.bank`:

```bash
vgmstream-cli -S 0 -o "wav/?n.wav" Local_Video003303_JP_R18.fsb     # one WAV per subsong, named after the sample
for f in wav/*.wav; do ffmpeg -loglevel error -i "$f" -c:a libopus -b:a 32k "public/gluring-media/voice/$(basename "${f%.wav}").ogg"; done
```

vgmstream builds from source on Linux (turn off the mpeg / vorbis / ffmpeg external dependencies; FADPCM doesn't need them), so Windows' fmodstudio.dll isn't required.

### Lip sync

```bash
python3 -I tools/export_lipsync.py tools/out/unpack/<glulink_profile1 bundle folder> _JP_R18
```

`_JP_R18` matches the Japanese voice bank that the standalone build plays.

## What we know about the client (2026-12-31 build)

- Node graph `GlulinkNodeTable`: NodeType 3 is the start, 2 a route ending, 1 a normal node; a normal node with no next node is a Bad End (`UnlockType 1`, opened after a clear).
- Content types (`EContentType` constants in the assembly): 1 video call → `VideoCallDialogTable.GroupId`; 2 voice call / 4 voicemail → `VoiceCallDialogTable.GroupId`; 3 visual novel → the node's timeline name (`VisualNovelDialogTable`); 5 text chat → `GlulinkMessageTable.GroupId`.
- Option text comes from `GlulinkSelectTable.SelectDialogTextId`. After an in-story reply (`SelectDialogTable` with 2 or more options), each following line belongs to the last option whose text id is not greater than the line's own.
- Video calls: each line plays `CharMotion` once, then loops `CharMotionLoop`; motions flagged `VideoCallSpineDataTable.IsResourceVariantEnabled` get the standalone build's `_v3` suffix. The model numbers for costumeDesignId 3393001 / 3393002 are swapped.
- The `LipSyncSegment.Phoneme` enum is obfuscated in the client. The mapping the player uses was inferred from the mean spectrum of the decoded voice (`tools/lipsync_vowel_bands.py`): 0 closed, 1 a, 2 e, 3 i, 4 o, 5 u, 8 near silent; 6 and 7 are rare and currently treated as u and e.
- Text ids are looked up in pack 21000's own design database first, then the shared one (the NPC name and the rejected-call text live in the shared one).
- `export_glulink.py` writes packed varints whose bytes happen to be printable ASCII as strings (for example `NextNodeId` as `"!"`); `build_story.py` turns them back into numbers.

These come from observing and inferring from client data, and may change with game updates.
