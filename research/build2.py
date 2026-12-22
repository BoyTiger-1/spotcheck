import json,os
GENES={'CFTR':('Cystic fibrosis','CF','7'),'HBB':('Sickle cell disease and beta-thalassaemia','SCD','11'),
'PAH':('Phenylketonuria','PKU','12'),'GJB2':('DFNB1 hearing loss','DFNB1','13'),
'ACADM':('MCAD deficiency','MCADD','1'),'GALT':('Classic galactosaemia','GALT','9'),
'ATP7B':('Wilson disease','WD','13'),'BTD':('Biotinidase deficiency','BTD','3')}
POPS=['afr','amr','asj','eas','fin','mid','nfe','sas','ami','remaining']
PATH={'Pathogenic','Likely pathogenic','Pathogenic/Likely pathogenic'}
# Curated: variants that are not single disease-causing alleles, or whose consequence varies.
# tract  = intronic tract length variant, not a CF-causing allele on its own (CFTR2 / Deignan 2023)
# vvcc   = varying clinical consequence or mild phenotype; excluded from the disease allele pool by default
# combo  = causes disease mainly in combination with another variant (kept in the pool, labelled)
CURATED={
 'CFTR':{'c.1210-7_1210-6del':('tract','TG-tract length variant; clinical effect depends on the adjacent poly-T tract, not a CF-causing allele by itself'),
         'c.1210-11T>G':('tract','Poly-T 5T allele; varying clinical consequence, usually CFTR-related disorder rather than CF'),
         'c.350G>A':('vvcc','R117H: varying clinical consequence, depends on the poly-T tract in cis'),
         'c.617T>G':('vvcc','L206W: mild/variable phenotype in CFTR2'),
         'c.200C>T':('vvcc','P67L: mild/variable phenotype in CFTR2'),
         'c.3454G>C':('vvcc','D1152H: varying clinical consequence'),
         'c.3808G>A':('vvcc','D1270N: varying clinical consequence')},
 'GJB2':{'c.109G>A':('vvcc','V37I: mild, incompletely penetrant hearing loss'),
         'c.101T>C':('vvcc','M34T: mild, incompletely penetrant hearing loss')},
 'ACADM':{'c.199T>C':('vvcc','Y42H (c.199T>C): usually mild/asymptomatic biochemical phenotype')},
 'PAH':{'c.1208C>T':('vvcc','A403V: mild hyperphenylalaninaemia rather than classic PKU'),
        'c.898G>T':('vvcc','A300S: mild hyperphenylalaninaemia')},
 'HBB':{'c.19G>A':('combo','HbC: disease mainly in combination with HbS or a beta-thalassaemia allele'),
        'c.364G>C':('combo','HbE: disease mainly in combination with a beta-thalassaemia allele'),
        'c.20A>T':('combo','HbS: homozygous HbS is sickle cell anaemia; HbS/HbC and HbS/beta-thal also cause disease')}}
os.makedirs('../app/public/data',exist_ok=True)
index={}
for g,(dis,short,chrom) in GENES.items():
    d=json.load(open('raw/%s.json'%g))['data']['gene']
    vmap={v['variant_id']:v for v in d['variants']}
    rows=[]
    for c in d['clinvar_variants']:
        cls=c['clinical_significance'].split(';')[0].strip()
        if cls not in PATH: continue
        v=vmap.get(c['variant_id'])
        if not v or not v['joint'] or not v['joint']['ac']: continue
        pop={p['id']:p for p in v['joint']['populations'] if p['id'] in POPS}
        if len(pop)<8: continue
        af={p:round(pop[p]['ac']/pop[p]['an'],9) if pop[p]['an'] else 0 for p in POPS if p in pop}
        fl=CURATED.get(g,{}).get(c['hgvsc'])
        rows.append({'v':c['variant_id'],'c':c['hgvsc'],'p':c['hgvsp'],'sig':cls,'st':c['gold_stars'],
            'cons':c['major_consequence'],'af':af,'ac':{p:pop[p]['ac'] for p in af},'an':{p:pop[p]['an'] for p in af},
            'fl':fl[0] if fl else None,'note':fl[1] if fl else None})
    rows.sort(key=lambda r:-sum(r['ac'].values()))
    an={p:int(sum(r['an'].get(p,0) for r in rows)/max(1,len(rows))) for p in POPS}
    gd={'gene':g,'disease':dis,'short':short,'chrom':chrom,'variants':rows,'an_mean':an,
        'counts':{'clinvar_total':len(d['clinvar_variants']),
                  'vus':sum(1 for c in d['clinvar_variants'] if c['clinical_significance'].startswith('Uncertain')),
                  'plp':sum(1 for c in d['clinvar_variants'] if c['clinical_significance'].split(';')[0].strip() in PATH),
                  'in_gnomad':len(rows)}}
    json.dump(gd,open('../app/public/data/%s.json'%g,'w'),separators=(',',':'))
    index[g]={k:gd[k] for k in('gene','disease','short','chrom','counts','an_mean')}
    pool={p:sum(r['af'].get(p,0) for r in rows if r['fl'] not in('tract','vvcc')) for p in POPS}
    index[g]['pool']={p:round(pool[p],8) for p in POPS}
    print(g,len(rows),'carrier%',{p:round(200*pool[p],2) for p in('afr','amr','eas','nfe','sas','asj')})
json.dump({'genes':index,'pops':POPS,'gnomad':'v4.1.0 joint (exomes+genomes)','clinvar':'2026-10-11'},open('../app/public/data/index.json','w'),separators=(',',':'))
