from math import *
from PIL import Image
import numpy as np
def tx(lon,lat,z):
 return (lon+180)/360*(1<<z),(1-asinh(tan(radians(lat)))/pi)/2*(1<<z)
if __name__=="__main__":
 from obtain import fetch
 for z in [11,12,13]:
  print(z,tx(121.504,38.8924,z),tx(121.5326,38.8702,z))
 X,Y=tx(121.519,38.881,12)
 for x in {int(tx(i,38.88,12)[0]) for i in [121.503,121.533]}:
  for y in {int(tx(121.519,i,12)[1]) for i in [38.869,38.893]}:
   d=f"campus/dem-{x}-{y}.png"
   u=f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/12/{x}/{y}.png"
   if fetch(d,u,limit=200000):
    a=np.asarray(Image.open(d),dtype=float)
    a=a[:,:,0]*256+a[:,:,1]+a[:,:,2]/256-32768
    print(d,a.min(),a.max())
