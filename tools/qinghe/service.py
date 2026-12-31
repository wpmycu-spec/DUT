"""Wardrobe and body fitting for the running track and dining hall staff."""
import numpy as np
from registration import front, atelier, smooth
from summer import Standing as Campus, assign, ramp, bell, tint
from jiangxu import Standing as Menswear


def hair(key):
    from locks import Strand, shell, lock, FINE
    from locks_short import nape, roots, crown, fringe
    if key=='baker':
        import baker
        return baker.bun()
    if key=='barista':
        import counter
        return counter.coffee_hair()
    if key=='chef':
        import counter
        return counter.cook_hair()
    crew=key=='coach'
    hair=Strand('Temple fade' if crew else 'Combed waves',key)
    part=-15 if crew else 19
    shell(hair,part,crown_lift=4.)
    roots(hair,part)
    nape(hair,'wenyu' if crew else 'chenzhou')
    crown(hair,'wenyu' if crew else 'chenzhou')
    # A low front roll, split to the right. The larger wing sweeps away
    # from the brow and joins the short undercut above each ear.
    if crew:
        layers=[
            ([(-17,-48,752),(-25,-72,757),(-14,-77,770),(8,-71,780),(38,-55,778),(56,-38,761)],24,13),
            ([(-29,-49,756),(-21,-64,775),(0,-63,790),(27,-53,794),(50,-32,780),(67,-9,749)],29,16),
            ([(-24,-48,755),(-36,-63,751),(-49,-57,740),(-54,-48,722),(-62,-30,709)],19,13),
            ([(-13,-27,777),(-39,-47,771),(-54,-47,757),(-68,-23,737),(-72,-5,716)],28,15),
            ([(1,-21,779),(-25,-25,790),(-47,-25,779),(-61,-9,759),(-71,7,731)],19,11),
            ([(-14,-53,758),(-4,-72,763),(23,-75,767),(49,-59,747),(63,-35,727),(66,-21,710)],23,14),
            ([(-5,-56,757),(19,-69,750),(39,-64,742),(54,-54,730),(62,-37,711)],17,11),
            ([(-11,-28,778),(2,-53,790),(32,-56,784),(55,-43,758),(66,-20,735)],24,13)]
        wisps=[
            ([(-21,-62,759),(-8,-76,752),(4,-80,740),(2,-78,729)],4.1),
            ([(-14,-54,766),(-1,-80,761),(18,-81,759),(42,-68,747)],3.3),
            ([(4,-64,794),(25,-59,804),(45,-46,796),(57,-33,778)],3.5),
            ([(-25,-44,754),(-51,-56,748),(-61,-46,727),(-62,-30,703)],3.)]
        fringe(hair,layers,wisps)
        for side in (-1,1):
            for i in range(4):
                path=[(side*x,b-1.8*i,h-4*i) for x,b,h in (
                    (40,-36,758),(59,-32,743),(65,-22,723),(65,-19,708),(63,-21,699))]
                lock(hair,path,7-i*.9,3.6-i*.4,13,seed=side+i,mode='comb',section=FINE)
    else:
        # Part over the left brow. Two waves drop over the shadow at the
        # temple, with only a narrow tip reaching the bridge of the frames.
        lock(hair,[(11,-45,772),(11,-21,791),(8,4,801),(1,33,792),(-15,53,762)],30,10,20,
             seed=7,mode='comb',root=.5,accent=True)
        fringe(hair,[
            ([(15,-28,783),(-4,-55,781),(-35,-64,755),(-39,-68,734),(-57,-48,708),(-69,-25,710)],31,16),
            ([(20,-33,779),(39,-49,764),(54,-53,744),(54,-49,720),(65,-32,702)],28,15),
            ([(11,-17,787),(-23,-39,786),(-55,-46,762),(-61,-38,730),(-78,-22,717)],25,15),
            ([(15,-45,755),(2,-65,751),(-12,-79,744),(-29,-74,721),(-48,-65,710),(-61,-47,717)],21,14),
            ([(21,-32,778),(37,-46,765),(51,-62,742),(60,-47,720),(76,-32,709),(81,-23,716)],17,12),
            ([(14,-58,756),(12,-69,758),(1,-78,744),(-3,-81,727),(5,-78,708)],16,9),
            ([(10,-36,785),(23,-62,776),(28,-75,754),(40,-71,731),(51,-55,720)],23,15),
            ([(14,-40,755),(20,-68,738),(26,-78,724),(39,-71,709),(52,-54,708)],16,10),
            ([(-7,-26,782),(-21,-58,773),(-39,-65,747),(-54,-60,736),(-66,-41,744)],22,11)],
            [([(15,-67,766),(7,-81,744),(-3,-84,726),(3,-82,709),(8,-74,701)],3.2),
             ([(-7,-68,748),(-17,-86,740),(-32,-75,718),(-46,-68,716)],4.4),
             ([(16,-57,754),(28,-81,738),(31,-77,719),(44,-69,710)],3.9),
             ([(42,-57,737),(52,-67,723),(63,-54,705),(59,-45,694)],3.4)])
        lock(hair,[(8,-17,775),(3,-25,795),(-11,-24,804),(-29,-29,802),(-36,-33,795)],
             3.6,2.4,14,seed=1,mode='wave',section=FINE)
    return [hair.object()]


