"""知夏 • wire frames and portrait, with all custom patterns in neutral coordinates."""
from math import exp,sin,cos,pi,tau,hypot
from mathutils import Vector
import lowpoly as lp
import binding as b
import portraits
import fitted
from yuning import Portrait as Base
from zhixia_pattern import subject, ease


class Portrait(Base):
    def __init__(self,plan,info):
        super().__init__(plan,info)
        self.spec=plan['standing']['spectacles']
        self.palette.update(brow='#8E4D3C',shadow='#DF9787',lash='#452028',
                            smile='#B34B47',rose='#DA756D',coral='#FF9F91',
                            rim='#C37E55',chased='#F5BE82',shade='#8F4A34',
                            glint='#FFF9E1',pad='#FFD9BD')

    def makeup(self):
        ob=super().makeup()
        mesh=ob.data
        sets={}
        for p in mesh.polygons:
            name=mesh.materials[p.material_index].name
            sets.setdefault(name,set()).update(p.vertices)
        for i in sets.get('brow',()):
            v=mesh.vertices[i]
            x,y,z=v.co/lp.SCALE
            d=self.surface(x,z)-y
            z+=2.53+.51*ease((abs(x)-10.)/29.)
            v.co=Vector((x,self.surface(x,z)-d,z))*lp.SCALE
        lips=set().union(*(sets.get(mat,()) for mat in ('smile','rose','coral','enamel')))
        for i in lips:
            v=mesh.vertices[i]
            x,y,z=v.co/lp.SCALE
            d=(self.surface(x,z)-y)*.82
            x*=1.17
            z=661.3+(z-661.3)*1.35-.68*ease((abs(x)-5.)/6.)
            v.co=Vector((x,self.surface(x,z)-d,z))*lp.SCALE
        mesh.update()
        return ob

    def frames(self):
        m=lp.Shape('Optical frames')
        x0,y0,z0=self.spec['centre']
        width,height=self.spec['radius']
        def point(t):
            u,v=cos(t),sin(t)
            x=x0+width*u*(1.+.076*v)
            y=y0+.00388*(x*x-x0*x0)
            z=z0+height*v+.92*u
            return x,y,z
        rows=[]
        for i in range(56):
            t=tau*i/56
            x,y,z=point(t)
            radius=.624+.159*sin(t)
            rows.append([(x+radius*cos(a)*cos(t),y+radius*1.25*sin(a),z+radius*cos(a)*sin(t))
                         for a in (tau*j/6 for j in range(6))])
        ring=[m.add(row) for row in rows]
        for i,(r,q) in enumerate(zip(ring,ring[1:]+ring[:1])):
            for j in range(6):
                tone=('glint' if j==4 and 6<i<22 else 'shade' if j in (0,1)
                      else 'chased' if j in (3,4) else 'rim')
                m.face((r[j],r[(j+1)%6],q[(j+1)%6],q[j]),tone)
        portraits._piping(m,[point(tau*(.122+j*.009)) for j in range(10)],.82,'glint',False,5)
        portraits._piping(m,[(38,-55.8,732.3),(42.,-54.4,733.),
                             (46.8,-44.,734.),(50.7,-22.,735.8),
                             self.spec['temple'],(51.9,7.7,732.)],.83,'rim',False,6)
        portraits._piping(m,[(40,-55.,733.4),(43.,-53.7,734.),
                             (46.1,-45.1,735.),(50.1,-24.,736.5)],.36,'chased',False,5)
        portraits.ball(m,(40.1,-55.2,732.9),(1.86,1.42,1.18),'chased',8)
        portraits.ball(m,(40.3,-56.2,733.2),(.93,.62,.72),'glint',6)
        portraits._piping(m,[(5.45,-60.8,726.9),(6.65,-59.7,725.4),
                             (6.61,-56.4,725.2),(4.5,-55.2,725.8)],.39,'rim',False,5)
        portraits.ball(m,(4.45,-54.7,725.4),(1.42,1.44,2.35),'pad',8)
        m.mirror()
        portraits._piping(m,[(-5.7,-61.,731.),(-3.6,-62.,732.5),
                              self.spec['bridge'],(3.6,-62.,732.5),(5.7,-61.,731.)],.74,'chased',False,6)
        obj=portraits.piece(m.build(self.palette,angle=84))
        obj['part']='optic'
        return obj


