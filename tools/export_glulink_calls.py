"""Export the call tables Glulink nodes point at, the speaker names of the visual-novel dialog, and where the
backgrounds and face illustrations live.

Node ContentType 1 (video call) -> VideoCallDialogTable.GroupId; 2 (voice call) and 4 (voice mail) ->
VoiceCallDialogTable.GroupId (enum values from the client, see docs/pipeline.md). VideoCallSpineDataTable is exported whole. Call and dialog tables live in the shared
database 9F251C63…; their StoryTextId is looked up in the pack 21000 database first, then the shared one.
Output (tools/out/design-decoded/): VideoCallDialogTable.json, VoiceCallDialogTable.json,
VideoCallSpineDataTable.json, CallStoryText.json, VisualNovelNameText.json; asset-bundles.json maps every
background, face, special illustration and profile background name to its bundle (catalog_lookup.py).
Usage: python3 -I tools/export_glulink_calls.py <cache dir> <catalog_alpha.json>
"""
import json, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
CATALOG = Path(sys.argv.pop(2)) if len(sys.argv) > 2 else None  # before export_glulink reads argv[1]
from export_glulink_text import rows, ids, PACK, SHARED  # noqa: E402
import catalog_lookup  # noqa: E402

from common import DEC, WORK  # noqa: E402


def load(name):
    return json.loads((DEC / name).read_text(encoding='utf8'))


def write(name, data):
    (DEC / name).write_text(json.dumps(data, ensure_ascii=False, indent=1) + '\n', encoding='utf8')


def first(v):
    i = ids(v)
    return i[0] if i else None


def main():
    nodes = load('GlulinkNodeTable.json')
    want = {1: set(), 2: set(), 4: set()}
    for n in nodes:
        ct = first(n.get('ContentType'))
        if ct in want and first(n.get('ContentId')) is not None:
            want[ct].add(first(n.get('ContentId')))
    video = [r for r in rows(SHARED, 'VideoCallDialogTable') if first(r.get('GroupId')) in want[1]]
    voice = [r for r in rows(SHARED, 'VoiceCallDialogTable') if first(r.get('GroupId')) in want[2] | want[4]]
    spine = rows(SHARED, 'VideoCallSpineDataTable')
    write('VideoCallDialogTable.json', video)
    write('VoiceCallDialogTable.json', voice)
    write('VideoCallSpineDataTable.json', spine)

    pack_story = {r['Id']: r for r in rows(PACK, 'StoryTextTable')}
    shared_story = {r['Id']: r for r in rows(SHARED, 'StoryTextTable')}
    need = sorted({i for r in video + voice for i in ids(r.get('StoryTextId'))})
    text, missing = [], []
    for i in need:
        r = pack_story.get(i) or shared_story.get(i)
        (text.append(dict(r, _db='pack' if i in pack_story else 'shared')) if r else missing.append(i))
    write('CallStoryText.json', text)

    vn = load('VisualNovelDialogTable.json')
    names = {r['Id']: r for r in rows(SHARED, 'NameTextTable')}
    name_ids = sorted({i for r in vn for i in ids(r.get('NameTextId'))})
    write('VisualNovelNameText.json', [names[i] for i in name_ids if i in names])
    names_missing = [i for i in name_ids if i not in names]

    art = set()
    for r in vn:
        for f in ('BgIllust', 'FaceIllustName', 'SpecialIllust'):
            v = r.get(f)
            for x in (v if isinstance(v, list) else [v]):
                if isinstance(x, str) and x not in ('', '0'):
                    art.add(x)
    art |= {r['BgIllustName'] for r in load('GlulinkProfileTable.json') if r.get('BgIllustName')}
    lookup = catalog_lookup.index(CATALOG)
    found = {a: lookup.get(a.lower(), []) for a in sorted(art)}
    bundles = sorted({b for v in found.values() for b in v})
    (WORK / 'asset-bundles.json').write_text(json.dumps({'assets': found, 'bundles': bundles,
                                                         'notFound': [a for a, v in found.items() if not v]},
                                                        ensure_ascii=False, indent=1) + '\n', encoding='utf8')
    report = {'videoGroups': sorted(want[1]), 'voiceGroups': sorted(want[2] | want[4]), 'videoRows': len(video),
              'voiceRows': len(voice), 'spineRows': len(spine), 'callText': len(text), 'callTextMissing': missing,
              'names': len(name_ids), 'namesMissing': names_missing, 'artNames': len(art), 'artBundles': bundles,
              'artNotFound': [a for a, v in found.items() if not v]}
    print(json.dumps(report, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
