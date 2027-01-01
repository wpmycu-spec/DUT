"""闻樱 · a ceremonial fit with a head pivot shared by the wedding comb."""
from math import exp,hypot,sin
import lowpoly as lp
import binding as b
import portraits
import fitted
from yuning import Portrait as Base
from yuning_dress import Finishing
from camellia_pattern import subject, ease


class Portrait(Base):
    def __init__(self,plan,info):
        super().__init__(plan,info)
        self.palette.update(brow='#623747',shadow='#DD9A8B',lash='#3C1B2F',
                            smile='#A63448',rose='#C85964',coral='#FC8C94',
                            pearlDeep='#DDA981',oyster='#FFFDEB')

    def ears(self):
        ear=super().ears()
        m=lp.Shape('Pear drop earrings')
        portraits._piping(m,[(64.9,-4.3,674.),(65.3,-4.1,669.),
                              (65.7,-4.3,665.)],.53,'pearlDeep',False,5)
        portraits.ball(m,(65.7,-4.3,665.),(1.68,1.41,1.7),'pearlDeep',7)
        portraits.ball(m,(65.7,-4.3,660.),(2.72,2.49,4.14),'oyster',9)
        m.mirror()
        self.drops=portraits.piece(m.build(self.palette,angle=107))
        return ear

    def makeup(self):
        ob=super().makeup()
        mesh=ob.data
        indices={i for poly in mesh.polygons if mesh.materials[poly.material_index].name=='brow'
                 for i in poly.vertices}
        for i in indices:
            v=mesh.vertices[i]
            x,y,z=v.co/lp.SCALE
            depth=self.surface(x,z)-y
            z+=1.21*sin((abs(x)-12.)*.106)+.51*ease((abs(x)-10.)/21.)
            v.co.y=lp.SCALE*(self.surface(x,z)-depth)
            v.co.z=lp.SCALE*z
        mesh.update()
        return ob


def build(plan,info,mode):
    info=subject(info)
    face=Portrait(plan,info)
    items=face.build()
    items.append(face.drops)
    portraits.refine(items,info)
    for ob in items:
        if ob.name not in ('Head','Lids and expression'):continue
        for v in ob.data.vertices:
            x,y,z=v.co/lp.SCALE
            bridge=exp(-((z-698.)/3.81)**2-(x/4.97)**2)*ease((-y-46.)/9.)
            chin=exp(-((z-671.)/8.)**2)*ease((-y+8.)/22.)*ease((42.-abs(x))/15.)
            v.co.x*=1.+.069*chin
            v.co.y+=lp.SCALE*(.78*bridge-.91*chin)
            v.co.z-=lp.SCALE*.38*bridge
        ob.data.update()
    if mode!='clay':
        from camellia_coif import style
        items.extend(style(plan['standing']))
        from camellia_silk import gown
        items.extend(gown(plan['standing']))
    if mode not in ('clay','face','study'):
        dresser=Finishing('bride',info)
        dresser.arms()
        dresser.legs()
        dresser.shoes()
        items+=dresser.items
    return items


def weights(part,p):
    if part=='crown':return {'Skull':1.}
    x,y,z=p
    side='L' if x>0. else 'R'
    if part=='blouse':
        neck=b.smooth(z,659.,704.)*(1.-b.smooth(hypot(x,y),20.,34.))
        shrug=.67*b.smooth(abs(x),22.,56.)*b.smooth(z,588.,649.)*(1.-neck)
        return {'Torso':1.-neck-shrug,'Skull':neck,'Yoke'+side:shrug}
    if part=='scallop':
        t=b.smooth(z,646.,600.)
        edge=b.smooth(abs(x)+.48*(653.-z),52.,83.)
        u=t+(1.-t)*edge
        q=.71*b.smooth(z,600.,646.)*b.smooth(abs(x),29.,58.)
        cap=.62*u*(1.-u)*b.smooth(z,651.,625.)
        w=1.-u-.5*cap
        return {'Torso':w*(1.-q),'Yoke'+side:w*q,'Cap'+side:cap,'Upper'+side:u-.5*cap}
    if part=='silk':return {'Torso':1.}
    raise ValueError(part)


def settle(ob,part):
    # Ease the inner biceps into the flutter sleeve. The folded arm
    # otherwise touches the bodice when reaching across to the bouquet.
    if part!='arm':return
    for v in ob.data.vertices:
        x,y,z=v.co/lp.SCALE
        if z<=539.:continue
        sign=1 if x>0. else -1
        radius=abs(x)-86.2+.184*(z-523.)
        v.co.x+=sign*lp.SCALE*(1.91-.56*min(0.,radius))*ease((z-539.)/38.)
    ob.data.update()


def bind(scene,items,key,plan,info):
    chain=[(0,57,729),(0,64,715),(0,67,704),(0,58,693)]
    aliases={'crown':'head','blouse':'trunk','scallop':'arm','silk':'skirt'}
    return fitted.bind(scene,items,key,plan,aliases,weights,chain,settle)