def build(plan,info,mode):
    info=subject(info)
    items=Portrait(plan,info).build()
    portraits.refine(items,info)
    for ob in items:
        if ob.name not in ('Head','Lids and expression'):continue
        for v in ob.data.vertices:
            x,y,z=v.co/lp.SCALE
            bridge=exp(-((z-697.4)/3.8)**2-(x/4.33)**2)*ease((-y-49.)/9.)
            chin=exp(-((z-671.)/7.9)**2)*ease((-y+6.)/22.)*ease((43.-abs(x))/16.)
            v.co.x*=1.+.057*chin
            v.co.y+=lp.SCALE*(.92*bridge-.84*chin)
            v.co.z-=lp.SCALE*.32*bridge
        ob.data.update()
    if mode!='clay':
        from zhixia_locks import style
        items.extend(style(plan['standing']))
        from zhixia_knit import sweater, sleeves
        items.extend([sweater(plan['standing']),sleeves(plan['standing'])])
    if mode not in ('clay','face','study'):
        from zhixia_denim import Finishing
        items.extend(Finishing('zhixia',info).dress(plan['standing']))
    return items


def weights(part,p):
    if part in ('optic','crown'):return {'Skull':1}
    if part=='fall':
        z=p[2]
        root=ease((z-679.)/25.)
        mid=ease((662.-z)/49.)
        tip=ease((592.-z)/43.)
        # Let the heavy part of the plait rest on the cardigan. The three
        # swinging sections stay free of the back when the rider looks up.
        rest=.827*ease((717.-z)/49.)
        free=1.-rest
        return {'Torso':rest,'Skull':free*root,'Tail':free*(1.-mid-root),
                'Lengths':free*(mid-tip),'Tips':free*tip}
    x,y,z=p
    side='L' if x>0. else 'R'
    if part=='knit':
        neck=b.smooth(z,663.,706.)*(1.-b.smooth(hypot(x,y),19.,29.))
        shoulder=b.smooth(abs(x),22.,56.)*b.smooth(z,596.,656.)*(1.-neck)
        return {'Torso':1.-neck-shoulder,'Skull':neck,'Yoke'+side:shoulder}
    if part=='puff':
        t=b.smooth(z,645.,595.)
        outer=b.smooth(abs(x)+.77*(659.-z),57.,83.)
        u=t+(1.-t)*outer
        q=.847*b.smooth(z,591.,648.)*b.smooth(abs(x),29.,58.)
        cap=.28*u*(1.-u)*b.smooth(z,654.,625.)
        w=1.-u-.5*cap
        return {'Torso':w*(1.-q),'Yoke'+side:w*q,'Cap'+side:cap,'Upper'+side:u-.5*cap}
    if part=='shoe':return {'Shoe'+side:1.}
    if part=='anklets':
        turn=b.smooth(z,70.,30.)
        return {'Calf'+side:1.-turn,'Shoe'+side:turn}
    if part=='denim':
        if z>365.:
            l=b.smooth(x,-11.,11.)
            seat=b.smooth(z,387.,452.)
            return {'Torso':seat,'ThighL':(1.-seat)*l,'ThighR':(1.-seat)*(1.-l)}
        knee=b.smooth(z,302.,226.)
        # The outer edge rides with the shoe. Unfold the rear seam over
        # the ankle; the front begins its roll above the tied laces.
        stack=max(0.,z-46.-9.*b.smooth(y,14.,-27.))
        turn=.982*b.smooth(z,208.,127.)/(1.+(stack/43.)**2)
        return {'Thigh'+side:1.-knee,'Calf'+side:knee-turn,'Shoe'+side:turn}
    raise ValueError(part)


def bind(scene,items,key,plan,info):
    path=plan['standing']['plait']
    chain=[path[i] for i in (0,2,4,6)]
    from zhixia_knit import paint
    aliases={'optic':'head','crown':'head','fall':'tail','knit':'trunk','puff':'arm'}
    aliases.update(denim='leg',shoe='leg',anklets='leg')
    return fitted.bind(scene,items,key,plan,aliases,weights,chain,paint)
