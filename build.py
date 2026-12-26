"""Generar el catálogo a partir del índice PDMX y la selección auditada."""
import csv,sys,json,math,re
from pathlib import Path
from urllib.parse import urlparse
def clean(v):
    return '' if v.strip() in ('','NA','N/A','nan','None') else ' '.join(v.split())
def num(v):
    try:
        x=float(v)
        return max(0,round(x)) if math.isfinite(x) else 0
    except ValueError:
        return 0
def build(folder):
    with (folder/'piano_solo.csv').open(encoding='utf-8-sig',newline='') as f:
        sources={int(r['ID de MuseScore']):r['Fuente'] for r in csv.DictReader(f)}
    rows=[]
    with (folder/'PDMX.csv').open(encoding='utf-8-sig',newline='') as f:
        for r in csv.DictReader(f):
            i=int(Path(r['metadata']).stem)
            if i not in sources:continue
            assert all(r['subset:'+k]=='True' for k in ['deduplicated','no_license_conflict','all_valid'])
            assert r['tracks']=='0'
            url=sources.pop(i)
            assert urlparse(url).hostname=='musescore.com' and url.endswith('/scores/'+str(i))
            title=clean(r['title']) or clean(r['song_name']) or 'Sin título'
            author=clean(r['composer_name']) or clean(r['artist_name']) or 'Sin autor identificado'
            rows.append(dict(id=i,title=title,author=author,seconds=num(r['song_length.seconds']),notes=num(r['n_notes']),views=num(r['n_views']),source=url))
    assert not sources and len(rows)==35804
    rows.sort(key=lambda r:(-r['views'],r['id']))
    return dict(version=1,instrument='piano',dataset='https://doi.org/10.5281/zenodo.15571083',license='https://creativecommons.org/licenses/by/4.0/',count=len(rows),items=rows)
if __name__=='__main__':
    output=build(Path(sys.argv[1]))
    Path(__file__).with_name('catalog.json').write_text(json.dumps(output,separators=(',',':'),ensure_ascii=False),encoding='utf-8')
    print(output['count'],[(r['title'][:50],r['author'][:30],r['seconds']) for r in output['items'][:8]])
