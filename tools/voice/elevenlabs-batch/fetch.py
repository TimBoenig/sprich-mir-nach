#!/usr/bin/env python3
# usage: fetch.py <tool-result.txt>  : lädt alle fertigen Generierungen, schneidet sie nach Plan
import json,sys,re,subprocess,os,urllib.request
txt=open(sys.argv[1]).read()
j=json.loads(txt[txt.index('{'):])
mp={l.split()[0]:l.split()[1] for l in open('/tmp/work/map.txt') if l.strip()}
done=set(open('/tmp/work/done.txt').read().split()) if os.path.exists('/tmp/work/done.txt') else set()
print('all_completed',j.get('all_completed'),'failures',j.get('has_failures'))
for l in j.get('generation_links',[]):
    u=l['download_url']; sid=re.search(r'content_generation/([^/]+)/',u).group(1)
    name=mp.get(sid)
    if not name: print('unbekannt',sid); continue
    if name in done: continue
    f=f'/tmp/dl/{name}.mp3'
    for m in j.get('media',[]):
        if sid in m.get('master_url','') or sid in m.get('url',''):
            os.makedirs('/tmp/work/words',exist_ok=True); json.dump(m.get('words',[]),open(f'/tmp/work/words/{name}.json','w'))
    subprocess.run(['curl','-s','-m','120','-o',f,u],check=True)
    r=subprocess.run(['python3','-I','/tmp/work/split.py',f'/tmp/plan/{name}.json',f],capture_output=True,text=True)
    if r.returncode: print('FEHLER',name,r.stderr[-300:]); continue
    print('OK',name,r.stderr.strip(),len(r.stdout.splitlines()),'Zeilen')
    open('/tmp/work/done.txt','a').write(name+'\n')
