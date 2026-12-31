"""Build the Gluring player's story JSON from the decoded Glulink design tables.

Input : tools/out/design-decoded/Glulink*.json  (export_glulink.py, export_glulink_text.py, export_glulink_calls.py)
        optional tools/out/design-decoded/text/{StoryTextTable,QuestTextTable,LocalTextTable}.json
          ({"<id>": {"ko": .., "zh-Hans": .., "en": .., "ja": .., "zh-Hant": ..}}; ids repeat across tables, so each file is looked up separately)
Output: public/story/glulink-3303.json
Usage : python3 -I tools/build_story.py

Content types (EContentType constants in Assembly-CSharp): 1 video call -> VideoCallDialogTable.groupId,
  2 voice call / 4 voice message -> VoiceCallDialogTable.groupId, 3 visual novel -> TimeLineName,
  5 text messages -> GlulinkMessageTable.groupId.
Node type 3 = start, 2 = route ending, 1 = normal; a type-1 node with no next node is a bad end.
"""
import json, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import DEC, ROOT, STORY  # noqa: E402
OUT = STORY / 'glulink-3303.json'

CONTENT = {1: 'videocall', 2: 'call', 3: 'novel', 4: 'voicemail', 5: 'chat'}


def table(name):
    return json.loads((DEC / f'{name}.json').read_text(encoding='utf8'))


def ids(v):
    """Repeated id fields. export_glulink.py writes packed varints whose bytes happen to be printable UTF-8 as strings
    (NextNodeId "!" = 33, DialogTextId "Ä=" = 1000003), so turn those back into bytes and read the varints."""
    if v is None:
        return []
    if isinstance(v, dict):
        return v.get('packed') or []
    if isinstance(v, str):
        out, cur, shift = [], 0, 0
        for byte in v.encode('utf8'):
            cur |= (byte & 0x7F) << shift
            shift += 7
            if not byte & 0x80:
                out.append(cur); cur, shift = 0, 0
        return out
    if isinstance(v, list):
        return [x for item in v for x in ids(item)]
    return [v]


TEXT_TABLES = ('StoryTextTable', 'QuestTextTable', 'LocalTextTable')  # plus CallStoryText and names, see load_text
LANG = {'Text': 'ko', 'TextCn': 'zh-Hans', 'TextEn': 'en', 'TextJp': 'ja', 'TextTw': 'zh-Hant'}
# Speaker names used by the visual-novel rows; NameTextId 100331 is Nebris (her face sprites are illust_face0033xx).
KNOWN_NAMES = {100331: {'zh-Hans': '内布利斯', 'ko': '네브리스', 'ja': 'ネブリス', 'en': 'Nebris', 'zh-Hant': '內布利斯'}}


def load_text():
    """Text rows exported by export_glulink_text.py from the pack 21000 database; Shared<Table>.json holds ids only the
    shared database has. Ids repeat across databases with different text, so pack rows win and each table stays separate."""
    texts = {}
    for name in TEXT_TABLES:
        merged = {}
        for path in (DEC / f'Shared{name}.json', DEC / f'{name}.json'):
            if path.exists():
                for row in json.loads(path.read_text(encoding='utf8')):
                    merged[str(row['Id'])] = {LANG[k]: v.replace('\\n', '\n') for k, v in row.items() if k in LANG and isinstance(v, str) and v}
        texts[name] = merged
    def rows_of(*files):
        out = {}
        for f in files:
            path = DEC / f
            for row in json.loads(path.read_text(encoding='utf8')) if path.exists() else []:
                out[str(row['Id'])] = {LANG[k]: v.replace('\\n', '\n') for k, v in row.items() if k in LANG and isinstance(v, str) and v}
        return out
    names = rows_of('SharedNameTextTable.json', 'VisualNovelNameText.json')
    # Call dialogue text (VideoCall/VoiceCallDialogTable.StoryTextId) from export_glulink_calls.py.
    texts['CallStoryText'] = rows_of('CallStoryText.json')
    names.update({str(k): v for k, v in KNOWN_NAMES.items() if str(k) not in names})
    texts['NameTextTable'] = names
    return texts


