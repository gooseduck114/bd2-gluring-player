"""Unpack downloaded PC bundles (read-only input) into one folder per bundle.

Each folder gets: TextAssets as files (Spine .skel/.atlas, FMOD .bank), Texture2D as PNG, sprites.json (sprite rects
per texture), objects.json (typetree of every GameObject/Transform/MonoBehaviour, keyed by path id) and container.json.
Usage: python3 -I tools/unpack_bundles.py <bundle dir> <output dir> [name filter]
"""
import json, os, subprocess, sys
from pathlib import Path
import UnityPy

UnityPy.config.FALLBACK_UNITY_VERSION = '2022.3.62f2'
from UnityPy.helpers import TypeTreeHelper  # noqa: E402
TypeTreeHelper.read_typetree_boost = False  # the C typetree reader segfaults on these bundles (UnityPy 1.26.2)
KEEP = {'GameObject', 'Transform', 'RectTransform', 'MonoBehaviour', 'Animator', 'AnimationClip', 'PlayableDirector',
        'SpriteAtlas', 'CanvasRenderer'}


def safe(v):
    if isinstance(v, (bytes, bytearray)):
        return {'bytes': len(v)}
    if isinstance(v, dict):
        return {k: safe(x) for k, x in v.items()}
    if isinstance(v, list):
        return [safe(x) for x in v] if len(v) < 5000 else {'list': len(v)}
    return v


def unpack(bundle, out):
    out.mkdir(parents=True, exist_ok=True)
    env = UnityPy.load(str(bundle))
    sprites, objects, made = [], {}, []
    for obj in env.objects:
        t = obj.type.name
        try:
            if t == 'TextAsset':
                d = obj.read()
                name = d.m_Name
                data = d.m_Script.encode('utf-8', 'surrogateescape') if isinstance(d.m_Script, str) else bytes(d.m_Script)
                (out / name).write_bytes(data); made.append(name)
            elif t == 'Texture2D' and not os.environ.get('NO_TEX'):
                d = obj.read()
                d.image.save(out / f'{d.m_Name}.png'); made.append(d.m_Name + '.png')
            elif t == 'Sprite' and not os.environ.get('NO_TEX'):
                d = obj.read()
                r = d.m_Rect
                sprites.append({'name': d.m_Name, 'rect': [r.x, r.y, r.width, r.height],
                                'texture': d.m_RD.texture.read().m_Name if d.m_RD.texture else None})
            elif t in KEEP and not (os.environ.get('NO_TEX') and t == 'MonoBehaviour'):
                objects[str(obj.path_id)] = {'type': t, 'data': safe(obj.read_typetree())}
        except Exception as e:  # keep going: one unreadable object should not drop the bundle
            objects[str(obj.path_id)] = {'type': t, 'error': repr(e)[:200]}
    (out / 'container.json').write_text(json.dumps({k: v.path_id for k, v in env.container.items()}, indent=1))
    if sprites:
        (out / 'sprites.json').write_text(json.dumps(sprites, ensure_ascii=False, indent=1))
    if objects:
        (out / 'objects.json').write_text(json.dumps(objects, ensure_ascii=False))
    return made, len(sprites), len(objects)


def main():
    if sys.argv[1] == '--one':
        made, ns, no = unpack(Path(sys.argv[2]), Path(sys.argv[3]))
        print(f'{Path(sys.argv[3]).name}: {len(made)} files, {ns} sprites, {no} objects  {made[:6]}', flush=True)
        os._exit(0)  # UnityPy 1.26.2 can segfault while the interpreter shuts down, after all output is written
    src, dst = Path(sys.argv[1]), Path(sys.argv[2])
    filt = sys.argv[3] if len(sys.argv) > 3 else ''
    for b in sorted(src.glob('*.bundle')):
        if filt not in b.name or (dst / b.stem / 'container.json').exists():
            continue
        # one subprocess per bundle: a native crash in a texture decoder must not stop the batch
        for extra in ({}, {'NO_TEX': '1'}):
            r = subprocess.run([sys.executable, '-I', __file__, '--one', str(b), str(dst / b.stem)],
                               env={**os.environ, **extra}, capture_output=True, text=True)
            if r.returncode == 0:
                print(r.stdout.strip() + ('  (textures, sprites and MonoBehaviours skipped)' if extra else ''), flush=True)
                break
            print(f'{b.stem}: exit {r.returncode}{" without textures" if extra else ""}', flush=True)


if __name__ == '__main__':
    main()
