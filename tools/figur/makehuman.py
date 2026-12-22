import numpy as np, gzip, json, re, os
class MH:
    def __init__(s, root):
        s.d=root+'/mpfb2/'; s.fu=root+'/faceunits01/targets/faceunits/'
        V=[];VT=[];F=[];FT=[];G=[];g=''
        for l in open(s.d+'3dobjs/base.obj'):
            if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
            elif l.startswith('vt '): VT.append([float(x) for x in l.split()[1:3]])
            elif l.startswith('g '): g=l.split()[1]
            elif l.startswith('f '):
                p=[q.split('/') for q in l.split()[1:]]
                F.append([int(q[0])-1 for q in p]); FT.append([int(q[1])-1 for q in p]); G.append(g)
        s.V=np.array(V);s.VT=np.array(VT);s.F=F;s.FT=FT;s.G=np.array(G)
        s.cache={}
    def t(s,path):
        if path not in s.cache:
            f=(gzip.open(s.d+'targets/'+path+'.target.gz','rt') if not path.startswith('fu:') else open(s.fu+path[3:]+'.target'))
            o=np.zeros_like(s.V)
            for l in f:
                if l[0]=='#' or not l.strip(): continue
                a=l.split(); o[int(a[0])]=[float(x) for x in a[1:4]]
            s.cache[path]=o
        return s.cache[path]
    def body(s,gender,age,muscle,weight,height=0,extra={},herkunft=(.6,.15,.25)):
        """gender 0 weiblich..1 maennlich, age 0 jung..1 alt, muscle/weight -1..1, height -1..1"""
        v=s.V.copy()
        def ax(x): # -1..1 -> min/average/max
            return {'min':max(0,-x),'average':1-abs(x),'max':max(0,x)}
        for gn,gw in (('female',1-gender),('male',gender)):
            for an,aw in (('young',1-age),('old',age)):
                if gw*aw<=0: continue
                for r in ('caucasian','african','asian'):
                    v+=s.t(f'macrodetails/{r}-{gn}-{an}')*gw*aw*dict(zip(('caucasian','african','asian'),herkunft))[r]
                for mn,mw in ax(muscle).items():
                    for wn,ww in ax(weight).items():
                        k=gw*aw*mw*ww
                        if k<=0: continue
                        b=f'universal-{gn}-{an}-{mn}muscle-{wn}weight'
                        v+=s.t('macrodetails/'+b)*k
                        if height: v+=s.t(f'macrodetails/height/{gn}-{an}-{mn}muscle-{wn}weight-{"max" if height>0 else "min"}height')*k*abs(height)
        for p,k in extra.items(): v+=s.t(p)*k
        return v
