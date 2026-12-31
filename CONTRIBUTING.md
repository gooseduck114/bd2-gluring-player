# 参与贡献 / Contributing

欢迎 issue 和 PR，尤其是：把 `public/gluring-media/` 的整理自动化、补全尚未确认的演出（视觉小说 `CharAction`、镜头、视频通话音效）、新的格鲁铃联系人。

请不要提交：
- 任何游戏内容（剧情文本、图片、Spine、语音、导出的 JSON），测试里也只引用必要的短句；
- 解密或绕过游戏文件保护的代码、密钥；
- 从游戏服务器或 CDN 批量下载的脚本。

Please don't submit game content (text, images, Spine, voice, exported JSON), decryption or protection-bypass code or keys, or scripts that download from the game's servers. Tests that need the real story must skip when `public/story/` is absent (see `src/gluring/testData.ts`).

提交前跑一下 `npm test && npm run build`。
