#!/usr/bin/env python3
# usage: split.py <batch.json> <downloaded.mp3>  -> schneidet nach Zeilen, Tonband-Klang, schreibt public/voice/<lang>/<id>.mp3 und manifest
import json,sys,subprocess,re,os,hashlib
R=os.environ.get('REPO','/tmp/r')
b=json.load(open(sys.argv[1])); mp3=sys.argv[2]
n=len(b['ids']); sp=b['speaker']; lang=b['lang']
dur=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',mp3]))
def sil(db,d):
    o=subprocess.run(['ffmpeg','-i',mp3,'-af',f'silencedetect=noise={db}dB:d={d}','-f','null','-'],capture_output=True,text=True).stderr
    s=[float(x) for x in re.findall(r'silence_start: ([\d.]+)',o)]; e=[float(x) for x in re.findall(r'silence_end: ([\d.]+)',o)]
    return [(a,c) for a,c in zip(s,e) if a>0.3 and c<dur-0.05]
def pick(ss):
    # DP: n-1 Trenner, die zu den erwarteten Positionen (nach Zeichenzahl) passen und lang sind
    L=[len(t)+8 for t in b['texts']]; tot=sum(L); acc=0; exp=[]
    for x in L[:-1]: acc+=x; exp.append(dur*acc/tot)
    c=[((a+e)/2,e-a) for a,e in ss]; m=len(c); K=n-1
    INF=1e18; cost=[[INF]*m for _ in range(K)]; prv=[[-1]*m for _ in range(K)]
    for k in range(K):
        for j in range(m):
            w=abs(c[j][0]-exp[k])/dur*80-min(c[j][1],2.5)*1.0
            if k==0: cost[k][j]=w
            else:
                for i in range(j):
                    if cost[k-1][i]<INF and cost[k-1][i]+w<cost[k][j]: cost[k][j]=cost[k-1][i]+w; prv[k][j]=i
    j=min(range(m),key=lambda j:cost[K-1][j]); out=[]
    for k in range(K-1,-1,-1): out.append(c[j][0]); j=prv[k][j]
    return sorted(out)
cuts=[0]
wf='/tmp/work/words/'+os.path.basename(sys.argv[1])
ws=None
if os.path.exists(wf):
    W=[w for w in json.load(open(wf)) if not (w['text'].startswith('[') or w['text'].endswith(']'))]
    cnt=[len(t.split()) for t in b['texts']]
    if sum(cnt)==len(W):
        ws=[];k=0
        for c in cnt:
            ws.append((W[k]['start'],W[k+c-1]['end'])); k+=c
    else: print('Wortzahl passt nicht',sum(cnt),len(W),file=sys.stderr)
if 'cuts' in b: cuts+=b['cuts']  # Schnittstellen von Hand (s)
elif ws and n>1:
    cuts+=[(ws[i][1]+ws[i+1][0])/2 for i in range(n-1)]
elif n>1:
    ss=sil(-38,0.3)
    sel=None
    for T in (1.2,1.1,1.0,0.9,0.8,0.7,0.6,0.5,0.4):
        c=[x for x in ss if x[1]-x[0]>=T]
        if len(c)>=n-1: sel=c; break
    if sel is None: sys.exit(f'FEHLER {sys.argv[1]}: nur {len(ss)} Pausen, erwartet {n-1}')
    cuts+=sel and (pick(sel) if len(sel)>n-1 else [(a+e)/2 for a,e in sel])
    print('T',T,'Kandidaten',len(sel),file=sys.stderr)
cuts.append(dur)
TAPE={'JUNA':(6000,0.012,0.02),'FALSCHE_JUNA':(6000,0.012,0.02),'HAUS':(4500,0.03,0.03),'FILM':(4800,0.03,0.05),'RADIO':(4800,0.03,0.05),'MORGENROTH':(5000,0.035,0.06),'VORGAENGER':(5000,0.035,0.06),'NACHHALL':(5500,0.02,0.03),'ANDENKEN':(5500,0.02,0.03)}
lp,hiss,wow=TAPE[sp]
os.makedirs(f'{R}/public/voice/{lang}',exist_ok=True)
mf=f'{R}/public/voice/manifest.json'
man=json.load(open(mf)) if os.path.exists(mf) else {}
man.setdefault(lang,{})
vj=json.load(open(f'{R}/tools/voice/voices.json'))
for i,(id_,t) in enumerate(zip(b['ids'],b['texts'])):
    a,c=cuts[i],cuts[i+1]
    # Stille an den Rändern abschneiden
    out=f'{R}/public/voice/{lang}/{id_}.mp3'
    flt=f'highpass=f=140,lowpass=f={lp},silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,vibrato=f=0.7:d={wow},acrusher=bits=12:mix=0.25:mode=lin,acompressor=threshold=0.15:ratio=3,volume=1.1'
    cmd=['ffmpeg','-loglevel','error','-y','-ss',str(a),'-t',str(c-a),'-i',mp3,'-f','lavfi','-i',f'anoisesrc=c=pink:r=44100:a={hiss}','-filter_complex',f'[0:a]{flt}[v];[1:a]lowpass=f=5000,highpass=f=200[n];[v][n]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.9','-ac','1','-c:a','libmp3lame','-q:a','4',out]
    subprocess.run(cmd,check=True)
    s=round(float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',out])),2)
    style=(vj.get(sp,{}).get('openai',{}).get('style','')).split(' | ')
    st=style[0] if lang=='de' else (style[1] if len(style)>1 else style[0])
    h=hashlib.sha1(f'elevenlabs|{sp}|{st}|{t}'.encode()).hexdigest()[:10]
    man[lang][id_]={'s':s,'h':h}
    print(lang,id_,s)
json.dump(man,open(mf,'w'))
