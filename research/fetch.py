import json,urllib.request,time,sys
Q='''{gene(gene_symbol:"%s",reference_genome:GRCh38){gene_id symbol variants(dataset:gnomad_r4){variant_id consequence joint{ac an populations{id ac an}}} clinvar_variants{variant_id clinical_significance gold_stars review_status hgvsc hgvsp major_consequence in_gnomad}}}'''
for g in sys.argv[1:]:
    req=urllib.request.Request('https://gnomad.broadinstitute.org/api',data=json.dumps({'query':Q%g}).encode(),headers={'content-type':'application/json','user-agent':'panel-research/1.0'})
    d=urllib.request.urlopen(req,timeout=180).read()
    open('raw/%s.json'%g,'wb').write(d); print(g,len(d)); time.sleep(3)
