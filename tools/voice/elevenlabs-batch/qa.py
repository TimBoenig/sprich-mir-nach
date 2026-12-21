import json,glob,statistics,sys
m=json.load(open('/tmp/r/public/voice/manifest.json'))
flag=[];n=0
for f in sorted(glob.glob('/tmp/plan/[de][en]_*.json')):
    b=json.load(open(f)); lg=b['lang']
    rows=[(i,t,m[lg][i]['s']) for i,t in zip(b['ids'],b['texts']) if i in m.get(lg,{})]
    if not rows: continue
    n+=len(rows)
    rates=[len(t)/s for i,t,s in rows if len(t)>=40]
    med=statistics.median(rates) if rates else 14
    for i,t,s in rows:
        r=len(t)/s
        # kurze Zeilen: absolute Grenzen, lange: relativ zum Median der Charge
        if (len(t)>=40 and (r>med*1.45 or r<med*0.6)) or (len(t)<40 and (r>med*2.2 or (len(t)>12 and r<med*0.4))):
            flag.append((lg,i,b['speaker'],round(s,2),len(t),round(r/med,2)))
for x in flag: print(*x)
print(n,'geprüft',len(flag),'auffällig')
json.dump(flag,open('/tmp/work/flag.json','w'))