class Standing(Campus):
    def __init__(self,tape,bones):
        self.key=tape['key']
        self.sport=self.key=='coach'
        self.women=self.key in ('barista','baker')
        self.head_scale={'coach':.801,'chef':.852,'shirt':.825,'barista':.88,'baker':.895}[self.key]
        super().__init__(tape,bones)

    def project(self,p,part):
        x,y,z=p.T
        h=self.h
        if part in ('head','tail'):
            # Rigid eye belt, longer bridge and lower jaw than the students.
            if self.women:
                eye=h['eye']-718.4*self.scale
                up=ramp(y,[(568.,576.),(638.,657.),(675.6,h['chin']),(697,697*self.scale+eye),
                            (739,739*self.scale+eye),(getattr(self,'crown',817.),825.),(872,873.)])
                return np.column_stack((x*self.scale,up,z*self.scale-1.55))
            eye=h['eye']-(715.76 if self.sport else 715.3)*self.scale
            up=ramp(y,[(588,640),(654,691),(673.57,h['chin']),
                       (697,697*self.scale+eye),(736,736*self.scale+eye),
                       (getattr(self,'crown',809.),825.),(858,867)])
            return np.column_stack((x*self.scale,up,z*self.scale-1.6))
        if part in ('joint','sleeve'):
            if self.women:return self.arm(x,y,z)
            return Menswear.project(self,p,part)
        if part in ('leg','pants','shoe'):
            return self.legs(x,y,z,part)
        up=ramp(y,[(419,417),(437,h['hem']),(465,464),(521,533),
               (573,595),(637.87,h['shoulder']),(650.49,h['clavicle']),(665,h['neck']),
               (706.88,h['chin']+26.)])
        shoulder=bell((y-626.)/72.)
        width=1.026+.111*shoulder if self.sport else 1.038+.012*shoulder
        if self.key=='chef':width=1.076+.053*shoulder
        if self.women:width=1.076+.08*shoulder-.087*bell((y-519.)/33.)
        x=x*width*ramp(y,[(633,1.),(656,1.06),(689,1.09)])
        z=z*(1.083+.055*shoulder)
        # Roll the outer shoulder into the crown of the sleeve. The
        # collar and the seam near the zip retain their separate rise.
        if self.women:
            up-=7.45*smooth(abs(x),39.,74.)*smooth(up,600.,670.)
            up+=2.3*bell((abs(x)-55.)/11.)*smooth(up,618.,660.)
            z+=2.9*bell((up-587.)/34.)*smooth(z,22.,36.)
            x*=1.-.12*smooth(up,660.,697.)
            z*=1.-.124*smooth(up,660.,694.)
            if self.key=='baker':
                x*=1.+.051*bell((up-465.)/54.)
                up+=5.8*bell((up-468.)/43.)
            return np.column_stack((x,up,z))
        outer=smooth(abs(x),43.,85.)*smooth(up,629.,684.)
        up-=13.7*outer
        up+=4.85*bell((abs(x)-61.)/10.1)*smooth(up,645.,682.)
        neck=smooth(up,684.,717.)
        x*=1.-(.147 if self.key=='chef' else .209)*neck
        z*=1.-.076*neck
        return np.column_stack((x,up,z))

    def legs(self,x,y,z,part):
        ankle,knee,hip=(self.a[k]for k in ('ankle','knee','hip'))
        s=np.sign(x)
        sy=self.source['ShoeL'][1]
        levels=[0,sy,241.455,434.,473.64]
        up=np.interp(y,levels,[0,ankle[1],knee[1],hip[1],self.h['waist']])
        r=abs(x)-self.source['ShoeL'][0]
        if part=='shoe':
            if self.women:
                f=(z-25.1)*self.tape['widths']['shoeLength']/109.+21.
            else:f=(z-28.55)*self.tape['widths']['shoeLength']/122.41+24.
            x=s*(ankle[0]+1.05*r+.081*(f-ankle[2]))
            z=f-.077*r
        else:
            axis=np.interp(y,levels[1:4],[ankle[0],knee[0],hip[0]])
            ahead=np.interp(y,levels[1:4],[ankle[2],knee[2],hip[2]])
            if part=='pants':
                # Carry a pair of folds over the back of the knee, then
                # gather above the heel counter with a lightly twisted side seam.
                c=bell((y-182.)/77.)
                scale=1.075+.152*c+.098*bell((y-84.)/35.)
                blend=smooth(y,280.,378.)
                x=s*((axis+r*scale)*(1.-blend)+abs(x)*.981*blend)
                z=z*(1.087+.199*c+.17*smooth(y,132.,74.))+ahead+2.4
                a=np.arctan2(abs(x)-axis,z-ahead)
                bend=up-235.+8.*np.sin(a)
                cuff=up-81.+.32*r*s
                folds=(3.1*bell((bend-16.)/14.)-3.6*bell(bend/9.)+
                       3.2*bell((bend+14.)/15.))*smooth(z,25.,-16.)
                folds+=2.5*bell((cuff+11.)/9.)-3.76*bell(cuff/9.)+3.72*bell((cuff-12.)/12.)
                folds+=1.49*np.cos(5*a-.018*up)*smooth(y,380.,275.)
                x+=s*folds*np.sin(a)
                z+=folds*np.cos(a)
                hem=10. if self.sport else 1. if self.women else -5.
                up+=smooth(y,138.,60.)*(hem+8.*smooth(z,-27.,23.))
                up+=3.29*bell((up-76.)/9.)*np.sin(a+.45)
                z+=6.*smooth(y,119.,68.)*smooth(z,6.,24.)
            else:
                x=s*(axis+r)
                z=z+ahead
        return np.column_stack((x,up,z))

    def face(self,ob,p):
        x,y,z=p.T
        f=smooth(z,10.,32.)
        a=abs(x)
        if self.women:
            low=bell((y-self.h['chin']-13.)/12.8)
            x*=1.+.082*low
            # A softer chin and a little fullness at the corner of the smile.
            z-=.85*bell((y-self.h['chin']-6.)/7.)*f*bell(x/11.)
            y+=.56*bell((y-self.h['chin']-23.)/4.3)*f*bell((a-6.)/2.5)
            z+=.63*bell((y-self.h['chin']-29.)/5.)*f*bell(x/7.)
            z+=1.15*bell((y-self.h['chin']-19.)/3.9)*f*bell(x/9.)
            z+=1.25*bell((y-self.h['eye']+16.)/8.)*f*bell((a-24.)/10.)
            if self.key=='baker':
                x*=1.+.071*bell((y-717.)/13.)
                z+=1.34*f*bell((y-724.)/10.)*bell((a-25.)/11.)
                y+=.75*bell((y-753.)/5.)*f*bell((a-18.)/11.)
            return
        jaw=bell((y-718.)/12.5) if self.key=='chef' else bell((y-731.)/11.)
        x*=1.+(.104 if self.sport else .083)*jaw
        if self.key=='chef':
            x*=1.+.279*bell((y-707.)/9.)-.039*bell((y-731.)/8.)
            y+=2.3*bell((y-762.)/5.5)*smooth(z,6.,32.)*bell((a-11.)/10.)
            y-=.61*bell((y-764.)/7.)*smooth(z,6.,32.)*bell((a-26.)/9.)
        z+=(1.43*bell((y-745.)/6.)+.9*bell((y-750.)/11.))*f*bell(x/7.)
        z+=1.35*bell((y-722.)/4.)*f*bell(x/11.)
        z-=.59*bell((y-736.)/8.)*f*bell((a-16.)/8.)
        if self.sport:
            y-=1.79*bell((y-772.)/4.)*bell((a-12.)/10.)*f
            y+=1.24*bell((y-774.)/4.)*bell((a-24.)/9.)*f

    def sleeve(self,ob,p):
        x,y,z=p.T
        high=self.h['shoulder']
        wrist=self.a['wrist'][1]
        rim=smooth(y,wrist+32.,wrist+10.)
        x+=np.sign(x)*rim*1.3
        y+=2.6*rim
        y+=4.9*smooth(y,619.,669.)*smooth(abs(x),108.,88.)
        y+=.416*np.clip(self.a['shoulder'][0]+9.-abs(x),0.,33.)*smooth(y,620.,676.)
        y+=1.34*bell((abs(x)-self.a['shoulder'][0]+10.)/9.)*smooth(y,634.,675.)
        z+=2.*smooth(y,576.,667.)
        if self.women:
            y-=2.65*smooth(y,635.,664.)*smooth(abs(x),49.,70.)
            # The pleats open outwards from the tiny gathers below the yoke.
            a=np.arctan2(abs(x)-self.a['shoulder'][0],z+4.)
            wave=1.08*bell((y-630.)/21.)*np.cos(a*8.+.067*y)
            x+=np.sign(x)*wave*np.sin(a)
            z+=wave*np.cos(a)
            tint(ob.data,(1.+wave[:,None]*.074)*np.array([1.,.99,.998]))
        # The yoke takes the top of the sleeve, leaving the elbow free
        # to rotate. Keep the far side of the cloth attached to the back.
        ax=self.a['shoulder'][0]
        for s,k in ((1,'L'),(-1,'R')):
            ids=np.flatnonzero(x*s>0)
            outer=smooth(x*s,ax-21.,ax+18.)
            sewn=smooth(y,high-64.,high+11.)*(1.-.68*outer)
            cap=1.37*sewn*(1.-sewn)
            shrug=np.minimum(sewn*.39,(.164+.083*bell((x*s-ax)/13.))*smooth(y,high-68.,high-12.))
            cap=np.minimum(cap,1.99*(sewn-shrug))
            free=1.-sewn
            fold=smooth(z,-19.,21.)*bell((y-529.)/39.)
            # A skinned vertex has four channels. Finish the elbow before the yoke.
            lower=smooth(y,np.minimum(574.+fold*22.,high-64.),488.-fold*25.)
            assign(ob,k,ids,dict(Torso=sewn-.5*cap-shrug,Cap=cap,Upper=free-.5*cap-lower,
                                 Yoke=shrug,Lower=lower))

    def finish(self,items):
        if not self.sport:
            # A long forelock needs extra space above the skull. It is
            # essential to shorten the *whole* cranium above the eyes.
            self.crown=max(v.co.z for ob in items if '•' in ob.name for v in ob.data.vertices)/self.unit
        for ob in items:
            part=ob['part']
            if part=='eye':continue
            mesh=ob.data
            raw=np.empty((len(mesh.vertices),3),'f')
            mesh.vertices.foreach_get('co',raw.ravel())
            name=ob.name.lower()
            if part=='arm':part='sleeve' if 'sleeves' in name else 'joint'
            if 'trousers' in name:part='pants'
            if 'shoe' in name or 'oxford' in name:part='shoe'
            p=self.project(front(raw)/self.unit,part)
            x,y,z=p.T
            if '•' in name:
                # All layers share the same fitted crown. Stretching each one to
                # the top separately would push the hair through its covering.
                if self.sport:y-=(y.max()-825.)*smooth(y,785.,820.)
                if self.key=='chef' and 'crop' in name:
                    # The tucked hair must sit inside the lower band,
                    # including the occipital locks at the back.
                    band=smooth(y-.13*z,754.,771.)
                    band*=1.-.79*smooth(z,-16.,30.)*smooth(y,789.,776.)
                    x*=1.-.084*band
                    z*=1.-.131*band
                    y-=10.4*smooth(y,780.,818.)
                if self.sport:
                    silver=smooth(abs(x),34.,47.)*bell((y-765.)/15.)
                    tint(mesh,1.+silver[:,None]*np.array([3.6,4.1,4.2]))
            elif name in ('head','lids and expression'):self.face(ob,p)
            elif part=='pants':
                fade=(1.13 if self.sport else 1.33)+.31*np.sin(np.arctan2(abs(x)-40.,z)*6.+.018*y)
                tint(mesh,fade[:,None]*np.array([1.06,1.04,1.09]))
                for s,k in ((1,'L'),(-1,'R')):
                    ids=np.flatnonzero((x*s>0)&(y<135.))
                    shoe=smooth(y,128.,78.)
                    assign(ob,k,ids,dict(Calf=1.-shoe,Shoe=shoe))
            elif part=='sleeve':self.sleeve(ob,p)
            elif part=='joint':
                level=self.a['wrist'][1]
                grip=smooth(y,level-17.,level-1.)
                axis=self.a['wrist'][0]-.081*(y-level)
                x+=(np.sign(x)*axis-x)*grip*.265
                z+=(self.a['wrist'][2]-.192*(y-level)-z)*grip*.237
                for s,k in ((1,'L'),(-1,'R')):
                    wrist=self.a['wrist'][1]
                    ids=np.flatnonzero((x*s>0)&(y>wrist-19.))
                    tight=smooth(y,wrist-19.,wrist-3.)
                    assign(ob,k,ids,dict(Hand=1.-tight,Lower=tight))
            elif part=='trunk':
                if self.key=='shirt':
                    # Knit ribs follow the sweater front, side seam and welt.
                    phase=np.arctan2(x,z*1.3)
                    grain=.078*np.cos(31*phase)+.05*np.sin(16*phase+.011*y)
                    tone=1.+grain*smooth(y,680.,586.)
                    tint(mesh,tone[:,None]*np.array([1.052,.997,1.00]))
                for s,k in ((1,'L'),(-1,'R')):
                    ids=np.flatnonzero((x*s>28.)&(y>588.)&(y<682.))
                    shrug=.164*smooth(y,589.,663.)*smooth(x*s,32.,73.)
                    assign(ob,k,ids,dict(Torso=1.-shrug,Yoke=shrug))
            raw[:]=atelier(p)*self.unit
            mesh.vertices.foreach_set('co',raw.ravel())
            mesh.update()
