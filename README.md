# BD2 Gluring Player · 格鲁铃播放器

[![CI](https://github.com/waynewhbaaa/bd2-gluring-player/actions/workflows/ci.yml/badge.svg)](https://github.com/waynewhbaaa/bd2-gluring-player/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

《棕色尘埃 2》（Brown Dust 2）2026-12-31 更新加入了格鲁铃（グルリング / Gluring，客户端内部名 Glulink）：以手机聊天、语音和视频通话推进的恋爱剧情，多分支、多结局。本仓库是它的**非官方网页复刻播放器**，外加一组从**你自己的游戏客户端**导出剧情数据的工具。

- 手机聊天、语音通话 / 留言、视频通话（Spine 4.2 动作 + 口型）、视觉小说（背景、站立 Spine、表情、特写插图）四种演出
- 全部分支和结局：攻略树（分支图）、可从任意节点重新开始、研究模式解锁全部选项
- 联系人、头像、收藏、动态
- 五种语言文本切换（简中、繁中、韩、日、英），日语语音
- 浅色 / 深色主题

> **本仓库不包含任何游戏内容。** 剧情文本、图片、动画、语音都归 NEOWIZ、Gamfs 及相关权利人所有，需要你从自己合法安装的客户端导出，只在本机使用。没有导出数据时，播放器会播放一段内置的**原创示例剧情**（占位图），用来试用界面。
> No game content is included. Export it from your own client for local use. Without it the player runs a short original sample story.

English summary at the [end of this page](#english).

## 快速开始（只看示例）

需要 Node.js 22+。

```bash
git clone https://github.com/waynewhbaaa/bd2-gluring-player.git
cd bd2-gluring-player
npm ci
npm run dev          # http://localhost:5173/
```

也可以直接下载 [Releases](https://github.com/waynewhbaaa/bd2-gluring-player/releases) 里的 `bd2-gluring-player-<版本>.zip`（已构建好的网页，含示例剧情），解压后用任意静态服务器打开，例如：

```bash
cd bd2-gluring-player && python3 -m http.server 8000   # http://localhost:8000/
```

（直接双击 `index.html` 用 `file://` 打开不行，浏览器会拦下 `fetch`。）

## 播放完整剧情

1. 按 [docs/pipeline.md](docs/pipeline.md) 从你自己的 PC 客户端导出：
   - `public/story/glulink-3303.json`（剧情、分支、文本）
   - `public/story/lipsync-3303.json`（视频通话口型，可选）
   - `public/gluring-media/`（图片、Spine 模型、语音）
2. `npm run dev`，页面会自动改用你的数据（页脚会显示文本覆盖率）。
3. 想要构建好的版本：`npm run build`，输出在 `dist/`。注意 `public/` 下的数据会被一起复制进 `dist/`，**不要把这样的 `dist/` 发布出去**。

用 Release 压缩包时，把同样的 `story/` 和 `gluring-media/` 文件夹放到解压目录（和 `index.html` 同级）即可。

## 操作

| 操作 | 说明 |
| --- | --- |
| 点击手机画面 | 立即显示下一句（有语音时跳过当前语音） |
| 跳过 / 暂停 / 自动 | 工具栏；「自动」自动推进台词 |
| 分支图 | 查看攻略树，点节点从那里开始；通关后结局卡上也有入口 |
| 记录 | 本次游玩的对话记录 |
| 联系人 / 收藏 | 头像（可放大，用方向键翻看）、收藏品 |
| 设置 | 语言、玩家名字（替换剧情里的 `{MASTER_NAME}`）、研究模式（解锁全部选项和分支图） |
| 地址里的 `#S2` 这类场景 id | 直接跳到该场景（需要已解锁或研究模式） |

进度存在浏览器的 localStorage 里。

## 项目结构

```text
src/gluring/engine.ts        剧情引擎：纯函数、可序列化（场景、选项、结局、进度、分支图）
src/gluring/glulink.ts       把导出的 story JSON 转成引擎的 Story
src/gluring/GluringApp.tsx   手机界面与四种演出
src/gluring/VideoCallSpine.tsx / StandSpine.tsx   Spine 4.2 视频通话（含口型）与视觉小说站立动画
src/gluring/BranchGraph.tsx  攻略树
src/gluring/paths.ts         数据和素材的 URL（相对 index.html）
public/sample/               原创示例剧情和占位图（tools/make_sample.py 生成）
tools/                       Python 导出工具（见 docs/pipeline.md）
```

## 开发

```bash
npm test             # Vitest；有 public/story/ 时额外跑整部剧情的审计（每个场景、每个选项都走到底）
npm run build        # 类型检查 + 构建到 dist/
npm run sample       # 重新生成示例剧情（需要 Pillow）
```

## 致谢

感谢 [Spine Runtimes](https://github.com/EsotericSoftware/spine-runtimes)、[UnityPy](https://github.com/K0lb3/UnityPy)、[vgmstream](https://github.com/vgmstream/vgmstream)、[dnfile](https://github.com/malwarefrank/dnfile)、[React](https://github.com/facebook/react)、[Vite](https://github.com/vitejs/vite)、[Vitest](https://github.com/vitest-dev/vitest)、[Testing Library](https://github.com/testing-library)、[FFmpeg](https://ffmpeg.org/) 等开源项目；系统规则参考了 [GameWith 攻略](https://gamewith.jp/browndust2/597313)。完整清单、用途和各自协议见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

## 协议与声明

- 本仓库的代码和文档：[MIT](LICENSE)。
- **Spine Runtimes 不是 MIT**：构建产物里打包了 Spine Runtimes，适用 [Spine Runtimes License](http://esotericsoftware.com/spine-runtimes-license)（随构建附带 `LICENSE-spine-runtimes.txt`）。按该协议，使用集成了 Spine Runtimes 的软件需要自己持有 Spine Editor 许可。
- 这是粉丝制作的非官方项目，与 NEOWIZ、Gamfs 没有关联，也未获其认可。请遵守游戏的服务条款；不要上传或分发导出的游戏内容。权利人如有异议请开 issue，我们会尽快处理。

---

## English

**BD2 Gluring Player** is an unofficial web re-creation of Gluring (Glulink), the phone-chat dating interaction added to Brown Dust 2 on 2026-12-31: text chat, voice calls, Spine 4.2 video calls with lip sync, and visual-novel scenes, with every branch and ending, a branch map, collectibles and five text languages.

- **No game content is included.** Export it from your own legitimately installed PC client with the tools in `tools/` (see [docs/pipeline.md](docs/pipeline.md)) into `public/story/` and `public/gluring-media/`, which Git ignores. Without it, the player runs a short original sample story.
- The tools do not decrypt anything: they read the design-table cache as plain SQLite, the Unity bundles with UnityPy and the voice banks with vgmstream.
- Quick start: `npm ci && npm run dev`, or download the built player from Releases and serve the folder with any static server.
- Code: MIT. The bundled Spine Runtimes are under the Spine Runtimes License (each user needs their own Spine Editor license). Brown Dust 2 belongs to NEOWIZ, Gamfs and their licensors; this project is not affiliated with or endorsed by them. Full credits in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
