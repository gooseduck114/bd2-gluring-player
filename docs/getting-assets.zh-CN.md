# 获取客户端文件

[English](getting-assets.md) | **简体中文**

[pipeline.zh-CN.md](pipeline.zh-CN.md) 讲的是把客户端文件变成播放器要读的数据；本页是它之前的一步：需要哪些文件、从哪里来。我们取得 bundle 的方法沿用了 Jelosus2 的社区工具 [ReDustX](https://github.com/Jelosus2/ReDustX)（MIT）的资源发现与下载流程，角色 id 用 [BD2-L2D-Viewer](https://github.com/Jelosus2/BD2-L2D-Viewer) 交叉核对过。感谢两位作者。

> 只下载你需要的、自己使用，遵守游戏的服务条款，不要再分发下载到的文件。

## 1. 你电脑上已经有的文件

装好 PC 独立版，更新后登录过一次：

| 文件 | 位置（Windows） | 用于 |
| --- | --- | --- |
| `Assembly-CSharp.dll` | `<安装目录>\BrownDust II_Data\Managed\` | `field_numbers.py` |
| `catalog_alpha.json`、`file.json` | `%USERPROFILE%\AppData\LocalLow\Gamfs\BrownDust II\com.unity.addressables\` | `export_glulink_calls.py`、`catalog_lookup.py`、核对下载 |
| 设计表缓存 | `...\LocalLow\Gamfs\BrownDust II\Data\t\` | `export_glulink*.py`（需要是普通 SQLite，见 pipeline） |
| bundle 缓存 | `StandaloneCachingPathList` 里列出的 Unity 缓存目录（见 1a） | 先 `local_bundles.py`，再 `unpack_bundles.py` |

装了不止一份时，`...\LocalLow\Gamfs\BrownDust II\Player.log` 第一行写的是实际运行的那份。把文件复制出来再处理，不要往游戏目录里写东西。

## 1a. 客户端已经下载过的 bundle

先查本机，再考虑 CDN。客户端下载过的 bundle 都存在 Unity 缓存里，没有加密，一个 bundle 一个文件：

- 缓存目录记在 PlayerPrefs 的 `StandaloneCachingPathList`（注册表 `HKCU\Software\Gamfs\BrownDust II`）里。可能不止一个，也不一定在安装目录下。
- 目录结构是 `<缓存根>\<bundleName>\<hash>\__data`。`bundleName` 和 `hash` 就是 `file.json` 里的同名字段。`__data` 是原始 UnityFS bundle，它的 MD5 等于 `file.json` 的 `fileHash`。
- 安装目录里的 `<版本>.tied.dat` **不是** bundle 仓库，而是启动器用的客户端安装包：外层是 deflate ZIP，只有一个 `<版本>.tied`；`.tied` 是不压缩的 ZIP，装的是整个安装目录（exe、DLL，以及 `StreamingAssets/aa` 里少数几个 Local bundle）。启动器用 xdelta3 差分更新它，再解压覆盖安装目录。剧情和角色 bundle 不在里面。

`tools/local_bundles.py` 负责复制，每个文件都按 `file.json` 校验：

```
python3 -I tools/local_bundles.py roots                                  # 从注册表列出缓存目录
python3 -I tools/local_bundles.py cache <file.json> <bundle 目录> glulink videocall_char003393
python3 -I tools/local_bundles.py tied <安装目录>/<版本>.tied.dat <输出目录>   # 可选：取 Local bundle
```

`cache` 会列出缓存里找不到的 bundle，只有这些需要去 CDN 下载。我们核对 2026-12-31 版时，12,473 个 Remote bundle 里有 12,166 个在缓存中，抽查的文件 MD5 全部一致。

## 2. 从官方 CDN 取 bundle

缓存里没有的 bundle，按 ReDustX 的流程下载：

1. **版本目录。** ReDustX 的 `get_cdn_version` 向 `https://mt.bd2.pmang.cloud/MaintenanceInfo` 询问当前 bundle 版本（返回 protobuf，请求里带市场编号）。本机 `file.json` 里的版本号只是构建时间，不是 CDN 目录名，用它会 403。
2. **目录文件。** `download_catalog` 从 `https://cdn.bd2.pmang.cloud/ServerData/<平台>/HD/<版本>/` 下载 `catalog_alpha.json`。它的哈希和本机 `catalog_alpha.hash` 一致，就说明是同一个版本。
3. **素材 → bundle。** `parse_catalog` 找出每个素材所在的 bundle（本仓库的 `tools/catalog_lookup.py` 对本机目录做同样的查找）。
4. **下载** `https://cdn.bd2.pmang.cloud/ServerData/<平台>/HD/<版本>/<bundle 名>`，再按 `file.json` 核对大小和 MD5。

ReDustX 面向安卓版（`<平台>` = `Android`）。PC 独立版我们用同样的步骤，把 `<平台>` 换成 `StandaloneWindows64`，版本用 PC 市场的（2026-12-31：版本目录 `20261231142005`，106 个 bundle 的 MD5 全部与 `file.json` 一致）。播放器按独立版调好：播放 `_v3` 动作变体和日语 `_R18` 语音包。

## 3. 格鲁铃需要哪些 bundle（2026-12-31）

在目录里查（`tools/catalog_lookup.py <catalog_alpha.json> <名称>`）：

| 内容 | bundle 名包含 |
| --- | --- |
| 界面 prefab 与图集 | `glulink…ui.prefab`（23 个）、`glulinkgui` |
| 头像、口型、动作事件 | `glulink_profile1`（pack 21000） |
| 视觉小说时间轴 | `novel_glulink_visualnovel_3303…`（61 个 prefab） |
| 视频通话 Spine | `videocall_char003383_01–03`、`videocall_char003393_01–02`、`videocall_npc300701_01` |
| 视觉小说站立 Spine | `cutscenes-character…char003303`、`…char003383`、`…char003393` 和 NPC 骨架 |
| 语音 | `local_video003303`（视频通话，用 `_jp_r18` 那个）、`local_char003303`（视觉小说） |
| 音效 | `pack21000-sound_assets_all` |
| 大厅壁纸与缩略图 | `common-specialillust_1`、`common-lobbysettingthumb_1`（357–375 是静态，420 是 Spine 动态壁纸） |
| 背景、表情、特写插图 | 跑完 `export_glulink_calls.py` 后 `tools/out/asset-bundles.json` 列出的那些 |

然后接着做 [pipeline.zh-CN.md](pipeline.zh-CN.md) 的第 3 步。
