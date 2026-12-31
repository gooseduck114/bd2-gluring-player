# BD2 Gluring Player

**English** | [简体中文](README.zh-CN.md)

[![CI](https://github.com/gooseduck114/bd2-gluring-player/actions/workflows/ci.yml/badge.svg)](https://github.com/gooseduck114/bd2-gluring-player/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

The 2026-12-31 update of Brown Dust 2 added Gluring (グルリング, internal name Glulink): a branching, multi-ending dating story told through text chat, voice calls and video calls. This repository is an **unofficial web re-creation of its player**, plus tools that export the story data from **your own game client**.

- Four kinds of scenes: text chat, voice call / voicemail, video call (Spine 4.2 motions with lip sync) and visual novel (backgrounds, standing Spine, face portraits, special illustrations)
- Every branch and ending: a branch map, restart from any node, and a research mode that unlocks every option
- Contacts, profile pictures, collectibles, social feed posts and the 20 lobby wallpapers the story unlocks
- Text in five languages (Simplified Chinese, Traditional Chinese, Korean, Japanese, English), Japanese voice
- Light and dark themes

> **No game content is included.** Story text, images, animation and voice belong to NEOWIZ, Gamfs and their licensors. Export them from your own legitimately installed client, for local use only. Without them the player runs a short **original sample story** with placeholder images so you can try the interface.

## Quick start (sample only)

Requires Node.js 22+.

```bash
git clone https://github.com/gooseduck114/bd2-gluring-player.git
cd bd2-gluring-player
npm ci
npm run dev          # http://localhost:5173/
```

Or download `bd2-gluring-player-<version>.zip` from [Releases](https://github.com/gooseduck114/bd2-gluring-player/releases) (the built player with the sample story), unzip it and serve the folder with any static server:

```bash
cd bd2-gluring-player-v0.1.0 && python3 -m http.server 8000   # http://localhost:8000/
```

(Opening `index.html` directly from `file://` won't work: the browser blocks `fetch`.)

## Playing the full story

1. Get the client files ([docs/getting-assets.md](docs/getting-assets.md): what you need, where it is on your PC, and how we fetched the bundles with the ReDustX approach), then follow [docs/pipeline.md](docs/pipeline.md) to export:
   - `public/story/glulink-3303.json` (story, branches, text)
   - `public/story/lipsync-3303.json` (video-call lip sync, optional)
   - `public/gluring-media/` (images, Spine models, voice)
2. Run `npm run dev`. The page switches to your data on its own; the footer shows the text coverage.
3. For a built copy, run `npm run build` (output in `dist/`). Everything under `public/` is copied into `dist/` as well, so **never publish such a `dist/`**.

With the Release zip, put the same `story/` and `gluring-media/` folders next to `index.html`.

## Controls

| Action | What it does |
| --- | --- |
| Click the phone screen | Show the next line now (skips the current voice line) |
| Skip / Pause / Auto | Toolbar; Auto advances the lines for you |
| Branch map (分支图) | The story tree; click a node to play from there. Ending cards also link to it after a clear |
| Log (记录) | The conversation so far |
| Contacts / Collection (联系人 / 收藏) | Profile pictures (open them large and browse with the arrow keys) and collectibles |
| Settings (设置) | Language, player name (fills `{MASTER_NAME}` in the story), research mode (unlocks every option and the branch map) |
| A scene id in the address, such as `#S2` | Jump to that scene (it must be unlocked, or research mode on) |

The interface labels are in Chinese; the story text follows the language you pick. Progress is kept in the browser's localStorage.

## Layout

```text
src/gluring/engine.ts        story engine: pure, serialisable functions (scenes, choices, endings, progress, branch map)
src/gluring/glulink.ts       turns the exported story JSON into the engine's Story
src/gluring/GluringApp.tsx   phone UI and the four scene kinds
src/gluring/VideoCallSpine.tsx / StandSpine.tsx   Spine 4.2 video call (with lip sync) and visual-novel standing animation
src/gluring/BranchGraph.tsx  branch map
src/gluring/paths.ts         URLs of the data and media (relative to index.html)
public/sample/               original sample story and placeholder images (made by tools/make_sample.py)
tools/                       Python export tools (see docs/pipeline.md)
```

## Development

```bash
npm test             # Vitest; with public/story/ present it also audits the whole story (every scene, every option, played to the end)
npm run build        # type check + build to dist/
npm run sample       # regenerate the sample story (needs Pillow)
```

## Acknowledgements

Thanks to [ReDustX](https://github.com/Jelosus2/ReDustX) and [BD2-L2D-Viewer](https://github.com/Jelosus2/BD2-L2D-Viewer) by Jelosus2, [Spine Runtimes](https://github.com/EsotericSoftware/spine-runtimes), [UnityPy](https://github.com/K0lb3/UnityPy), [vgmstream](https://github.com/vgmstream/vgmstream), [dnfile](https://github.com/malwarefrank/dnfile), [React](https://github.com/facebook/react), [Vite](https://github.com/vitejs/vite), [Vitest](https://github.com/vitest-dev/vitest), [Testing Library](https://github.com/testing-library), [FFmpeg](https://ffmpeg.org/) and the other open-source projects this builds on. Game rules were cross-checked against the [GameWith guide](https://gamewith.jp/browndust2/597313). The full list, what each is used for and its license are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## License and disclaimer

- Code and documentation in this repository: [MIT](LICENSE).
- **The Spine Runtimes are not MIT.** The built player bundles them under the [Spine Runtimes License](http://esotericsoftware.com/spine-runtimes-license) (shipped as `LICENSE-spine-runtimes.txt`). Under that license, each user of software that integrates the Spine Runtimes needs their own Spine Editor license.
- This is an unofficial fan project, not affiliated with or endorsed by NEOWIZ or Gamfs. Follow the game's terms of service, and don't upload or share exported game content. Rights holders with concerns, please open an issue and we will respond promptly.
