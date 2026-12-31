"""书瑶 · the graduate's cap, stole and academic gown."""
from math import sin,exp,hypot
import lowpoly as lp
import binding as b
import portraits
import fitted
import limbs
from yuning import Portrait as Base
from outfit import Dresser
from alumna_pattern import subject,ease


class Portrait(Base):
    def __init__(self,plan,info):
        super().__init__(plan,info)
        self.palette.update(brow='#683F59',shadow='#D78984',lash='#3A2136',
                            smile='#AD3750',rose='#CD5964',coral='#FF9091',
                            pearlGold='#DBA659',dropBlue='#5675BE',gemGlint='#FFF5CF')

    def ears(self):
        ear=super().ears()
        m=lp.Shape('Graduation earrings')
        portraits._piping(m,[(65.,-4.,673.),(66.5,-4.,669.),(66.4,-4.,665.)],
                          .63,'pearlGold',False,6)
        portraits.ball(m,(66.4,-4.,664.1),(2.6,2.18,3.73),'pearlGold',8)
        portraits.ball(m,(66.6,-5.1,664.1),(2.,1.96,2.69),'dropBlue',8)
        portraits.ball(m,(67.1,-6.7,665.1),(.67,.53,.61),'gemGlint',6)
        m.mirror()
        self.drops=portraits.piece(m.build(self.palette,angle=107))
        return ear

    def makeup(self):
        ob=super().makeup()
        mesh=ob.data
        indices={i for f in mesh.polygons if mesh.materials[f.material_index].name=='brow'
                 for i in f.vertices}
        for i in indices:
            v=mesh.vertices[i]
            x,y,z=v.co/lp.SCALE
            depth=self.surface(x,z)-y
            z+=1.82*sin((abs(x)-12.)*.103)-.49
            v.co.y=lp.SCALE*(self.surface(x,z)-depth)
            v.co.z=lp.SCALE*z
        mesh.update()
        return ob


class Shoes(Dresser):
    def shoes(self):
        from yuning_dress import pearl
        self.colours.update(leather='773F46',binding='512633',heel='47252A',rubber='302029',
                            rim='C6905D',light='E3A99B',shadow='653340',gold='C48541',
                            facet='F5C178',stone='FFE4B6',sole='2E1C22',ink='3C232B',
                            navy='71383F',pearl='FFF5D6')
        m=limbs._shoe()
        m.name='Garnet Mary Jane shoe'
        pearl(m,(limbs.HIP+18.53,-21.24,33.43),3.82,'brass')
        pearl(m,(limbs.HIP+20.51,-21.68,34.51),2.41,'pearl')
        self.finish(m,angle=56)

    def cap(self):
        import headwear
        m=lp.Shape('Mortarboard and tassel')
        # This cut has no ponytail opening at the rear of the band.
        rows=[]
        for delta,z in ((-4.,773.),(0.,773.),(1.,774.),(1.,778.),(1.,779.),
                        (0.,780.),(-1.,791.),(-3.,807.),(-5.,825.),(-8.,827.)):
            ring=headwear.ring(74.+delta,78.+delta,89.+delta,z,
                               -3.-6.75*ease((z-779.)/42.))
            dip=1.-ease((z-773.)/20.)
            rows.append([(x,y,h-dip*(4.+5.*max(0.,-y/78.)**9))for x,y,h in ring])
        limbs._loft(m,rows,['dark','face','royal','gold','face','ink','ink','ink','dark'])
        headwear.board(m,826.,.112)
        headwear.tassel(m,826.,.112)
        m.v[:]=[(x*.839,y*.863,842.+(z-826.)*.881)for x,y,z in m.v]
        self.colours.update(ink='202139',face='303052',royal='34559A',
                            stone='34374F',dark='16192C',gold='BD7F38',brass='F5C466')
        self.finish(m,'hat',False,angle=61)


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
            bridge=exp(-((z-697.7)/3.83)**2-(x/4.67)**2)*ease((-y-49.)/9.)
            chin=exp(-((z-670.2)/8.6)**2)*ease((-y+9.)/25.)*ease((43.-abs(x))/17.)
            v.co.x*=1.+.047*chin
            v.co.y+=lp.SCALE*(.91*bridge-.88*chin)
            v.co.z-=lp.SCALE*.34*bridge
        ob.data.update()
    if mode!='clay':
        from alumna_bob import style
        from alumna_robe import shell,stole,sleeves,legs,pin
        items+=style()
        d=plan['standing']
        items.extend((shell(d),stole(d),sleeves(d),pin()))
        kit=Shoes('alumna',info)
        kit.cap()
        if mode not in ('face','study'):
            kit.sleeve=494.
            kit.arms()
            kit.shoes()
            items.append(legs())
        items+=kit.items
    return items


