import json,glob,sys
want=sys.argv[2:]; lang=sys.argv[1]
for f in glob.glob(f'/tmp/plan/{lang}_*.json'):
    if 'fix_' in f: continue
    b=json.load(open(f))
    for i,t in zip(b['ids'],b['texts']):
        if i in want:
            json.dump({'lang':lang,'speaker':b['speaker'],'voice':b['voice'],'ids':[i],'texts':[t],'prompt':''},open(f'/tmp/plan/{lang}_fix_{i}.json','w'),ensure_ascii=False)
            print(f'{lang}_fix_{i}',b['speaker'],t)
