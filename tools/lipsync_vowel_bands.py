# Read-only check behind the Phoneme -> mouth_* mapping: mean spectrum per Phoneme value over the decoded JP_R18 voice
# (vgmstream WAVs, one per sample name). 1 is open (a), 3 has F2 > 2.5 kHz (i), 2 is e, 4 is o, 0 and 8 are near-silent.
# Usage: python3 -I tools/lipsync_vowel_bands.py <unpacked glulink_profile1 dir> <decoded voice dir>
import json,wave,numpy as np,collections
import sys
o=json.load(open(sys.argv[1]+'/objects.json'))
segs={}
for v in o.values():
  d=v['data']
  if d['m_Name'].startswith('LipSyncData') and d['m_Name'].endswith('_JP_R18'):
    for x in d['Datas']: segs[x['Key'].split('/')[-1]]=x['Segments']
S=collections.defaultdict(list);N=1024
for name,ss in segs.items():
  try: w=wave.open(f'{sys.argv[2]}/{name}.wav')
  except: continue
  sr=w.getframerate();x=np.frombuffer(w.readframes(w.getnframes()),dtype=np.int16).astype(float)/32768
  for i,s in enumerate(ss):
    a0=int(s['StartTime']*sr);a1=int(ss[i+1]['StartTime']*sr) if i+1<len(ss) else a0+int(.1*sr)
    if a1-a0<int(.04*sr): continue
    c=(a0+a1)//2;seg=x[c-N//2:c+N//2]
    if len(seg)<N or np.sqrt(np.mean(seg**2))<0.03: continue
    sp=np.abs(np.fft.rfft(seg*np.hanning(N)))**2;S[s['Phoneme']].append(sp/sp.sum())
f=np.fft.rfftfreq(N,1/24000)
bands=[(200,500),(500,800),(800,1200),(1200,1800),(1800,2500),(2500,3500),(3500,6000)]
print('ph  n   '+' '.join(f'{a}-{b}' for a,b in bands))
for p in sorted(S):
  m=np.mean(S[p],axis=0);print(p,len(S[p]),' '.join('%6.1f'%(10*np.log10(m[(f>=a)&(f<b)].sum())) for a,b in bands))
