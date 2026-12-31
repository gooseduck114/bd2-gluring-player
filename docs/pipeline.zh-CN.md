# 数据导出流程

[English](pipeline.md) | **简体中文**

播放器只读两样东西，都放在 `public/` 下，**都不进 Git**：

| 路径 | 内容 | 生成方式 |
| --- | --- | --- |
| `public/story/glulink-3303.json` | 节点图、分支、选项、全部文本（五种语言）、每句台词的演出数据 | `tools/build_story.py` |
| `public/story/lipsync-3303.json` | 视频通话口型（可选） | `tools/export_lipsync.py` |
| `public/gluring-media/` | 头像、动态配图、视觉小说背景与表情、Spine 模型、界面贴图、语音 | 解包后手动整理，见下文 |

没有 `public/story/glulink-3303.json` 时，播放器自动改放内置的原创示例剧情（`public/sample/`）。

## 前提

每个客户端文件从哪里来，见 [getting-assets.zh-CN.md](getting-assets.zh-CN.md)。

- 你自己合法安装的 Brown Dust 2 **PC 独立版**客户端，且已经玩到格鲁铃内容（游戏会把需要的 bundle 下载到本机）。
- Python 3.11+、`pip install -r tools/requirements.txt`。
- 解码语音需要 [vgmstream-cli](https://github.com/vgmstream/vgmstream) 和 [FFmpeg](https://ffmpeg.org/)（带 libopus）。

> 本仓库**不包含、也不接受**任何解密或绕过游戏文件保护的代码。`export_glulink*.py` 要求设计表缓存已经是普通 SQLite 文件（`<cache dir>/sqlite/*.sqlite`）；怎样得到它不在本仓库范围内。

## 第 1 步：字段号

设计表每行是一条 protobuf 消息。字段号来自客户端程序集里的 `*FieldNumber` 常量，**每次客户端更新都可能重排**（12-24 版就按字段名字母序重排过），所以每个版本都要重新读：

```bash
mkdir -p tools/out
python3 -I tools/field_numbers.py "<安装目录>/BrownDust II_Data/Managed/Assembly-CSharp.dll" > tools/out/field-numbers.json
```

大约两分钟（程序集约 56 MB）。

## 第 2 步：设计表 → JSON

```bash
python3 -I tools/export_glulink.py <cache dir>                           # Glulink* 表 → tools/out/design-decoded/
python3 -I tools/export_glulink_text.py <cache dir>                      # 文本与视觉小说表
python3 -I tools/export_glulink_calls.py <cache dir> <catalog_alpha.json> # 通话表、说话人名、素材所在 bundle
python3 -I tools/build_story.py                                          # → public/story/glulink-3303.json
```

`catalog_alpha.json` 是客户端的 Addressables 目录（Windows 上在 `%USERPROFILE%\AppData\LocalLow\Gamfs\BrownDust II\com.unity.addressables\`）。`export_glulink_calls.py` 会把每个背景、表情、特写插图所在的 bundle 写进 `tools/out/asset-bundles.json`，第 4 步按它找文件。

`build_story.py` 最后会打印文本覆盖率，例如 `100 scenes, text 3676/3676`；有缺失的文本 id 时页面会显示 `#<id>`。

## 第 3 步：解包 bundle

```bash
python3 -I tools/unpack_bundles.py <bundle 目录> tools/out/unpack [名称过滤]
```

每个 bundle 一个文件夹：TextAsset 原样输出（Spine `.skel` / `.atlas`、FMOD `.bank`），Texture2D 转 PNG，另有 `sprites.json`（图集里每个 sprite 的矩形）、`objects.json`（GameObject / MonoBehaviour 类型树）和 `container.json`。UnityPy 1.26.2 在这些 bundle 上会在解释器退出时崩溃（文件已写完），所以脚本给每个 bundle 开一个子进程。

`tools/catalog_lookup.py <catalog_alpha.json> <名称片段>` 可以查某个素材在哪个 bundle 里。

## 第 4 步：整理 `public/gluring-media/`

播放器按下面的名字找文件（目前这一步需要手动整理，欢迎 PR 把它自动化）：

```text
public/gluring-media/
├── icon_glulink_profile_illust_1..32.png   头像（glulink profile1 图集里的 sprite，按 sprites.json 裁出）
├── icon_glulink_npc_illust_1.png           NPC 头像
├── icon_glulink_collection_1..8.png        收藏图标
├── bg_glulink_sns_picture_1..17.png        动态配图
├── ui/glulink_window_pattern.png 等        glulinkgui 图集里的界面贴图
├── vn/<bg>.webp、vn/<illust>.webp          视觉小说背景 novel_background_* 与特写 SpecialIllust*（转成 WebP）
├── vn/<face>.png                           对话框旁的表情 illust_face* / illust_npcface*
├── spine/videocall_<name>/<name>.skel|.atlas|.png   6 套视频通话 Spine 4.2
├── spine/stand/<skeleton>/<skeleton>.skel|.atlas|.png 视觉小说站立 Spine（char003303、char003383、char003393、npc300701）
├── wallpaper/SpecialIllust<id>.webp、wallpaper/thumb_specialIllust_<id>.webp   场景解锁的大厅壁纸（节点奖励类型 25）及缩略图
└── voice/Call_<id>.ogg                     语音
```

`vn/` 里的文件名就是 story JSON 里 `bg`、`illust`、`face` 字段的值加上扩展名：背景和特写用 `.webp`（例如 `python3 -c "from PIL import Image; Image.open('a.png').save('a.webp', quality=88)"`），表情用 `.png`。

### 语音

视频通话语音包 `Local_Video003303_JP_R18` 是 FSB5 FADPCM（1578 条，24 kHz 单声道），样本名 `Call_<id>` 和台词的 `voice` 字段末段一一对应。从 `.bank` 里取出 FSB 后：

```bash
vgmstream-cli -S 0 -o "wav/?n.wav" Local_Video003303_JP_R18.fsb     # 每个子歌曲按样本名输出
for f in wav/*.wav; do ffmpeg -loglevel error -i "$f" -c:a libopus -b:a 32k "public/gluring-media/voice/$(basename "${f%.wav}").ogg"; done
```

vgmstream 可以在 Linux 上从源码编译（关掉 mpeg / vorbis / ffmpeg 等外部依赖即可解 FADPCM），不需要 Windows 上的 fmodstudio.dll。

### 口型

```bash
python3 -I tools/export_lipsync.py tools/out/unpack/<glulink_profile1 bundle 文件夹> _JP_R18
```

`_JP_R18` 与独立版播放的日语语音包对应。

## 已知的客户端结构（2026-12-31 版）

- 节点图 `GlulinkNodeTable`：NodeType 3 起点、2 路线结局、1 普通；没有后续节点的普通节点是 Bad End（`UnlockType 1`，通关后开放）。
- 内容类型（程序集 `EContentType` 常量）：1 视频通话 → `VideoCallDialogTable.GroupId`；2 语音通话 / 4 语音留言 → `VoiceCallDialogTable.GroupId`；3 视觉小说 → 节点的时间轴名（`VisualNovelDialogTable`）；5 文字消息 → `GlulinkMessageTable.GroupId`。
- 选项文字来自 `GlulinkSelectTable.SelectDialogTextId`；剧情内回复（`SelectDialogTable` 选项 ≥ 2）后面的台词按 StoryTextId 归属到「文本 id 不大于该行的最后一个选项」。
- 视频通话：每句先播 `CharMotion` 再循环 `CharMotionLoop`；`VideoCallSpineDataTable.IsResourceVariantEnabled` 的动作在独立版加 `_v3` 后缀。costumeDesignId 3393001 / 3393002 对应的模型编号是反的。
- 口型 `LipSyncSegment.Phoneme` 的枚举在客户端里被混淆，播放器用的对应关系是用解码语音的平均频谱推出来的（`tools/lipsync_vowel_bands.py`）：0 闭口、1 a、2 e、3 i、4 o、5 u、8 接近无声；6、7 很少见，暂按 u、e 处理。
- 文本 id 在 pack 21000 自己的设计库里，查不到的再去公共库找（NPC 名字、拒接来电文本在公共库）。
- `export_glulink.py` 会把恰好是可打印 ASCII 的 packed varint 写成字符串（例如 `NextNodeId` 写成 `"!"`），`build_story.py` 会按字符码还原。

这些结论来自对客户端数据的观察和推断，可能随游戏更新变化。
