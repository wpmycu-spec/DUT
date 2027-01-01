"""Draw skin, footwear, jewellery and trousers around the campus landmarks."""
from math import pi, tau, sin, cos, exp, atan2
import lowpoly as lp
import limbs
from limbs import HIP, SHOULDER, _loft, _piping, _toroid, _clamp as clamp
from portraits import ball
from cast import origin


# Outsole, colour blocking, toe cap, laces. The order is shared with sock piping.
SPORT = {
    'qinghe': ('F8CA51','92BFF6','F9FCFF','FBFDFF'),
    'xiacheng': ('FFC044','FFBC3F','FFFCF4','FFF9EA'),
    'linyue': ('214A48','215048','F5F7F5','FDF9ED'),
    'chenzhou': ('8D593E','966C56','DDCFB9','FFFBEF'),
    'zhixia': ('ED8C9F','FAAFBB','FFF9F7','FFFAF4'),
    'jiangxu': ('292A38','2C2A37','F2F3F7','EDEDF3'),
    'taotao': ('9B243C','CD2840','FFFCF6','FFFFFF'),
    'wenyu': ('292835','6D5144','D5AD7E','4C403A'),
    'guard':('1C1F2C','1A1D26','303642','252532')
}
PANTS = {
    'pleat': ('1C2A47','26355E','283455','23325A'),
    'denim': ('84ADD7','AFD0ED','E2C4A6','608DBD'),
    'basket': ('30323B','212532','F0F3F4','23614F'),
    'dress': ('ECE7D9','F5F1DE','FDF7E4','D8CBB7'),
    'chino': ('D7BEA0','E0C8AB','BDA689','C0A887'),
    'cream': ('F5E7D8','EEDBCF','D8B9A4','D1AC92'),
    'jeans': ('52607A','42516A','8792A2','3A4760'),
    'track': ('272533','353543','FFF6EB','EFDECC'),
    'cargo': ('47464B','4C4B51','837D77','35343C'),
    'guard': ('202944','141D34','57637B','313F55'),
    'black': ('252535','1D1F2A','595463','383C44')
}
LEGGINGS={'guard':'guard','guardF':'guard','groom':'black','coach':'guard','baker':'black','barista':'black','chef':'black','shirt':'black',
          'graduate':'black','alumna':'pleat','bride':'dress'}
FOOTWEAR={'guard':'guard','guardF':'guard','baker':'guard','barista':'guard','chef':'guard','shirt':'guard','groom':'guard','graduate':'guard'}
SLEEVES={'qinghe':410,'taotao':413,'wenyu':414,'chenzhou':521,'guardF':410,'guard':410,'coach':410,
         'groom':417,'graduate':420,'alumna':420,'baker':410,'barista':410,'chef':410,'shirt':410}
SHORTS={'pleat':372,'denim':337,'basket':262,'dress':368,'track':341}


def fade(x):
    return exp(-x*x)


