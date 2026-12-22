import json,os,math
GENES={'CFTR':('Cystic fibrosis','autosomal recessive'),'HBB':('Sickle cell disease & beta-thalassaemia','autosomal recessive'),
'PAH':('Phenylketonuria','autosomal recessive'),'GJB2':('Non-syndromic hearing loss (DFNB1)','autosomal recessive'),
'ACADM':('MCAD deficiency','autosomal recessive'),'GALT':('Classic galactosaemia','autosomal recessive'),
'ATP7B':('Wilson disease','autosomal recessive'),'BTD':('Biotinidase deficiency','autosomal recessive')}
POPS=['afr','amr','asj','eas','fin','nfe','sas','mid','ami','remaining']
PATH={'Pathogenic','Likely pathogenic','Pathogenic/Likely pathogenic'}
def classify(cs):
    head=cs.split(';')[0].strip()
    return head if head in PATH else None
out={}
for g in GENES:
    d=json.load(open('raw/%s.json'%g))['data']['gene']
    vmap={v['variant_id']:v for v in d['variants']}
    rows=[]
    for c in d['clinvar_variants']:
        cls=classify(c['clinical_significance'])
        if not cls: continue
        v=vmap.get(c['variant_id'])
        if not v or not v['joint'] or not v['joint']['ac']: continue
        pop={p['id']:(p['ac'],p['an']) for p in v['joint']['populations'] if p['id'] in POPS}
        if len(pop)<5: continue
        maxaf=max((a/n if n else 0) for a,n in pop.values())
        rows.append({'id':c['variant_id'],'c':c['hgvsc'],'p':c['hgvsp'],'sig':cls,'stars':c['gold_stars'],
            'cons':c['major_consequence'],'ac':{k:pop[k][0] for k in POPS if k in pop},'an':{k:pop[k][1] for k in POPS if k in pop},
            'maxaf':round(maxaf,8),'flag':'high-frequency' if maxaf>0.005 else ('mild/variable' if 'other' in c['clinical_significance'] else None)})
    rows.sort(key=lambda r:-sum(r['ac'].values()))
    tot={p:sum(r['ac'].get(p,0) for r in rows) for p in POPS}
    an={p:max((r['an'].get(p,0) for r in rows),default=0) for p in POPS}
    out[g]={'gene':g,'disease':GENES[g][0],'inheritance':GENES[g][1],'variants':rows,'allele_pool':tot,'an':an,
            'n_clinvar':len(d['clinvar_variants']),
            'n_vus':sum(1 for c in d['clinvar_variants'] if c['clinical_significance'].startswith('Uncertain'))}
    print(g,len(rows),'P/LP in gnomAD |pool',{p:tot[p] for p in ['afr','amr','eas','nfe','sas']},
          '| carrier freq nfe %.4f afr %.4f'%(tot['nfe']/an['nfe'],tot['afr']/an['afr']))
json.dump(out,open('panel_data.json','w'))
