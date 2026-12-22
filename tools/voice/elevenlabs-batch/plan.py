import json,re,sys,hashlib,os
R='/tmp/r'
SPOKEN={'JUNA','FALSCHE_JUNA','HAUS','NACHHALL','MORGENROTH','ANDENKEN','RADIO','FILM','VORGAENGER'}
VOICE={'JUNA':'zHwm5wYQrRlWxgXQOtDx','FALSCHE_JUNA':'zHwm5wYQrRlWxgXQOtDx','HAUS':'HEfWDBH5OrDniL3K4Uhs','NACHHALL':'6VWbY11kSWeoqDOEZvHX','MORGENROTH':'cbJNBxd1lvwt7CnS9t6S','ANDENKEN':'ooyq8wpgcbIZ2J6SB39r','RADIO':'k2FUiNOoohABdWgpjelQ','FILM':'4XD0JSVXoULIJNGk9JAc','VORGAENGER':'0KRibdqlTIq8edMSym6r'}
def speakable(t):
    t=re.sub(r'\[[^\]]*\]',' ',t); t=re.sub(r'([.?!…])\s*/\s*',r'\1 ',t); t=re.sub(r'\s*/\s*',', ',t); t=re.sub(r'[*_~`]+','',t); return re.sub(r'\s+',' ',t).strip()
def tag(sp,i):
    a=i[:2]
    if i in ('A3_KEL_15','A3_SHW_13','A3_FLU_01','A4_FLU_02'): return '[panicked] [urgent] [out of breath]'
    if i=='A1_STI_V1': return '[whispers] [urgent]'
    if sp=='JUNA': return {'A1':'[softly]','A2':'[softly] [nervous]','A3':'[nervous] [softly]','A4':'[trembling voice]'}.get(a,'[softly]')
    if sp=='FALSCHE_JUNA': return '[warmly] [softly]'
    if sp=='HAUS': return '[flatly]'
    if sp=='NACHHALL': return '[whispers]'
    if sp=='MORGENROTH': return '[tired] [raspy] [slowly]'
    if sp=='ANDENKEN': return '[flatly] [softly]'
    if sp=='RADIO': return '[cheerfully]'
    if sp=='FILM': return '[cheerfully]'
    if sp=='VORGAENGER':
        return '[whispers] [tired]' if not i.startswith('M416_6') else '[cheerfully] [softly]'
    return ''
SEP=' [long pause] [long pause] '
out=[]
for lang,src in (('de','docs/story-lines.json'),('en','docs/story-lines.en.json')):
    d=json.load(open(f'{R}/docs/story-lines.json'))['lines']
    en=json.load(open(f'{R}/docs/story-lines.en.json'))['lines']
    for l in d:
        if l['speaker'] not in SPOKEN: continue
        t=speakable(l['text'] if lang=='de' else en.get(l['id'],''))
        if not t or not re.search(r"\w",t) or re.search(r'\{\w+\}',t) or re.fullmatch(r'\(.*\)',t): continue
        out.append((lang,l['speaker'],l['id'],t))
by={}
for lang,sp,i,t in out: by.setdefault((lang,sp),[]).append((i,t))
tot=0;files=[]
for (lang,sp),ls in sorted(by.items()):
    cur=[];n=0;k=0
    def flush():
        global k,cur,n
        if not cur: return
        prompt=SEP.join(f"{tag(sp,i)} {t}" for i,t in cur)
        name=f'{lang}_{sp}_{k}'
        json.dump({'lang':lang,'speaker':sp,'voice':VOICE[sp],'ids':[i for i,_ in cur],'texts':[t for _,t in cur],'prompt':prompt},open(f'/tmp/plan/{name}.json','w'),ensure_ascii=False)
        files.append((name,len(cur),len(prompt))); k+=1; cur=[];n=0
    for i,t in ls:
        if n+len(t)>1500 or len(cur)>=25: flush()
        cur.append((i,t)); n+=len(t)+30
    flush()
print(len(out),'Zeilen',len(files),'Batches',sum(f[2] for f in files),'Zeichen')
for f in files: print(*f)