class Dresser:
    def __init__(self,key,info):
        self.key=key
        self.info=info
        self.kind=LEGGINGS.get(key,info.trousers)
        self.style=FOOTWEAR.get(key,origin(key))
        sole,panel,toe,lace=SPORT.get(self.style,SPORT['qinghe'])
        pants,cuff,thread,seam=PANTS[self.kind]
        self.colours={'skin':info.skin,'nail':'F6B9B3' if not info.male else 'DE9988',
            'pearl':'FFF3DF','brace':'FF9B46','rose':'D64253','gold':'CC934A','brass':'F1C776',
            'face':'243043','strap':'6A3928','white':'F9FCFF','ink':'222536','stone':'474458',
            'insignia':'D8E3F5','polished':'A9BCD2','royal':'294384','sock':'FFFDFA','highlight':'FFF9E6','sky':'68A6DD','orange':'EF7832',
            'pants':pants,'cuff':cuff,'thread':thread,'seam':seam,'sole':sole,'accent':panel,
            'toe':toe,'lace':lace,'welt':'E6E7EA' if self.style!='wenyu' else 'B89777',
            'quarter':'F8F9FE','dark':'2B2B33'}
        if key=='coach':
            self.colours.update(pants='223340',cuff='8BDAD4',thread='438481',seam='166868',
                                sole='1A4245',toe='D4E9E7',accent='258A83',quarter='F7FAF5')
        elif key=='baker':
            self.colours.update(quarter='7A4434',dark='4C2824',welt='B67952',white='E2C9A9',
                                toe='653C35',sole='422422',accent='773B33',lace='FFC395',
                                pants='453233',cuff='4D362F',seam='573C3A',sock='AE7053')
        elif key=='barista':
            self.colours.update(quarter='593C34',dark='2E1F21',welt='AA774D',white='BD9874',
                                toe='664331',sole='3B2926',accent='573C34',lace='60433E',
                                pants='3D3542',cuff='423844',seam='302734',sock='504554')
        elif key=='shirt':
            self.colours.update(quarter='634538',dark='251B23',welt='A27958',white='B5997D',
                                toe='64493B',sole='372B2C',accent='563930',lace='48343A',
                                pants='37323E',cuff='392F39',seam='282432',sock='474753')
        elif self.style=='guard':
            self.colours.update(quarter='222637',dark='101222',welt='393844',white='3B4256',sock='303346')
        elif self.style=='taotao':
            self.colours.update(welt='E1B1A3',sole='AB263A',accent='D03545',
                                quarter='FFF7ED',insignia='FDF0E2')
        elif self.style=='xiacheng':
            self.colours.update(welt='E6AB41',quarter='FFFCF3',sole='F1AE39',
                                accent='FFBF48',insignia='FFF6DF',lace='FFFFFD')
        elif self.style=='wenyu':
            self.colours.update(quarter='CDA479',white='DAC19D')
        elif self.style=='jiangxu':
            self.colours.update(quarter='2A2932',white='CACACE')
        elif self.style=='chenzhou':
            self.colours.update(quarter='FFFAED',white='F7F0E7',welt='C3986A')
        self.hem=SHORTS.get(self.kind,50)
        self.sleeve=SLEEVES.get(key,565)
        self.sock=info.sock if self.kind in SHORTS and key not in ('bride','alumna') else 0
        self.items=[]

    def finish(self,m,part='leg',mirror=True,angle=55):
        # Vertex pigments are sRGB inputs. Store them in linear light, including
        # narrow bands of contact shadow where fabrics rest against skin.
        palette={'Kit.'+name:'#'+c for name,c in self.colours.items()}
        rgb={name:tuple(int(c[j:j+2],16) for j in (0,2,4)) for name,c in self.colours.items()}
        m.name=self.key.capitalize()+'.'+m.name
        m.m[:]=['Kit.'+name for name in m.m]
        if mirror:m.mirror()
        ob=m.build(palette,angle=angle)
        ob['part']=part
        mesh=ob.data
        tint=mesh.color_attributes.new(name='Tint',type='FLOAT_COLOR',domain='CORNER')
        pts=[(abs(v.co.x)/lp.SCALE-(SHOULDER if part=='arm' else HIP),
              v.co.y/lp.SCALE,v.co.z/lp.SCALE) for v in mesh.vertices]
        cache={}
        for face in mesh.polygons:
            name=mesh.materials[face.material_index].name[4:]
            for li in face.loop_indices:
                k=mesh.loops[li].vertex_index
                ref=(name,k)
                if ref not in cache:
                    r,g,b=rgb[name]
                    x,y,z=pts[k]
                    if name=='skin':
                        if part=='arm':
                            warm=.51*fade((z-516)/21)+.52*fade((z-390)/12)+.87*clamp((364-z)/33)
                            edge=clamp((z-self.sleeve+42)/24)
                        else:
                            warm=(.9+.18*fade(y/22))*fade((z-236)/19)+.53*fade((z-52)/10)
                            edge=.58*clamp((z-self.hem+37)/50)+.44*fade((z-self.sock+2)/9)
                        inner=clamp(-x/20.)
                        r-=17*edge+1.6*inner
                        g-=23*warm+37*edge+8*inner
                        b-=14*warm+24*edge+5*inner
                    elif name=='sock':
                        rim=clamp((64-z)/26)+.11*fade((z-self.sock+6)/4)
                        r-=11+29*rim
                        g-=8+25*rim
                        b-=4+12*rim
                    elif name in ('pants','seam','cuff'):
                        hip=clamp((z-405)/49)*.75
                        shadow=clamp(-x/29)*.49+hip
                        light=fade((x-7)/13)*clamp(-y/22)
                        fold=(.63*sin(3*atan2(x,-y)+z*.021)+.54*cos(5*atan2(x,-y)-z*.047))
                        t=(23 if self.kind in ('cream','chino','denim') else 12.5)
                        shade=t*(.43*fold+.57*light-.88*shadow-.24*clamp((z-311)/70))
                        r+=shade*1.21
                        g+=shade*1.18
                        b+=shade
                    elif name in ('toe','accent','quarter','sole'):
                        k1=clamp((z-17)/17)
                        r-=(1-k1)*22
                        g-=(1-k1)*19
                        b-=(1-k1)*11
                    elif name in ('gold','brass','pearl'):
                        gleam=sin(x*.42+y*.45+z*.51)
                        r+=14*gleam
                        g+=21*gleam
                        b+=24*gleam
                    cache[ref]=tuple(lp.linear(clamp(t/255)) for t in (r,g,b))+(1.,)
                tint.data[li].color=cache[ref]
        self.items.append(ob)

    def arms(self):
        m=limbs._arm()
        m.name='Forearms and articulated fingers'
        def point(x,y,z):
            m=clamp((z-389)/43)
            size=1.+m*(.034 if self.info.male else -.079)
            if self.sleeve<480:
                z=min(z,385)+(max(0,z-385)*(self.sleeve-385)/189)
                size=1.-.30*m
                if self.key=='qinghe':
                    # Keep the forearm inside the ribbing, releasing the
                    # taper before the hand widens into the thumb saddle.
                    size*=1.-.175*clamp((z-382.)/8.)
            elif self.sleeve<550:
                z=min(z,479)+max(0,z-479)*(self.sleeve-479)/95
                size*=.98
            return SHOULDER+(x-SHOULDER)*size,y*size,z
        m.v[:]=[point(*p) for p in m.v]
        self.finish(m,'arm')
        if self.key!=origin(self.key) or not self.info.wrist:return
        style=self.info.wrist
        m=lp.Shape('Wristband')
        def ring(z,d):
            return lp.oval(20,77-11-d,77+11+d,-14.5-d,14.5+d,z,2.2)
        if style in ('watch','digital'):
            sport=style=='digital'
            mat='ink' if sport else 'strap'
            trim='stone' if sport else 'gold'
            _toroid(m,[ring(z,d) for z,d in [(396,-2),(395,1),(396,1.8),(409,2.47),(410,1),(409,-1.4)]],
                    [mat,mat,mat,mat,mat,mat])
            def rim(x,r):
                return [(x,u,403+v) for u,v,_ in lp.oval(20,-r,r,-r*.97,r*.97,0,3.5 if sport else 2)]
            _loft(m,[rim(x,r) for x,r in [(86,9),(89,11.9),(92,11.4),(93,10.8),(93,9.5),(92.8,9)]],
                  [mat,trim,trim,'dark' if sport else 'brass','face' if sport else 'pearl'])
            if sport:
                for y in [-6.,-4.,1.,4.]:
                    _piping(m,[(93.7,y,400),(93.7,y,406)],.57,'sky',False)
            else:
                for y,z in [(5,407),(-3,409)]:
                    _piping(m,[(93.4,0,403),(93.4,y,z)],.52,'strap',False)
                ball(m,(93.5,0,403),(.63,1.03,1.03),'gold')
        else:
            colour={'orange':'brace','pearl':'pearl','leather':'ink'}[style]
            _piping(m,ring(400,1.28),1.85 if style=='orange' else 1,colour)
            for k in range(16):
                a=tau*k/16
                p=(77+12.25*sin(a),15.67*cos(a),401+1.4*sin(a*.2))
                ball(m,p,(2.62,2.62,2.62),'brass' if k in (3,9) else colour,7)
            if style=='orange':
                ball(m,(89.4,-2,396),(3.3,3.4,4),'pearl')
        self.finish(m,'arm',False)

    def legs(self):
        profile,rows=limbs._leg(sections=True)
        if self.kind not in SHORTS:
            # The only visible skin below trousers is at the ankle.
            rows=rows[23:]
        else:
            from tailoring import shorts_edge
            # Keep just enough thigh inside the opening for a low camera.
            # Continuing the hidden leg to the hip lets its cap pierce the
            # waistband under a deep hip bend. Match the cut on each ray.
            n=len(rows[0])
            edge=[shorts_edge(self.kind,self.hem,tau*j/n) for j in range(n)]
            def inset(d,scale):
                band=[]
                for j,h in enumerate(edge):
                    x,y=lp.table([(r[j][2],*r[j][:2]) for r in rows],h+d)
                    band.append((HIP+(x-HIP)*scale,y*scale,h+d))
                return band
            depth=7. if self.kind in ('pleat','dress') else 8. if self.kind in ('denim','track') else 15.
            cap=[inset(depth,.77),inset(depth*.4,.954),inset(.0,1.)]
            rows=cap+[r for r in rows if r[0][2]<min(edge)-1.]
        if self.kind in ('denim','track'):
            # Give the upper leg its own smooth change in tangent above
            # the patella, especially when the knee overtakes the hip.
            filled=[]
            for upper,lower in zip(rows,rows[1:]):
                filled.append(upper)
                if (upper[0][2]-lower[0][2])<16.:continue
                for frac in (1/3,2/3):
                    filled.append([tuple(u+(v-u)*frac for u,v in zip(a,b))
                                   for a,b in zip(upper,lower)])
            rows=filled+[rows[-1]]
        def fit(x,y,z):
            s=clamp((z-76)/63)
            w=1+(0.076 if self.info.male else -.03)*s
            return HIP+(x-HIP)*w,y*w,z
        rows=[[fit(*p) for p in row] for row in rows]
        m=lp.Shape('Anatomical leg')
        if self.sock:
            rows=[row for row in rows if row[0][2]>self.sock-24]
        _loft(m,rows,'skin' if self.kind in SHORTS else 'sock')
        self.finish(m)
        if not self.sock:return
        m=lp.Shape('Rib-knit athletic socks')
        def cuff(z,amount):
            w,f,b,x=lp.table(profile,z)
            row=lp.oval(24,HIP+x-w-amount,HIP+x+w+amount,f-amount,b+amount,z)
            return [fit(u,v,z+clamp((z-65)/42)*(.7*sin(a*.5236)+.98*cos(a*.2618))) for a,(u,v,_) in enumerate(row)]
        rows=[cuff(self.sock+d,k) for d,k in [(-1,-1.2),(0,.63),(-.82,1.8),(-4,1.95),
                    (-6,1.95),(-8,1.96),(-10,1.97),(-14,1.84),(-15,1.33),(-24,1.21)]]
        rows+=[cuff(z,k) for z,k in [(83,1.25),(77,1.96),(75,1.38),(65,1.21),(58,1.13),
                                   (49,1.22),(41,1.14),(33,.99),(24,.72)] if z<self.sock-24]
        stripe='accent' if self.style in ('taotao','qinghe') else 'sock'
        _loft(m,rows,['sock']*3+[stripe,'sock',stripe]+['sock']*(len(rows)-7))
        self.finish(m)

    def shoes(self):
        if self.style=='yuning':
            self.colours.update(leather='FFF7E8',binding='DDC5A4',heel='B9926D',rubber='C7A38A',
                                rim='D5A968',light='FFFAD1',shadow='DDBB9C',gold='C79451',
                                facet='FBE1AB',stone='FFE9B7',sole='896A56',ink='E7CEB3')
            m=limbs._shoe()
            m.name='Ivory Mary Janes'
            for name in set(m.m):
                self.colours.setdefault(name,'FFFFEA')
            self.finish(m)
            return
        from sneakers import last
        self.finish(last(self.style,self.info.male),angle=48)

    def dress(self):
        self.arms()
        self.legs()
        self.shoes()
        from tailoring import trousers
        self.finish(trousers(self.kind,self.hem,self.info.male,under_pleats=self.key=='qinghe'),angle=53)
        if self.key in ('graduate','alumna','guard','guardF'):
            from headwear import hat
            self.finish(hat(self.key,self.info),'head',False)
        return self.items


def build(key,info):
    return Dresser(key,info).dress()
