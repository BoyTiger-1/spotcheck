import json
d=json.load(open('../app/public/data/CFTR.json'))
ACMG23=['c.1521_1523del','c.1624G>T','c.1652G>A','c.3846G>A','c.3909C>G','c.1657C>T','c.489+1G>T','c.1585-1G>A','c.350G>A',
'c.3484C>T','c.1040G>C','c.1364C>A','c.1519_1521del','c.3717+12191C>T','c.2657+5G>A','c.2988+1G>A','c.1766+1G>A','c.2052del',
'c.579+1G>T','c.948del','c.254G>A','c.1000C>T','c.1679G>C']
byc={v['c']:v for v in d['variants']}
miss=[c for c in ACMG23 if c not in byc]
print('ACMG-23 variants not found in gnomAD P/LP set:',miss)
POPS=['afr','amr','asj','eas','fin','mid','nfe','sas']
def pool(include_vvcc=False):
    return {p:sum(v['af'].get(p,0) for v in d['variants'] if include_vvcc or v['fl'] not in('tract','vvcc')) for p in POPS}
def det(panel,include_vvcc=False):
    P=pool(include_vvcc); out={}
    for p in POPS:
        num=sum(byc[c]['af'].get(p,0) for c in panel if c in byc and (include_vvcc or byc[c]['fl'] not in('tract','vvcc')))
        out[p]=num/P[p] if P[p] else 0
    return out
for name,panel in [('F508del only',['c.1521_1523del']),('ACMG-23',ACMG23)]:
    for inc in (False,True):
        r=det(panel,inc)
        print('%-13s vvcc=%d  '%(name,inc),' '.join('%s d=%.3f >=1:%.3f 2:%.3f'%(p,r[p],1-(1-r[p])**2,r[p]**2) for p in('nfe','afr','amr','eas','sas')))
obs={'F508del only':{'nfe':(87.5,47.0),'afr':(53.7,14.2),'amr':(66.1,24.4),'eas':(41.9,17.1)},
     'ACMG-23':{'nfe':(95.3,71.9),'afr':(73.4,31.6),'amr':(81.0,43.7),'eas':(56.2,25.3)}}
print('\nPredicted (gnomAD v4 allele pool) vs observed (CF Foundation Patient Registry 2020, McGarry 2023)')
print('panel        group  pred>=1  obs>=1   pred2   obs2')
for name,panel in [('F508del only',['c.1521_1523del']),('ACMG-23',ACMG23)]:
    r=det(panel)
    for p,(o1,o2) in obs[name].items():
        print('%-12s %-6s %6.1f%% %6.1f%% %6.1f%% %6.1f%%'%(name,p,100*(1-(1-r[p])**2),o1,100*r[p]**2,o2))
