import sys,re,xml.etree.ElementTree as E
r=E.parse(sys.argv[1]).getroot()
def t(e): return re.sub(r'\s+',' ',''.join(e.itertext())).strip()
print('LICENSE:',[t(x) for x in r.iter('license')])
for x in r.iter():
    if x.tag in('title','article-title','p') : print(t(x)[:1500])
    if x.tag=='tr': print(' | '.join(t(c) for c in x))
