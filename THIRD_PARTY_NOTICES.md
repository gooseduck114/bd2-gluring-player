# Third-party software / 致谢与引用

本项目自身的代码以 MIT 协议发布（见 [LICENSE](LICENSE)）。下面这些开源项目让它成为可能，各自保留原来的协议。感谢所有作者和贡献者。

This project's own code is MIT-licensed. It stands on the open-source projects below, each under its own license. Thank you to their authors and contributors.

## 网页播放器 / Web player (npm)

| 项目 Project | 用途 Used for | 协议 License |
| --- | --- | --- |
| [Spine Runtimes](https://github.com/EsotericSoftware/spine-runtimes) — `@esotericsoftware/spine-player` 4.2 | 播放视频通话与视觉小说的 Spine 4.2 动画 / playing the Spine 4.2 animations | **Spine Runtimes License**（不是 MIT，见下文 / not MIT, see below） |
| [React](https://github.com/facebook/react) / React DOM | 界面 / UI | MIT |
| [Vite](https://github.com/vitejs/vite) 与 [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react) | 开发服务器与构建 / dev server and build | MIT |
| [TypeScript](https://github.com/microsoft/TypeScript) | 类型检查 / type checking | Apache-2.0 |
| [Vitest](https://github.com/vitest-dev/vitest) | 单元测试 / unit tests | MIT |
| [Testing Library](https://github.com/testing-library)（react、jest-dom） | 组件测试 / component tests | MIT |
| [jsdom](https://github.com/jsdom/jsdom) | 测试用 DOM / DOM for tests | MIT |

## 数据导出工具 / Export tools (Python and CLI)

| 项目 Project | 用途 Used for | 协议 License |
| --- | --- | --- |
| [ReDustX](https://github.com/Jelosus2/ReDustX)（Jelosus2，参考 revision `ff714d7`） | 资源发现与下载流程（MaintenanceInfo → catalog → bundle），见 [docs/getting-assets.md](docs/getting-assets.md) / asset discovery and download approach | MIT |
| [BD2-L2D-Viewer](https://github.com/Jelosus2/BD2-L2D-Viewer)（Jelosus2） | 角色与服装 id 交叉核对 / cross-checking character and costume ids | MIT |
| [UnityPy](https://github.com/K0lb3/UnityPy) | 解包 Unity AssetBundle（贴图、Spine 文本资源、MonoBehaviour 类型树）/ unpacking Unity asset bundles | MIT |
| [dnfile](https://github.com/malwarefrank/dnfile) | 从 Assembly-CSharp.dll 读取 protobuf 字段号常量 / reading protobuf field-number constants | MIT |
| [vgmstream](https://github.com/vgmstream/vgmstream) | 解码 FMOD FSB5（FADPCM）语音 / decoding FSB5 voice banks | ISC-style ([COPYING](https://github.com/vgmstream/vgmstream/blob/master/COPYING)) |
| [FFmpeg](https://ffmpeg.org/) + [Opus](https://opus-codec.org/) | 把解码后的 WAV 转成 Opus `.ogg` / converting WAV to Opus | LGPL/GPL（FFmpeg）, BSD（Opus） |
| [Pillow](https://github.com/python-pillow/Pillow) | 生成示例占位图、转换图片 / sample placeholders, image conversion | MIT-CMU |
| [NumPy](https://github.com/numpy/numpy) | 口型频谱分析（研究脚本）/ lip-sync spectrum check | BSD-3-Clause |

这些 Python 包和命令行工具不随本仓库分发，需要你自己安装（见 [tools/requirements.txt](tools/requirements.txt)）。
They are not redistributed here; install them yourself.

## 参考资料 / References

- GameWith 攻略：[グルリングのやり方と解放条件](https://gamewith.jp/browndust2/597313)、[ネブリス「大切な記憶」攻略](https://gamewith.jp/browndust2/597374)（系统规则与结局说明 / rules and endings）
- 官方 2026-12-25 开发者节目（[KR](https://www.youtube.com/watch?v=BGp3Q3jHlUY)、[JP](https://www.youtube.com/watch?v=h8VHFGmD2rE)）用于核对画面节奏 / used to cross-check pacing

## Spine Runtimes License

构建好的播放器（`dist/`、Release 压缩包）里打包了 Spine Runtimes，所以每份副本都附带它的协议文本 `LICENSE-spine-runtimes.txt`。按该协议，集成 Spine Runtimes 的软件，其每位用户都需要自己持有 Spine Editor 许可（或符合 Spine Editor License Agreement 第 2 节的条件）。使用或再分发前请先阅读：<http://esotericsoftware.com/spine-runtimes-license>。

The built player bundles the Spine Runtimes, so every copy ships `LICENSE-spine-runtimes.txt`. Under that license each user of software that integrates the Spine Runtimes must obtain their own Spine Editor license (or meet Section 2 of the Spine Editor License Agreement). Read it before you use or redistribute the player.

## 游戏内容 / Game content

Brown Dust 2（棕色尘埃 2）及其剧情、角色、图片、动画和语音归 NEOWIZ、Gamfs 及相关权利人所有。本仓库不包含、也不分发任何游戏内容；示例剧情和占位图片是为本仓库原创的。

Brown Dust 2 and all of its story, characters, art, animation and voice belong to NEOWIZ, Gamfs and their licensors. None of it is included or distributed here; the sample story and placeholder images are original to this repository.