def weights(part,p):
    if part=='hat':return {'CapTop':1.}
    if part=='crown':return {'Skull':1.}
    x,y,z=p
    side='L' if x>=0. else 'R'
    if part=='bob':
        level=b.smooth(z,723.,662.)
        drift=.27*level*b.smooth(y,20.,53.)
        return {'Torso':level-drift,'Skull':1.-level,'Tail':drift}
    if part=='robe':
        if z>517.:
            neck=b.smooth(z,663.,705.)*(1.-b.smooth(hypot(x,y),19.,29.))
            shoulder=.81*b.smooth(abs(x),22.,56.)*b.smooth(z,595.,656.)*(1.-neck)
            return {'Torso':1.-neck-shoulder,'Skull':neck,'Yoke'+side:shoulder}
        # Roll the broad front over the lap. The two halves share only
        # their centre pleat as the trailing knee falls away on a bicycle.
        left=b.smooth(x,-18.,18.)
        torso=b.smooth(z,422.,517.)
        front=b.smooth(y,26.,-46.)
        sidefold=b.smooth(abs(x),53.,78.)*b.smooth(z,306.,248.)*front
        back=b.smooth(y,-30.,31.+37.*b.smooth(z,448.,379.))
        back+=(1.-back)*.098*sidefold
        knee=b.smooth(z,420.,374.)*b.smooth(z,183.,278.)*front
        knee*=.389-.126*b.smooth(abs(x),51.,87.)
        hem=b.smooth(z,262.,161.)*(.237+.52*front)+.128*sidefold
        begin=b.smooth(abs(x),33.,18.)*b.smooth(z,307.,279.)
        hem+=.83*knee*begin*b.smooth(z,279.,260.)
        knee*=1.-begin
        f=(1.-torso-hem)*(1.-back)-knee
        r=(1.-torso-hem)*back
        return {'Torso':torso,'FrontL':f*left,'FrontR':f*(1.-left),
                'BackL':r*left,'BackR':r*(1.-left),'ThighL':knee*left,
                'ThighR':knee*(1.-left),'CalfL':hem*left,'CalfR':hem*(1.-left)}
    if part=='bell':
        t=b.smooth(z,647.,598.)
        edge=b.smooth(abs(x)+.48*(661.-z),56.,89.)
        u=t+(1.-t)*edge
        q=.81*b.smooth(z,599.,648.)*b.smooth(abs(x),29.,58.)
        cap=.39*u*(1.-u)*b.smooth(z,655.,625.)
        w=1.-u-.5*cap
        lower=b.smooth(z,563.,503.)
        return {'Torso':w*(1.-q),'Yoke'+side:w*q,'Cap'+side:cap,
                'Upper'+side:u-.5*cap-lower,'Lower'+side:lower}
    if part=='stocking':
        knee=b.smooth(z,299.,232.)
        shoe=b.smooth(z,68.,32.)
        return {'Thigh'+side:1.-knee,'Calf'+side:knee-shoe,'Shoe'+side:shoe}
    raise ValueError(part)


def bind(scene,items,key,plan,info):
    path=[(0,49,736),(0,63,706),(0,72,676),(0,68,643)]
    labels={'hat':'head','crown':'head','bob':'tail','robe':'skirt','bell':'arm','stocking':'leg'}
    return fitted.bind(scene,items,key,plan,labels,weights,path)
