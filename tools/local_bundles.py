"""Copy bundles the PC standalone client already has on disk, checked against file.json (read-only input).

The client keeps downloaded (Remote) bundles in Unity's Caching folder, one raw UnityFS file per bundle at
<cache root>/<bundleName>/<hash>/__data; bundleName, hash and the MD5 (fileHash) come from file.json.
The cache roots are listed in the PlayerPrefs value StandaloneCachingPathList
(registry HKCU\\Software\\Gamfs\\BrownDust II on Windows).
<version>.tied.dat in the install folder is only the launcher's client package: a deflate ZIP holding one
<version>.tied, which is a stored ZIP of the install folder (exe, DLLs, StreamingAssets/aa with the few Local bundles).

Usage:
  python3 -I tools/local_bundles.py roots
  python3 -I tools/local_bundles.py cache <file.json> <out dir> <name substring> [...] [--root <cache root>]
  python3 -I tools/local_bundles.py tied <version.tied.dat> <out dir> [--keep-tied]
cache: without --root, every root from the registry is tried. Bundles are written as <readableName with / -> __>.bundle.
tied: prints the inner CRC32 (the launcher's tied_crc) and checks each .bundle against file.json when it sits next to
      the output as file.json, or is given with --file-json.
"""
import hashlib, json, os, sys, zipfile, zlib


def registry_roots():
    try:
        import winreg
    except ImportError:
        return []
    roots = []
    try:
        key = winreg.OpenKey(winreg.HKEY_CURRENT_USER, r'Software\Gamfs\BrownDust II')
    except OSError:
        return []
    i = 0
    while True:
        try:
            name, value, _ = winreg.EnumValue(key, i)
        except OSError:
            break
        i += 1
        if name.startswith('StandaloneCachingPathList'):
            text = value.decode('utf-8').rstrip('\0') if isinstance(value, bytes) else str(value)
            roots += [r for r in json.loads(text) if r not in roots]
    return roots


def bundles(file_json):
    return json.load(open(file_json, encoding='utf-8'))['bundles']


def md5(path):
    h = hashlib.md5()
    with open(path, 'rb') as f:
        for b in iter(lambda: f.read(1 << 22), b''):
            h.update(b)
    return h.hexdigest().upper()


def cache(file_json, out, names, roots):
    roots = roots or registry_roots()
    if not roots:
        sys.exit('no cache root: pass --root <folder>')
    os.makedirs(out, exist_ok=True)
    copied = missing = bad = 0
    for b in bundles(file_json):
        if b['bundleType'] != 'Remote' or not any(n.lower() in b['readableName'].lower() for n in names):
            continue
        src = next((p for p in (os.path.join(r, b['bundleName'], b['hash'], '__data') for r in roots)
                    if os.path.exists(p)), None)
        if not src:
            missing += 1; print('MISS', b['readableName']); continue
        if os.path.getsize(src) != b['size'] or md5(src) != b['fileHash']:
            bad += 1; print('BAD ', b['readableName']); continue
        dst = os.path.join(out, b['readableName'].replace('/', '__') + '.bundle')
        with open(src, 'rb') as f, open(dst, 'wb') as o:
            for chunk in iter(lambda: f.read(1 << 22), b''):
                o.write(chunk)
        copied += 1
    print(f'copied {copied}, missing {missing} (download these), md5 mismatch {bad}')


def tied(dat, out, keep, file_json):
    os.makedirs(out, exist_ok=True)
    outer = zipfile.ZipFile(dat)
    entry = outer.infolist()[0]
    inner_path = os.path.join(out, entry.filename)
    crc = 0
    with outer.open(entry) as f, open(inner_path, 'wb') as o:
        for b in iter(lambda: f.read(1 << 24), b''):
            crc = zlib.crc32(b, crc); o.write(b)
    print(f'{entry.filename}: {entry.file_size} bytes, CRC32 {crc:08X}')
    by_name = {b['readableName']: b for b in bundles(file_json)} if file_json else {}
    with zipfile.ZipFile(inner_path) as inner:
        for i in inner.infolist():
            if i.is_dir():
                continue
            dst = os.path.join(out, 'files', i.filename)
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            data = inner.read(i)
            open(dst, 'wb').write(data)
            if i.filename.endswith('.bundle') and by_name:
                b = by_name.get(os.path.basename(i.filename)[:-len('.bundle')])
                ok = b and hashlib.md5(data).hexdigest().upper() == b['fileHash']
                print('OK  ' if ok else 'DIFF', i.filename)
    if not keep:
        os.remove(inner_path)


def main():
    args = sys.argv[1:]
    def opt(flag, has_value=True):
        if flag not in args:
            return None
        k = args.index(flag)
        v = args[k + 1] if has_value else True
        del args[k:k + (2 if has_value else 1)]
        return v
    root, keep, fj = opt('--root'), opt('--keep-tied', False), opt('--file-json')
    if not args:
        sys.exit(__doc__)
    cmd = args[0]
    if cmd == 'roots':
        print('\n'.join(registry_roots()) or 'none found')
    elif cmd == 'cache' and len(args) >= 4:
        cache(args[1], args[2], args[3:], [root] if root else [])
    elif cmd == 'tied' and len(args) == 3:
        tied(args[1], args[2], keep, fj)
    else:
        sys.exit(__doc__)


if __name__ == '__main__':
    main()
