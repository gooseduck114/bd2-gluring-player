# Getting the client files

**English** | [简体中文](getting-assets.zh-CN.md)

[pipeline.md](pipeline.md) turns client files into what the player reads. This page is the step before it: which files you need and where they come from. We got the bundles with the discovery and download approach of the community tool [ReDustX](https://github.com/Jelosus2/ReDustX) by Jelosus2 (MIT), and cross-checked character ids with [BD2-L2D-Viewer](https://github.com/Jelosus2/BD2-L2D-Viewer). Thanks to both.

> Download only what you need, for your own use, and respect the game's terms of service. Don't redistribute what you download.

## 1. Files already on your PC

With the PC standalone client installed and logged in once after the update:

| File | Where (Windows) | Used by |
| --- | --- | --- |
| `Assembly-CSharp.dll` | `<install dir>\BrownDust II_Data\Managed\` | `field_numbers.py` |
| `catalog_alpha.json`, `file.json` | `%USERPROFILE%\AppData\LocalLow\Gamfs\BrownDust II\com.unity.addressables\` | `export_glulink_calls.py`, `catalog_lookup.py`, checking downloads |
| Design-table cache | `...\LocalLow\Gamfs\BrownDust II\Data\t\` | `export_glulink*.py` (as plain SQLite, see pipeline.md) |
| Bundle cache | the Unity cache folders listed in `StandaloneCachingPathList` (see 1a) | `local_bundles.py`, then `unpack_bundles.py` |

If you have several installs, the first line of `...\LocalLow\Gamfs\BrownDust II\Player.log` names the one that actually ran. Copy the files somewhere else and work on the copies; never write into the game folders.

## 1a. Bundles the client already downloaded

Check your disk before going to the CDN. The client keeps every bundle it has downloaded in Unity's cache, unencrypted, one file per bundle:

- The cache folders are in the PlayerPrefs value `StandaloneCachingPathList` (registry `HKCU\Software\Gamfs\BrownDust II`). There may be more than one, and they need not be inside the install folder.
- Layout: `<cache root>\<bundleName>\<hash>\__data`. `bundleName` and `hash` are the fields of the same name in `file.json`. `__data` is the raw UnityFS bundle, and its MD5 is `file.json`'s `fileHash`.
- `<version>.tied.dat` in the install folder is **not** a bundle store. It is the launcher's client package: a deflate ZIP holding one `<version>.tied`, which is a stored ZIP of the install folder (exe, DLLs and the few Local bundles in `StreamingAssets/aa`). The launcher updates it with xdelta3 diffs and unpacks it over the install. Story and character bundles are never in it.

`tools/local_bundles.py` does the copying and checks every file against `file.json`:

```
python3 -I tools/local_bundles.py roots                                  # cache folders from the registry
python3 -I tools/local_bundles.py cache <file.json> <bundle dir> glulink videocall_char003393
python3 -I tools/local_bundles.py tied <install dir>/<version>.tied.dat <out dir>   # optional: the Local bundles
```

`cache` prints the bundles it could not find; only those need the CDN. In our check (2026-12-31 build), 12,166 of 12,473 Remote bundles were in the cache, and every sampled file matched its MD5.

## 2. Bundles from the official CDN

For bundles your cache doesn't have, fetch them the way ReDustX does:

1. **Version folder.** ReDustX's `get_cdn_version` asks `https://mt.bd2.pmang.cloud/MaintenanceInfo` for the current bundle version (a protobuf reply; the request names the market). The version in your local `file.json` is only the build time, not the CDN folder name; using it returns 403.
2. **Catalog.** `download_catalog` fetches `catalog_alpha.json` from `https://cdn.bd2.pmang.cloud/ServerData/<platform>/HD/<version>/`. If its hash matches your local `catalog_alpha.hash`, you are on the same build.
3. **Asset → bundle.** `parse_catalog` maps asset names to the bundles that hold them (our `tools/catalog_lookup.py` does the same lookup on a local catalog).
4. **Download** `https://cdn.bd2.pmang.cloud/ServerData/<platform>/HD/<version>/<bundle name>` and check its size and MD5 against `file.json`.

ReDustX is written for the Android build (`<platform>` = `Android`). For the PC standalone build we followed the same steps with `<platform>` = `StandaloneWindows64` and the PC market's version (2026-12-31: version folder `20261231142005`; all 106 bundles matched `file.json` by MD5). The player is tuned for the standalone build: it plays the `_v3` motion variants and the Japanese `_R18` voice bank.

## 3. Which bundles Gluring needs (2026-12-31)

Search the catalog (`tools/catalog_lookup.py <catalog_alpha.json> <name>`) for:

| What | Bundle names contain |
| --- | --- |
| UI prefabs and atlas | `glulink…ui.prefab` (23), `glulinkgui` |
| Profile pictures, lip sync, motion events | `glulink_profile1` (pack 21000) |
| Visual-novel timelines | `novel_glulink_visualnovel_3303…` (61 prefabs) |
| Video-call Spine | `videocall_char003383_01–03`, `videocall_char003393_01–02`, `videocall_npc300701_01` |
| Visual-novel standing Spine | `cutscenes-character…char003303`, `…char003383`, `…char003393` and the NPC skeleton |
| Voice | `local_video003303` (video call; pick the `_jp_r18` one), `local_char003303` (visual novel) |
| Sound effects | `pack21000-sound_assets_all` |
| Lobby wallpapers and their thumbnails | `common-specialillust_1`, `common-lobbysettingthumb_1` (ids 357–375 static, 420 is the animated Spine one) |
| Backgrounds, faces, special illustrations | whatever `tools/out/asset-bundles.json` lists after `export_glulink_calls.py` |

Then continue with step 3 of [pipeline.md](pipeline.md).
