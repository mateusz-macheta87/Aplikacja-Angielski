import json, subprocess, os, sys
sys.path.insert(0,'.')
import split
B=json.load(open('batches.json'))
os.makedirs('clips',exist_ok=True)
items=[]  # (key, src, a, b)
for b in B[:9]:
    segs,_=split.segments(f"b{b['i']}.mp3", len(b['keys']))
    assert segs
    for k,(a,e) in zip(b['keys'],segs): items.append((k,f"b{b['i']}.mp3",a,e))
W=json.load(open('extras_words.json'))
for i,(k,(a,e)) in enumerate(zip(B[9]['keys'],W)):
    nxt=W[i+1][0] if i+1<len(W) else e+0.3
    items.append((k,'b9.mp3',max(0,a-0.05),min(nxt-0.04,e+0.18)))
# Numbers spoken by the interactive dot array + "Kliknij Graj dalej!" (cut at
# silences between words confirmed by a speech-to-text pass).
X=json.load(open('extra_cuts.json'))
for k,(a,e) in X['numbers']: items.append((k,'b11.mp3',a,e))
items.append(('greet:go','b10.mp3',*X['greet:go']))
# Products up to 65, question-type instructions, numbers 54–64 and the word
# problems (batches65.json, cut at silences between sentences).
for b in json.load(open('batches65.json')):
    segs,_=split.segments(f"{b['name']}.mp3", len(b['items']))
    assert segs, b['name']
    for it,(a,e) in zip(b['items'],segs): items.append((it['key'],f"{b['name']}.mp3",a,e))
GAP=0.12
sr=44100
files=[]
for idx,(k,src,a,e) in enumerate(items):
    out=f'clips/{idx:03d}.wav'
    subprocess.run(['ffmpeg','-y','-loglevel','error','-ss',f'{a:.3f}','-to',f'{e:.3f}','-i',src,'-ac','1','-ar',str(sr),
      '-af','afade=t=in:d=0.015,areverse,afade=t=in:d=0.03,areverse,apad=pad_dur=%.2f'%GAP,out],check=True)
    files.append(out)
with open('list.txt','w') as f:
    for p in files: f.write(f"file '{p}'\n")
subprocess.run(['ffmpeg','-y','-loglevel','error','-f','concat','-safe','0','-i','list.txt','-c','copy','all.wav'],check=True)
# compute offsets from wav durations
sprite={}; t=0.0
for (k,_,_,_),p in zip(items,files):
    d=float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',p],capture_output=True,text=True).stdout)
    sprite[k]=[round(t,3), round(t+d-GAP,3)]; t+=d
subprocess.run(['ffmpeg','-y','-loglevel','error','-i','all.wav','-af','loudnorm=I=-16:TP=-1.5:LRA=11','-ar','44100','-ac','1','-b:a','48k','math_pl.mp3'],check=True)
json.dump(sprite,open('sprite.json','w'))
print(len(sprite),'clips, total',round(t,1),'s', os.path.getsize('math_pl.mp3')//1024,'KB')
