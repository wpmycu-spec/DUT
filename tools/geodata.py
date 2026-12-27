from obtain import *
B="38.8702,121.5040,38.8924,121.5326"
q=f'[out:xml][timeout:40];(way({B})[~"^(building|highway|leisure|natural|railway|waterway|landuse|amenity|place|man_made|sport|barrier)$"~"."];node({B})["name"];);(._;>;);out body;'
fetch('campus/campus.osm','https://overpass-api.de/api/interpreter',{'data':q},6800000)
