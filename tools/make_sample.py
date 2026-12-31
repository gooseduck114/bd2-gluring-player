"""Write the bundled sample story (public/sample/) so the player runs without any game data.

Everything here is original placeholder content written for this repository: a short chat about a rainy café
evening with one choice, a route ending and a Bad End. It uses the same JSON format that build_story.py writes.
Usage: python3 -I tools/make_sample.py
"""
import json
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public/sample'
n = 0


def t(zh, ja, en):
    global n
    n += 1
    return {'id': 900000 + n, 'zh-Hans': zh, 'ja': ja, 'en': en}


def line(kind, zh, ja, en, **kw):
    return {'type': 'line', 'kind': kind, 'text': t(zh, ja, en), **kw}


def msg(frm, zh, ja, en):
    return {'type': 'msg', 'from': frm, 'text': t(zh, ja, en)}


def scene(sid, mode, title, synopsis, steps, **kw):
    return {'id': sid, 'node': 0, 'mode': mode, 'title': title, 'synopsis': synopsis, 'steps': steps,
            'sns': [], 'profilePictures': [], **kw}


veila = t('向导', 'ガイド', 'Guide')
scenes = [
    scene('A0', 'chat', t('下雨的傍晚', '雨の夕方', 'A Rainy Evening'), t('示例：手机聊天。', 'サンプル：チャット。', 'Sample: text chat.'), [
        msg('npc', '在吗？外面突然下大雨了…', 'いる？外、急に大雨になっちゃって…', 'You there? It just started pouring outside...'),
        msg('player', '在。你带伞了吗？', 'いるよ。傘は持ってる？', "I'm here. Did you bring an umbrella?"),
        msg('npc', '没有 (；´д｀) 我在街角的咖啡店躲雨。', 'ない (；´д｀) 角のカフェで雨宿りしてる。', "Nope (;´д`) I'm waiting it out at the corner café."),
    ], next='A1', sns=[]),
    scene('A1', 'novel', t('街角的咖啡店', '角のカフェ', 'The Corner Café'), t('示例：视觉小说与选择。', 'サンプル：ノベルと選択肢。', 'Sample: visual novel and a choice.'), [
        line('narration', '玻璃窗上全是雨痕，店里只剩下咖啡机的声音。', '窓ガラスは雨粒だらけで、店内にはコーヒーマシンの音だけが響く。', 'Rain streaks the windows; only the coffee machine hums inside.', id=1),
        line('char', '你真的来了！我还以为你会说“等雨停”。', '本当に来てくれたんだ！「止むまで待って」って言うと思ってた。', 'You actually came! I thought you\'d say "wait for it to stop."', name=t('小雨', 'コサメ', 'Kosame'), id=2),
        line('player', '（要怎么回答呢？）', '（どう答えよう？）', '(How should I answer?)', id=3),
        {'type': 'choice', 'id': 'A1', 'options': [
            {'id': 'B1', 'label': t('（把伞递给她）', '（傘を差し出す）', '(Hand her the umbrella)'), 'next': 'B1'},
            {'id': 'C1', 'label': t('（说自己只是路过）', '（通りがかっただけと言う）', "(Say you were just passing by)"), 'next': 'C1', 'afterClear': True},
        ]},
    ]),
    scene('B1', 'call', t('回家路上的电话', '帰り道の電話', 'A Call on the Way Home'), t('示例：语音通话。', 'サンプル：音声通話。', 'Sample: voice call.'), [
        line('char', '今天谢谢你。下次换我请你喝咖啡。', '今日はありがとう。次は私がコーヒーおごるね。', 'Thanks for today. Next time the coffee is on me.', speaker='veila', id=1),
        line('player', '那就说好了。', 'じゃあ約束ね。', "It's a promise, then.", id=2),
        {'type': 'ending', 'kind': 'happy', 'id': 'B1', 'title': t('雨停之后', '雨上がり', 'After the Rain')},
    ], rewards=[{'type': 75, 'id': 1, 'count': 1}]),
    scene('C1', 'chat', t('已读不回', '既読スルー', 'Left on Read'), t('示例：Bad End（通关后开放）。', 'サンプル：Bad End（クリア後解放）。', 'Sample: a bad end, opened after a clear.'), [
        msg('npc', '…这样啊。那我再等等吧。', '…そっか。じゃあもう少し待ってみる。', '...I see. I\'ll wait a little longer, then.'),
        {'type': 'ending', 'kind': 'bad', 'id': 'C1', 'title': t('没有带伞的人', '傘のない人', 'Without an Umbrella')},
    ]),
]
story = {
    'id': 'sample', 'costume': 0, 'visibleSkins': [], 'npc': {'name': veila}, 'defaults': {'DefaultProfilePictureId': 1},
    'start': 'A0', 'scenes': scenes,
    'collectibles': [{'id': 1, 'sprite': 'icon_glulink_collection_1', 'name': t('折叠伞', '折りたたみ傘', 'Folding Umbrella')}],
    'textCoverage': {'referenced': n, 'resolved': n},
}
OUT.mkdir(parents=True, exist_ok=True)
(OUT / 'sample-story.json').write_text(json.dumps(story, ensure_ascii=False, indent=1) + '\n', encoding='utf8')

# Plain placeholder images under the sprite names the player asks for.
media = OUT / 'media'
(media / 'ui').mkdir(parents=True, exist_ok=True)


def disc(name, label, hue):
    im = Image.new('RGBA', (128, 128), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse((4, 4, 124, 124), fill=hue)
    d.text((64, 64), label, fill=(255, 255, 255, 255), anchor='mm', font_size=40)
    im.save(media / f'{name}.png', optimize=True)


for i in range(1, 33):
    disc(f'icon_glulink_profile_illust_{i}', str(i), (90 + i * 4, 120, 200 - i * 3, 255))
disc('icon_glulink_npc_illust_1', 'G', (120, 170, 150, 255))
disc('icon_glulink_collection_1', 'U', (210, 140, 160, 255))
pat = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
ImageDraw.Draw(pat).ellipse((14, 14, 18, 18), fill=(255, 255, 255, 40))
pat.save(media / 'ui' / 'glulink_window_pattern.png')
print(len(scenes), 'scenes ->', OUT.relative_to(ROOT))
