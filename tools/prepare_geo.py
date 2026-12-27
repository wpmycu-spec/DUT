"""Restore the OSM feature set used by the supplied game, with no edit metadata."""
from pathlib import Path
import sys,json
from xml.etree import ElementTree as ET

root=Path(__file__).resolve().parent.parent
world=json.loads((root/'assets/world.json').read_text(encoding='utf-8'))
# build_map splits several named road segments into separate game IDs.
ids={443031231,544369555,33126278}
for k in ('roads','buildings','areas'):
    ids.update(t['id'] for t in world[k] if t['id']>0)
osm=ET.parse(sys.argv[1])
# The footprints of these buildings are multipolygons. A scan over the
# building tag of individual ways misses both the wings and the courts.
relation_ids={2898296,12166305,19045796,19428440}
relations=[rel for rel in osm.findall('relation') if int(rel.get('id')) in relation_ids]
if len(relations)!=len(relation_ids):
    sys.exit('The input is missing campus building relations.')
members={int(m.get('ref')) for rel in relations for m in rel.findall('member') if m.get('type')=='way'}
ids.update(members)
dest=ET.Element('osm',version='0.6',attribution='© OpenStreetMap contributors',license='https://www.openstreetmap.org/copyright')
ways=[w for w in osm.findall('way') if int(w.get('id')) in ids]
if not members.issubset({int(w.get('id')) for w in ways}):
    sys.exit('Incomplete relation. Read all member ways first.')
needed={nd.get('ref') for w in ways for nd in w.findall('nd')}
for node in osm.findall('node'):
    if node.get('id') in needed:
        ET.SubElement(dest,'node',{k:node.get(k) for k in ('id','lat','lon')})
for w in ways:
    nw=ET.SubElement(dest,'way',id=w.get('id'))
    for nd in w.findall('nd'): ET.SubElement(nw,'nd',ref=nd.get('ref'))
    for t in w.findall('tag'):
        if t.get('k') in {'name','building','building:levels','leisure','landuse','natural','place','sport','amenity','highway','area','bridge','layer'}:
            ET.SubElement(nw,'tag',k=t.get('k'),v=t.get('v'))
for rel in relations:
    part=ET.SubElement(dest,'relation',id=rel.get('id'))
    for m in rel.findall('member'):
        if m.get('type')=='way':
            ET.SubElement(part,'member',{k:m.get(k) for k in ('type','ref','role')})
    for t in rel.findall('tag'):
        if t.get('k') in {'type','building','building:levels','name','alt_name'}:
            ET.SubElement(part,'tag',k=t.get('k'),v=t.get('v'))
if len(needed)!=len(dest.findall('node')):
    sys.exit('The input is missing nodes. The current data was left in place.')
ET.indent(dest)
ET.ElementTree(dest).write(root/'campus/campus.osm',encoding='utf-8',xml_declaration=True)
print('Restored',len(needed),'nodes,',len(ways),'ways,',len(relations),'relations')
