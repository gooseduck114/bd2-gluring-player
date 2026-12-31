"""Export the Glulink* design tables from the PC client's decrypted design cache, with field names.

Input : <cache dir>/sqlite/*.sqlite, the client's design-table cache as plain SQLite (not included; see README)
        tools/out/field-numbers.json (field_numbers.py: protobuf *FieldNumber constants in Assembly-CSharp)
Output: tools/out/design-decoded/Glulink*.json and tools/out/glulink-summary.json
Repeated fields come back as lists. Fields whose name ends in Id/Count/Type/Num/Index/Value/Flag/Lock are read as
packed varints ({"packed": [...]}); other bytes are text when they decode as UTF-8, else {"packed"} or {"hex"}.
Usage : python3 -I tools/export_glulink.py <cache dir>
"""
import json, re, sqlite3, sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import DEC, WORK, decode  # noqa: E402

CACHE = Path(sys.argv[1]) if len(sys.argv) > 1 else WORK / 'gamedata'
FIELDS = json.loads((WORK / 'field-numbers.json').read_text(encoding='utf8'))


def varints(b):
    out, cur, shift = [], 0, 0
    for byte in b:
        cur |= (byte & 0x7F) << shift
        shift += 7
        if not byte & 0x80:
            out.append(cur); cur, shift = 0, 0
    return out if shift == 0 else None


NUMERIC = re.compile(r'(Id|Ids|Count|Type|Num|Index|Value|Flag|Lock)$')


def value(v, name=''):
    """Decode a protobuf value. Length-delimited fields whose name looks numeric are read as packed varints first:
    a packed list can also be valid UTF-8 (SelectDialogTable.DialogTextId "Ä=" is 1000003)."""
    if not isinstance(v, bytes):
        return v
    if NUMERIC.search(name):
        packed = varints(v)
        if packed is not None:
            return {'packed': packed}
    try:
        s = v.decode('utf8')
        if s.isprintable():
            return s
    except UnicodeDecodeError:
        pass
    packed = varints(v)
    return {'packed': packed} if packed is not None else {'hex': v.hex()}


def main():
    out = DEC
    out.mkdir(parents=True, exist_ok=True)
    summary = {}
    for db_path in sorted((CACHE / 'sqlite').glob('*.sqlite')):
        db = sqlite3.connect(db_path.resolve().as_uri() + '?mode=ro', uri=True)
        for (table,) in db.execute("select name from sqlite_master where type='table' and name like 'Glulink%'"):
            names = FIELDS.get(table, {})
            rows = []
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
                rows.append(row)
            (out / f'{table}.json').write_text(json.dumps(rows, ensure_ascii=False, indent=1) + '\n', encoding='utf8')
            summary[table] = {'rows': len(rows), 'cacheFile': db_path.stem}
        db.close()
    nodes = json.loads((out / 'GlulinkNodeTable.json').read_text(encoding='utf8'))
    summary['nodes'] = {
        'ContentType': dict(Counter(str(n.get('ContentType')) for n in nodes)),
        'NodeType': dict(Counter(str(n.get('NodeType')) for n in nodes)),
        'TimeLineName': sorted({n['TimeLineName'] for n in nodes if n.get('TimeLineName')}),
        'GlulinkProfileId': dict(Counter(str(n.get('GlulinkProfileId')) for n in nodes)),
    }
    (WORK / 'glulink-summary.json').write_text(json.dumps(summary, ensure_ascii=False, indent=1) + '\n', encoding='utf8')
    print(json.dumps(summary, ensure_ascii=False)[:3000])


if __name__ == '__main__':
    main()
