"""Read-only: export Glulink video-call lip sync (LipSyncData_Glulink_VideoCall3303xx<suffix>) for the player.

Usage: python3 -I tools/export_lipsync.py <unpacked glulink_profile1 bundle dir> [suffix, default _JP_R18]
Writes public/story/lipsync-3303.json: {voiceSample: [[phoneme, startSeconds], ...]}.
The standalone build plays the JP R18 voice bank, so the _JP_R18 set matches the decoded voice.
"""
import json, sys
from pathlib import Path
src = Path(sys.argv[1])
suffix = sys.argv[2] if len(sys.argv) > 2 else '_JP_R18'
out = {}
for obj in json.loads((src / 'objects.json').read_text('utf8')).values():
    d = obj['data']; name = d.get('m_Name', '')
    if not (name.startswith('LipSyncData_Glulink_VideoCall') and name.endswith(suffix)) or name[len('LipSyncData_Glulink_VideoCall'):].count('_') != suffix.count('_'):
        continue
    for row in d['Datas']:
        out[row['Key'].rsplit('/', 1)[-1]] = [[s['Phoneme'], round(s['StartTime'], 3)] for s in row['Segments']]
dst = Path(__file__).resolve().parents[1] / 'public/story/lipsync-3303.json'
dst.parent.mkdir(parents=True, exist_ok=True)
dst.write_text(json.dumps(dict(sorted(out.items())), separators=(',', ':')) + '\n', encoding='utf8')
print(len(out), 'voice lines ->', dst)
