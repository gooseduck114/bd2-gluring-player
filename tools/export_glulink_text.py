"""Export the text and visual-novel tables of the Glulink pack database, with field names and every language column.

Glulink rows point at text in the pack 21000 design database (Data\\t file DF56459D…), not the shared one:
  GlulinkMessageTable.MessageStoryTextId, GlulinkSelectTable.SelectDialogTextId -> StoryTextTable
  GlulinkNodeTable Title/Skip/Profile/RejectCall QuestTextId, GlulinkSnsTable.ContentQuestTextId -> QuestTextTable
  Unlock*LocalTextId -> LocalTextTable
  Ids missing from the pack are looked up in the shared 9F251C63… database (RejectCallQuestTextId and the NPC name live there)
  and written to Shared<Table>.json
  Novel_Glulink_VisualNovel_3303xx timelines -> VisualNovelDialogTable (StoryTextId, NameTextId, SelectDialogId)
Which table a field points to is inferred from where its ids resolve; text-coverage.json lists any id that resolves nowhere.
Output: tools/out/design-decoded/{StoryText,QuestText,LocalText,SelectDialog,VisualNovelDialog,
        VisualNovelSoundEvent}Table.json and text-coverage.json
Usage : python3 -I tools/export_glulink_text.py <cache dir>
"""
import json, sqlite3, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from export_glulink import FIELDS, CACHE, value, decode  # noqa: E402
from common import DEC, WORK  # noqa: E402
PACK = 'DF56459DC3FCE90D426B34F26E30057E63FDD597'
SHARED = '9F251C63BC72551C681EE75D328FA090D56E444B'
TABLES = ['StoryTextTable', 'QuestTextTable', 'LocalTextTable', 'SelectDialogTable', 'VisualNovelDialogTable',
          'VisualNovelSoundEventTable']


def rows(db_name, table):
    path = next((CACHE / 'sqlite').glob(db_name[:8] + '*.sqlite'))
    db = sqlite3.connect(path.resolve().as_uri() + '?mode=ro', uri=True)
    names = FIELDS[table]
    out = []
    for blob, in db.execute(f'select ProtoBuf from "{table}" order by rowid'):
        row = {}
        for k, v in decode(blob):
            n = names.get(str(k), f'f{k}')
            v = value(v, n)
            if n in row:
                row[n] = row[n] if isinstance(row[n], list) else [row[n]]
                row[n].append(v)
            else:
                row[n] = v
        out.append(row)
    db.close()
    return out


def ids(v):
    if isinstance(v, dict) and 'packed' in v:
        return v['packed']
    if isinstance(v, list):
        return [i for x in v for i in ids(x)]
    return [v] if isinstance(v, int) else []


def main():
    dec = DEC
    tables = {t: rows(PACK, t) for t in TABLES}
    shared = {t: {r['Id']: r for r in rows(SHARED, t)} for t in ('LocalTextTable', 'QuestTextTable', 'NameTextTable')}
    for t, rs in tables.items():
        (dec / f'{t}.json').write_text(json.dumps(rs, ensure_ascii=False, indent=1) + '\n', encoding='utf8')
    by_id = {t: {r.get('Id'): r for r in rs} for t, rs in tables.items()}
    refs = {
        ('GlulinkMessageTable', 'MessageStoryTextId'): 'StoryTextTable',
        ('GlulinkSelectTable', 'SelectDialogTextId'): 'StoryTextTable',
        ('GlulinkNodeTable', 'TitleQuestTextId'): 'QuestTextTable',
        ('GlulinkNodeTable', 'SkipQuestTextId'): 'QuestTextTable',
        ('GlulinkNodeTable', 'ProfileQuestTextId'): 'QuestTextTable',
        ('GlulinkNodeTable', 'RejectCallQuestTextId'): 'QuestTextTable',
        ('GlulinkNodeTable', 'UnlockConditionLocalTextId'): 'LocalTextTable',
        ('GlulinkSnsTable', 'ContentQuestTextId'): 'QuestTextTable',
        ('GlulinkSelectTable', 'UnlockLocalTextId'): 'LocalTextTable',
        ('GlulinkProfileTable', 'UnlockLocalTextId'): 'LocalTextTable',
        ('GlulinkProfilePictureTable', 'UnlockLocalTextId'): 'LocalTextTable',
        ('GlulinkCollectionTable', 'ItemLocalTextId'): 'LocalTextTable',
        ('GlulinkCollectionTable', 'ItemDescLocalTextId'): 'LocalTextTable',
        ('GlulinkCollectionTable', 'ItemAcquireLocalTextId'): 'LocalTextTable',
        ('GlulinkNpcProfileTable', 'ProfileNameTextId'): 'QuestTextTable',
    }
    coverage = {}
    shared_used = {}
    for (src, field), target in refs.items():
        want = sorted({i for r in json.loads((dec / f'{src}.json').read_text(encoding='utf8')) for i in ids(r.get(field))})
        found, fallback, missing = [], [], []
        for i in want:
            if i in by_id[target]:
                found.append(i)
            elif any(i in shared[t] for t in (target, 'NameTextTable') if t in shared):
                t = next(t for t in (target, 'NameTextTable') if t in shared and i in shared[t])
                fallback.append(i); shared_used.setdefault(t, {})[i] = shared[t][i]
            else:
                missing.append(i)
        coverage[f'{src}.{field}'] = {'target': target, 'ids': len(want), 'inPack': len(found),
                                      'inShared': fallback, 'missing': missing}
    vn = tables['VisualNovelDialogTable']
    coverage['VisualNovelDialogTable'] = {'rows': len(vn), 'groups': sorted({r.get('GroupId') for r in vn if r.get('GroupId')}),
                                          'StoryTextId missing': sorted({i for r in vn for i in ids(r.get('StoryTextId'))} - set(by_id['StoryTextTable']))}
    for t, rs in shared_used.items():
        (dec / f'Shared{t}.json').write_text(json.dumps(sorted(rs.values(), key=lambda r: r['Id']),
                                              ensure_ascii=False, indent=1) + '\n', encoding='utf8')
    (WORK / 'text-coverage.json').write_text(json.dumps(coverage, ensure_ascii=False, indent=1) + '\n', encoding='utf8')
    print(json.dumps(coverage, ensure_ascii=False)[:4000])


if __name__ == '__main__':
    main()
