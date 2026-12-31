"""Find which bundle holds an Addressables asset, from catalog_alpha.json (Unity Addressables 1.x JSON catalog).

Usage: python3 -I tools/catalog_lookup.py <catalog_alpha.json> <substring> [...]
Prints each matching internal id with the bundle(s) its entry depends on.
"""
import base64, json, struct, sys


def read_key(data, off):
    t = data[off]; off += 1
    if t in (0, 1):  # AsciiString / UnicodeString
        n = struct.unpack_from('<i', data, off)[0]
        s = data[off + 4: off + 4 + n]
        return s.decode('ascii' if t == 0 else 'utf-16-le')
    if t == 4:
        return struct.unpack_from('<i', data, off)[0]
    return f'<type {t}>'


def index(path):
    """Map each internal id without its extension and _<n> suffix variants, lower-cased, to its bundle names."""
    c = json.load(open(path, encoding='utf8'))
    ids = c['m_InternalIds']
    buckets = base64.b64decode(c['m_BucketDataString'])
    entries = base64.b64decode(c['m_EntryDataString'])
    nb = struct.unpack_from('<i', buckets, 0)[0]; off = 4
    bucket = []
    for _ in range(nb):
        koff, cnt = struct.unpack_from('<ii', buckets, off); off += 8
        bucket.append(struct.unpack_from(f'<{cnt}i', buckets, off)); off += 4 * cnt
    ne = struct.unpack_from('<i', entries, 0)[0]
    ent = [struct.unpack_from('<7i', entries, 4 + 28 * i) for i in range(ne)]
    out = {}
    for e in ent:
        iid = ids[e[0]]
        if '\\' in iid or e[2] < 0:
            continue
        deps = [ids[ent[x][0]].split('\\')[-1] for x in bucket[e[2]]]
        stem = iid.rsplit('.', 1)[0].lower()
        for k in {stem, stem.rsplit('_', 1)[0]}:
            for d in deps:
                if d not in out.setdefault(k, []):
                    out[k].append(d)
    return out


def main():
    c = json.load(open(sys.argv[1], encoding='utf8'))
    ids = c['m_InternalIds']
    keys = base64.b64decode(c['m_KeyDataString'])
    buckets = base64.b64decode(c['m_BucketDataString'])
    entries = base64.b64decode(c['m_EntryDataString'])
    nb = struct.unpack_from('<i', buckets, 0)[0]; off = 4
    bucket = []
    for _ in range(nb):
        koff, cnt = struct.unpack_from('<ii', buckets, off); off += 8
        ents = struct.unpack_from(f'<{cnt}i', buckets, off); off += 4 * cnt
        bucket.append((koff, ents))
    ne = struct.unpack_from('<i', entries, 0)[0]
    ent = [struct.unpack_from('<7i', entries, 4 + 28 * i) for i in range(ne)]
    for q in sys.argv[2:]:
        for ei, e in enumerate(ent):
            iid = ids[e[0]]
            if q.lower() not in iid.lower():
                continue
            deps = []
            if e[2] >= 0:
                deps = [ids[ent[x][0]].split('\\')[-1] for x in bucket[e[2]][1]]
            print(iid, '->', deps)


if __name__ == '__main__':
    main()