def main():
    texts = load_text()
    used = set()

    found = set()

    def text(table_name):
        def lookup(i):
            if not i:
                return None
            key = f'{table_name}:{i}'
            used.add(key)
            row = texts[table_name].get(str(i), {})
            if row:
                found.add(key)
            return {'id': i, **row}
        return lookup
    story_t, quest_t, local_t, name_t = text('StoryTextTable'), text('QuestTextTable'), text('LocalTextTable'), text('NameTextTable')
    call_t = text('CallStoryText')
    calls = {}
    for name in ('VideoCallDialogTable', 'VoiceCallDialogTable'):
        path = DEC / f'{name}.json'
        for row in json.loads(path.read_text(encoding='utf8')) if path.exists() else []:
            calls.setdefault((name, row['GroupId']), []).append(row)
    # VideoCallSpineDataTable group = the call row's CostumeDesignId; 5000001 is Veila (videocall_npc300701_01).
    CALL_SPEAKER = {5000001: 'veila'}
    # costumeDesignId -> Spine (CostumeDesignTable field 10; the two 3393 sets are swapped, see glulink-client-classes.md).
    CALL_SPINE = {5000001: 'videocall_npc300701_01', 3383001: 'videocall_char003383_01', 3383002: 'videocall_char003383_02',
                  3383003: 'videocall_char003383_03', 3393001: 'videocall_char003393_02', 3393002: 'videocall_char003393_01'}
    variants = {(r['GroupId'], r['MotionAnimationName']) for r in table('VideoCallSpineDataTable') if r.get('IsResourceVariantEnabled')}

    def reply_branch(row, options):
        """In-story replies (SelectDialog with 2+ options) cover a block of rows sharing the SelectDialogId.
        The row whose text is the first option is where the choice shows; every later row of the block belongs to
        the option whose text id is the last one at or below the row's own text id (option k's lines follow its
        option text in StoryText order). An option with no rows goes straight on to the shared lines."""
        text = row.get('StoryTextId')
        if text == options[0]:
            return 'choice'
        return max(i for i, o in enumerate(options) if o <= text) if text and text > options[0] else 'choice'

    def call_steps(table_name, group, branch_texts=()):
        steps = []
        for r in sorted(calls.get((table_name, group), []), key=lambda r: r['Id']):
            options = dialog_options.get(r.get('SelectDialogId'), [])
            if r.get('Type') == 1 or options:
                if set(options) & set(branch_texts):
                    continue
                if len(options) > 1 and reply_branch(r, options) == 'choice':
                    steps.append({'type': 'line', 'kind': 'player', 'id': r['Id'], 'replies': [story_t(o) for o in options]})
                    continue
                if len(options) <= 1:
                    steps.append({'type': 'line', 'kind': 'player', 'id': r['Id'], 'text': call_t(r.get('StoryTextId'))})
                    continue
            step = {'type': 'line', 'kind': 'char', 'id': r['Id'], 'text': call_t(r.get('StoryTextId')),
                    'speaker': CALL_SPEAKER.get(r.get('CostumeDesignId'), 'nebris'), 'costume': r.get('CostumeDesignId'),
                    'voice': r.get('VoiceResourceName'), 'bank': r.get('SoundBankName'),
                    'motion': r.get('CharMotion'), 'motionLoop': r.get('CharMotionLoop'), 'spine': CALL_SPINE.get(r.get('CostumeDesignId'))}
            # GetGluLinkVersionPostFix: the standalone build appends _v3 to motions flagged IsResourceVariantEnabled.
            if (r.get('CostumeDesignId'), r.get('CharMotion')) in variants:
                step['variant'] = True
            if len(options) > 1:
                step['branch'] = reply_branch(r, options)
            steps.append({k: v for k, v in step.items() if v not in (None, [], '')})
        return steps
    novel = {}
    for row in json.loads((DEC / 'VisualNovelDialogTable.json').read_text(encoding='utf8')):
        novel.setdefault(row['GroupId'], []).append(row)
    dialog_options = {r['Id']: ids(r['DialogTextId']) for r in json.loads((DEC / 'SelectDialogTable.json').read_text(encoding='utf8'))}

    def novel_steps(group, branch_texts=()):
        steps, illust = [], None
        for r in sorted(novel.get(group, []), key=lambda r: r['Id']):
            kind = r.get('Type')
            # Type 5 shows a full-screen SpecialIllust and type 6 takes it away; lines in between are spoken over it.
            if kind in (5, 6):
                illust = r.get('SpecialIllust') if kind == 5 else None
                if not r.get('StoryTextId'):
                    continue
            # Type: none = named character line, 1 narration, 3 NPC line, 4 protagonist (thought or reply), 5/6 stage effects.
            step = {'type': 'line', 'kind': {None: 'char', 1: 'narration', 3: 'npc', 4: 'player'}.get(kind, f'type{kind}'),
                    'text': story_t(r.get('StoryTextId')), 'name': name_t(r.get('NameTextId')),
                    'face': r.get('FaceIllustName'), 'bg': r.get('BgIllust'), 'voice': r.get('VoiceResourceName'),
                    'charFace': r.get('CharFace'), 'costumes': ids(r.get('CostumeDesignId')), 'actions': ids(r.get('CharAction')), 'talk': r.get('TalkCharNum') if (r.get('TalkCharNum') or 0) < 6 else None, 'id': r['Id']}
            if illust:
                step['illust'] = illust
            options = dialog_options.get(r.get('SelectDialogId'), [])
            if set(options) & set(branch_texts):
                continue  # the node's branch choice itself, added from GlulinkSelectTable below
            if len(options) > 1:
                # In-story replies: the choice shows at the block's first row; later rows play only for their option.
                branch = reply_branch(r, options)
                if branch == 'choice':
                    step['replies'] = [story_t(o) for o in options]
                else:
                    step['branch'] = branch
            steps.append({k: v for k, v in step.items() if v not in (None, [], '')})
        return steps

    nodes = {n['Id']: n for n in table('GlulinkNodeTable')}
    selects = {s['SelectDialogTextId']: s for s in table('GlulinkSelectTable')}
    groups = {}
    for m in table('GlulinkMessageTable'):
        groups.setdefault(m['GroupId'], []).append(m)
    sns = table('GlulinkSnsTable')
    pictures = table('GlulinkProfilePictureTable')
    label = {i: n['NodeLabelText'] for i, n in nodes.items()}

    scenes = []
    for i, n in nodes.items():
        kind = CONTENT.get(n.get('ContentType'), 'unknown')
        nxt = ids(n.get('NextNodeId'))
        cid = n.get('ContentId')
        scene = {'id': label[i], 'node': i, 'mode': kind, 'contentId': cid,
                 'title': quest_t(n.get('TitleQuestTextId')), 'synopsis': quest_t(n.get('SkipQuestTextId')), 'steps': []}
        if kind == 'novel':
            scene['timeline'] = n.get('TimeLineName')
            scene['steps'] = novel_steps(cid, [nodes[x].get('UnlockSelectDialogTextId') for x in nxt])
        if kind == 'videocall':
            scene['steps'] = call_steps('VideoCallDialogTable', cid, [nodes[x].get('UnlockSelectDialogTextId') for x in nxt])
        if kind in ('call', 'voicemail'):
            scene['steps'] = call_steps('VoiceCallDialogTable', cid, [nodes[x].get('UnlockSelectDialogTextId') for x in nxt])
        if kind == 'chat':
            scene['steps'] = [{'type': 'msg', 'from': 'npc' if m['SpeakerType'] == 1 else 'player',
                               'text': story_t(ids(m['MessageStoryTextId'])[0])} for m in sorted(groups.get(cid, []), key=lambda m: m['Id'])]
        if n.get('RejectCallQuestTextId'):
            scene['rejectCall'] = [quest_t(x) for x in ids(n['RejectCallQuestTextId'])]
        rewards = list(zip(ids(n.get('RewardType')), ids(n.get('RewardId')), ids(n.get('RewardCount')) or [1] * 9))
        if rewards:
            scene['rewards'] = [{'type': a, 'id': b, 'count': c} for a, b, c in rewards]
        if n.get('UnlockNodeId'):
            scene['unlockScenes'] = [label[x] for x in ids(n['UnlockNodeId'])]
        if len(nxt) > 1:
            options = []
            for x in nxt:
                sel = nodes[x].get('UnlockSelectDialogTextId')
                row = selects.get(sel, {})
                option = {'id': label[x], 'label': story_t(sel), 'next': label[x]}
                unlock_type, unlock_id = ids(row.get('UnlockType')), ids(row.get('UnlockId'))
                if row.get('ForceLock'):
                    option['forceLocked'] = True
                if unlock_type == [1]:
                    option['afterClear'] = True
                if unlock_type == [3]:
                    option['requiresSkin'] = unlock_id[0]
                if row.get('UnlockLocalTextId'):
                    option['lockText'] = local_t(row['UnlockLocalTextId'])
                options.append(option)
            scene['steps'].append({'type': 'choice', 'id': label[i], 'options': options})
        elif nxt:
            scene['next'] = label[nxt[0]]
        if n.get('NodeType') == 2 or (n.get('NodeType') == 1 and not nxt):
            ending = 'route' if n.get('NodeType') == 2 else 'bad'
            scene['steps'].append({'type': 'ending', 'kind': ending, 'id': label[i], 'title': quest_t(n.get('TitleQuestTextId'))})
            # A route ending can lead on (S17-1E -> E1) once the scenes in the next node's UnlockNodeId are seen.
            if nxt:
                scene['afterEnding'] = scene.pop('next')
        scene['sns'] = [{'id': s['Id'], 'image': s['ItemSpriteName'], 'text': quest_t(s.get('ContentQuestTextId')), 'writer': s.get('WriterType')}
                        for s in sns if s.get('TriggerNodeId') == i]
        scene['profilePictures'] = [{'id': p['Id'], 'sprite': p['SpriteName'], 'text': local_t(p.get('UnlockLocalTextId'))}
                                    for p in pictures if p.get('UnlockConditionType') == 2 and p.get('UnlockConditionValue') == i]
        scenes.append(scene)

    profile = table('GlulinkProfileTable')[0]
    npc = table('GlulinkNpcProfileTable')[0]
    story = {
        'id': 'glulink-3303', 'costume': profile['CostumeId'], 'visibleSkins': ids(profile.get('VisibleSkinId')),
        'voiceBank': profile.get('VoiceBankName'), 'background': profile.get('BgIllustName'),
        'npc': {'sprite': npc.get('SpriteName'), 'name': name_t(npc.get('ProfileNameTextId'))},
        'defaults': table('GlulinkDefaultTable')[0], 'start': label[min(i for i, n in nodes.items() if n.get('NodeType') == 3)],
        'collectibles': [{'id': c['Id'], 'sprite': c['ItemSpriteName'], 'name': local_t(c.get('ItemLocalTextId')),
                          'desc': local_t(c.get('ItemDescLocalTextId')), 'acquire': local_t(c.get('ItemAcquireLocalTextId'))} for c in table('GlulinkCollectionTable')],
        'ambience': table('GlulinkSoundEventTable'),
        'textCoverage': {'referenced': len(used), 'resolved': len(found), 'missing': sorted(used - found)[:50]},
        'scenes': scenes,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(story, ensure_ascii=False, indent=1) + '\n', encoding='utf8')
    print(f"{len(scenes)} scenes, text {story['textCoverage']['resolved']}/{story['textCoverage']['referenced']} -> {OUT.relative_to(ROOT)}")


if __name__ == '__main__':
    main()
