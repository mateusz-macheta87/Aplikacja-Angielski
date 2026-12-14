import json, re, subprocess, sys
def silences(path, d=0.22):
    out = subprocess.run(['ffmpeg','-hide_banner','-i',path,'-af',f'silencedetect=noise=-38dB:d={d}','-f','null','-'],capture_output=True,text=True).stderr
    st=[float(x) for x in re.findall(r'silence_start: ([\d.]+)',out)]
    en=[float(x) for x in re.findall(r'silence_end: ([\d.]+)',out)]
    dur=float(re.search(r'Duration: (\d+):(\d+):([\d.]+)',out).groups()[2]) + 60*int(re.search(r'Duration: (\d+):(\d+):',out).group(2))
    return st,en,dur
def segments(path, n, d=0.22):
    st,en,dur=silences(path,d)
    segs=[]; prev=0.0
    for a,b in zip(st,en):
        segs.append((prev,a)); prev=b
    if len(st)>len(en): segs.append((prev,st[-1]))
    else: segs.append((prev,dur))
    segs=[(a,b) for a,b in segs if b-a>0.15]
    if len(segs)!=n: return None, len(segs)
    return [(max(0,a-0.04), b+0.06) for a,b in segs], n
if __name__=='__main__':
    path,n=sys.argv[1],int(sys.argv[2])
    segs,c=segments(path,n)
    print(json.dumps({'ok':segs is not None,'gaps':c,'segs':segs}))
