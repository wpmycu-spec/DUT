"""Music club fitting. Coordinates use the common 2 mm Atelier space."""
import numpy as np
from registration import Standing as Base, atelier, front, smooth


def bell(t):
    return np.exp(-np.square(t))


def ramp(x,table):
    return np.interp(x,*zip(*table))


class Standing(Base):
    """Register the men's shirt patterns and bones to Jiangxu's body chart."""
    def __init__(self,tape,bones):
        self.tape=tape
        self.unit=tape['unit']
        self.a={k:front(q) for k,q in tape['anchors'].items()}
        self.h=tape['levels']
        self.scale=.798
        self.source={k:front(v[1])for k,v in bones.items()}
        self.bones=self._joints(bones)

    def _joints(self,bones):
        layout=super()._joints(bones)
        if self.tape['key'] in ('jiangxu','chenzhou','groom'):
            # The unused back hem channels articulate at the kneecap.
            # A gown still needs these channels for the back pleats.
            for side in ('L','R'):
                x,y,z=layout['Calf'+side][1]
                layout['Back'+side]=('Thigh'+side,(x,y,z),(x,y-26.,z))
        return layout

    def project(self,points,part):
        x,y,z=points.T
        s=np.sign(x)
        r=abs(x)
        a,h=self.a,self.h
        if part in ('head','tail','eye'):
            # A low forehead with a taller lower face. All orbital features
            # retain a single scale over the rigid, seated eye volume.
            eyeline=715.21
            offset=h['eye']-eyeline*self.scale
            up=ramp(y,[(470,557),(644,693),(673.58,h['chin']),
                       (697,697*self.scale+offset),(735,735*self.scale+offset),
                       (815.54,h['crown']),(850,849)])
            return np.column_stack((x*self.scale,up,z*self.scale-1.35))
        if part in ('joint','sleeve'):
            stations=['fingertip','palm','wrist','elbow','shoulder']
            source=np.array([[127.8,340.15,17.8],self.source['KnucklesL'],self.source['HandL'],
                             self.source['LowerL'],self.source['UpperL']])
            target=np.array([a[n] for n in stations])
            def at(rows,col):return np.interp(y,source[:,1],rows[:,col])
            up=at(target,1)+np.maximum(y-source[-1,1],0.)+.95*np.minimum(y-source[0,1],0.)
            x=s*(at(target,0)+(r-at(source,0))*.958)
            z=at(target,2)+(z-at(source,2))*.973
            return np.column_stack((x,up,z))
        if part in ('leg','jeans','shoe'):
            sy=self.source['ShoeL'][1]
            up=ramp(y,[(0,0),(sy,a['ankle'][1]),(241.455,a['knee'][1]),
                       (434.,h['hip']),(473.64,h['waist'])])
            if part=='shoe':
                # The toes fan out slightly from the ankle. Preserve sole
                # pitch and the true ground contacts underneath the toe box.
                dx=r-self.source['ShoeL'][0]
                f=(z-28.55)*self.tape['widths']['shoeLength']/122.41+24.
                x=s*(a['ankle'][0]+1.101*dx+.102*(f-a['ankle'][2]))
                z=f-.088*dx
                up+=3.4*smooth(up,0.,12.)*smooth(up,36.,15.)
                up+=4.6*smooth(z,49.,79.)*smooth(up,13.,26.)
                up+=2.8*smooth(z,76.,90.)*smooth(up,17.,5.)
            else:
                axis=ramp(y,[(sy,a['ankle'][0]),(241.455,a['knee'][0]),(434.,a['hip'][0])])
                f=ramp(y,[(sy,a['ankle'][2]),(241.455,a['knee'][2]),(434.,a['hip'][2])])
                dx=r-self.source['ShoeL'][0]
                if part=='jeans':
                    cuff=smooth(y,146,54)
                    blend=smooth(y,310,386)
                    scale=.945+.245*cuff+.137*bell((y-157)/66)+.035*bell((y-265.)/42.)
                    scale+=.111*bell((y-116.)/34.)-.20*smooth(y,86.,52.)
                    axis+=1.58*bell((y-143.)/52.)
                    x=s*((axis+dx*scale)*(1.-blend)+r*.94*blend)
                    z=z*(1.04+.245*bell((y-166)/86)+.317*cuff)+f
                    up-=cuff*(15.6-6.*smooth(z,-8,32))
                    up-=5.3*smooth(up,72.,35.)*smooth(z,8.,-24.)
                    z+=ramp(y,[(51,4.),(100,5.),(245,4.2),(320,6.),(397,9.8),(472,5.8)])
                    z+=11.*smooth(z,1.,34.)*bell((y-145.)/125.)*smooth(y,65.,105.)
                    z-=3.2*smooth(z,-8.,-31.)*bell((y-224.)/64.)
                    z-=2.3*smooth(z,6.,-20.)*bell((y-176.)/151.)
                    offset=abs(x)-axis
                    phase=np.arctan2(offset,z-f)
                    r=up-77.+offset*.41-s*5.
                    crease=5.2*bell((r-10)/9.)-5.32*bell(r/6.)+4.92*bell((r+12)/8.)
                    front=up-58.-.32*offset+4.*s
                    crease+=smooth(z,4.,29.)*(3.*bell((front-8.)/7.)-3.5*bell(front/6.))
                    gather=up-102.-.97*offset
                    crease+=smooth(z,2.,-25.)*(3.6*bell((gather-11.)/13.)-2.3*bell(gather/11.))
                    knee=up-236+12.*np.sin(phase)
                    crease+=(3.6*bell((knee-12)/12)-2.9*bell(knee/9))*smooth(z,31,-15)
                    wrinkle=up-258.-.87*offset
                    crease+=smooth(z,11.,-15.)*(2.45*bell((wrinkle-17.)/18.)-1.91*bell(wrinkle/16.))
                    taper=1.-smooth(up,307,370)
                    crease+=1.85*np.sin(4*phase-up*.013)*taper
                    x+=s*crease*np.sin(phase)
                    z+=crease*np.cos(phase)
                    up+=cuff*(2.26*np.sin(phase*3+s)+.85*np.cos(phase*5))
                else:
                    x=s*(axis+dx)
                    z+=f
            return np.column_stack((x,up,z))
        # Preserve the jacket opening while easing the shoulder line into
        # the neck. Stitches and pocket use exactly the same deformation.
        up=ramp(y,[(400,399),(421.45,h['hem']),(437.5,441),(502,516),
                   (600,621),(637.868,h['shoulder']),(650,h['clavicle']-5),
                   (667.5,h['neck']),(706.87,740)])
        x=x*(.943+.084*smooth(y,560,634)*smooth(r,25,62))
        z=z*(1.026+.081*smooth(y,611,516))
        # The tee, buttons, pick and pocket follow the same cut. Raise
        # the front opening toward the collar and let it flare at the hem.
        front=smooth(z,8,35)
        up+=19.*front*smooth(up,468,589)*smooth(up,704,632)
        x*=1.+.188*front*smooth(abs(x),55.,18.)*smooth(up,688,641)
        z+=front*4.4*smooth(up,603,422)
        # The back shoulder sits behind the head axis. Keep the front
        # plackets clear of the washed waistband and the pedal stroke.
        z+=front*(12.6*smooth(up,631.,437.)-7.1*bell((up-662.)/30.))
        z-=smooth(z,4.,-35.)*ramp(up,[(424,1.),(511,8.),(610,8.),(674,13.),(707,1.)])
        z-=4.6*smooth(up,653.,696.)*smooth(up,740.,720.)
        up+=7.6*bell((up-679.)/24.)*smooth(abs(x),17.,44.)*smooth(abs(x),90.,66.)
        return np.column_stack((x,up,z))

    def finish(self,items):
        for ob in items:
            part=ob['part']
            if part=='eye':continue
            mesh=ob.data
            src=np.empty((len(mesh.vertices),3),'f')
            mesh.vertices.foreach_get('co',src.ravel())
            name=ob.name
            if part=='arm':
                part='sleeve' if 'sleeves' in name else 'joint'
            if 'trousers' in name:part='jeans'
            if 'shoe' in name:part='shoe'
            points=self.project(front(src)/self.unit,part)
            if '•' in name and part=='head':
                points[:,1]-=(points[:,1].max()-self.h['crown'])*smooth(points[:,1],782,822)
                self.comb(mesh,points)
            if name in ('Head','Lids and expression'):
                self.portrait(ob,points)
                # The cheek runs into the chin in a single arc. Keep the
                # soft mental pad and the break below the lower lip.
                px,py,pz=points.T
                d=py-self.h['chin']
                center=smooth(pz,14.,28.)*bell(px/14.)
                pz-=center*(3.65*smooth(d,11.8,0.)+.6*smooth(d,4.,0.))
                pz+=center*(.48*bell((d-11.)/4.)+.79*bell((d-24.)/4.3))
                pz-=center*.34*bell((d-32.)/3.7)
                px*=1.-.037*bell((d-17.)/9.)*smooth(pz,0.,27.)
                if 'Lids' in name:
                    py+=smooth(d,29.,21.)*.32*np.sin(px*.22)
            if 'cotton tee' in name:self.cotton(ob,points)
            if part=='jeans':
                self.denim(ob,points)
                self.trousers(ob,points)
            if part=='sleeve':self.dropped_shoulder(ob,points)
            if part=='sleeve' or 'overshirt' in name:
                self.twill(mesh,points,part=='sleeve')
            if 'Forearms' in name:self.forearms(ob,points)
            if 'overshirt' in name:self.drape(ob,points)
            if 'overshirt' in name or 'cotton tee' in name:self.fronts(ob,points)
            if 'Wristband' in name:points[:,1]-=8.
            src[:]=atelier(points)*self.unit
            mesh.vertices.foreach_set('co',src.ravel())
            mesh.update()

    @staticmethod
    def blend(ob,ids,values):
        # Keep the strongest four contributors where the front darts cross
        # the centre seam. Mirror the distribution across the fly.
        groups=ob.vertex_groups
        for g in groups:g.remove(ids.tolist())
        keys=[groups.get(k) or groups.new(name=k) for k in values]
        for i,weights in zip(ids,np.stack(list(values.values()),axis=1)[ids]):
            picks=np.argsort(-weights)[:4]
            total=weights[picks].sum()
            for k in picks:
                if weights[k]>1.e-6:keys[k].add([int(i)],float(weights[k]/total),'REPLACE')

    def fronts(self,ob,p):
        # Fold towards the armhole, leaving the tucked cotton return
        # inside the waistband while the two plackets slide independently.
        x,y,z=p.T
        loose=self.tape['key']=='jiangxu'
        if loose:w=np.clip((600.-y)/186.,0.,1.)*smooth(z,-12.,40.)
        else:w=np.clip((605.-y)/192.,0.,1.)*smooth(z,-9.,37.)
        if 'cotton tee' in ob.name:w[:48]=0.
        width=32. if loose else 27.
        left=smooth(x,-width,width)
        Standing.blend(ob,np.flatnonzero(w>1.e-6),
                       {'Torso':1.-w,'FrontL':left*w,'FrontR':(1.-left)*w})

    def trousers(self,ob,p):
        # Place the centre of the knee on the same folded axis as the
        # field trousers. Leave room in the hollow behind the kneecap.
        x,y,z=p.T
        hem=307. if self.tape['key']=='jiangxu' else 289.
        bend=y-self.a['knee'][1]
        spread=63.+48.*smooth(z,9.,-19.)
        along=smooth(bend,-spread,spread)
        along+=(1.-along)*smooth(y,hem-48.,hem)
        support=.74*(1.-smooth(abs(bend),4.,63.))*smooth(z,-10.,19.)
        for sign,key in [(1,'L'),(-1,'R')]:
            ids=np.flatnonzero((sign*x>0.)&(abs(bend)<112.))
            self.weights(ob,key,ids,{'Calf':(1.-along)*(1.-support),
                'Thigh':along*(1.-support),'Back':support})
        # The lap lifts with the thigh. The belt and the top of the thigh
        # share a short fold instead of turning back through one another.
        left=smooth(x,-34.,34.)
        waist=.98*smooth(y,hem,438.)
        lap=waist*smooth(z,-16.,37.)*np.clip((602.-y)/189.,0.,1.)
        lap*=1.-.078*smooth(y,379.,419.)
        self.blend(ob,np.flatnonzero(y>hem),{'Torso':waist-lap,
            'ThighL':(1.-waist)*left,'ThighR':(1.-waist)*(1.-left),
            'FrontL':lap*left,'FrontR':lap*(1.-left)})

    @staticmethod
    def portrait(ob,p):
        x,y,z=p.T
        if 'Lids' in ob.name:
            lip=y<745
            x[lip]*=1.58
            z[lip]-=.018*x[lip]**2
            y[lip]+=.29*np.sin(.31*x[lip])+.0079*x[lip]**2
            brow=y>764.45
            y[brow]-=.278*(y[brow]-766.8)+.12
            z[brow]+=.24
        # Two shallow convex lip volumes and a soft labiomental crease.
        # Preserve the fitted orbital chord, nose bridge and earlobes.
        side=abs(x)
        front=smooth(z,13,33)
        x*=1.+front*.139*bell((y-724.)/8)*smooth(side,34,14)
        z+=front*bell(x/14.)*ramp(y,[
            (717.,.93),(722.,.35),(727.,-1.89),(731.,-3.35),
            (735.,-2.12),(738.,-2.39),(741.,-3.94),(745.,-3.37),
            (748.,-1.74),(751.,-1.51),(756.,-.54),(759.,0.)])
        z+=front*.59*bell(x/4.)*bell((y-748.)/2.6)
        if ob.name=='Head':
            # Separate the two terminal latitudes before the cast's
            # 1/16384 m position encoding. Leave both poles unchanged.
            levels=np.unique(y)
            for h,scale in ((levels[1],1.05),(levels[-2],3.25)):
                ring=y==h
                center=.5*(z[ring].max()+z[ring].min())
                x[ring]*=scale
                z[ring]=center+(z[ring]-center)*scale

    @staticmethod
    def cotton(ob,p):
        x,y,z=p.T
        # A soft clavicle and a neck slightly narrower under the jaw.
        neck=smooth(y,677.,703.)
        x*=1.-.097*neck
        x*=1.+.052*bell((y-687.)/8.)
        z+=1.16*bell((y-696.)/14.)*smooth(z,-9.,14.)
        z-=neck*(1.7+1.15*bell((y-705.)/8.))*smooth(z,3.,18.)
        # The white T tails hang below the black overshirt, with a
        # shorter bow at centre front and the longer rear panel.
        tail=smooth(y,497.,441.)
        ease=np.maximum(smooth(abs(x),28.,59.),smooth(z,5.,-29.))
        x*=1.+.056*tail*ease
        z*=1.+.067*tail*ease
        y-=tail*ease*(22.+2.*smooth(z,6,-36.))
        # The closure of the lower ring sits inside the waistband and
        # cannot bridge the exposed fly when viewed from the front.
        x[:48]*=.86
        z[:48]*=.56
        y[:48]+=2.8
        fold=y-486.+x*.47
        inside=smooth(z,36.,53.)*smooth(abs(x),48.,21.)
        line=2.66*bell((fold-10.)/12.)-2.31*bell(fold/7.)+1.82*bell((fold+12.)/8.)
        z+=line*inside
        shadow=.019*line*inside-.044*bell((x-4.)/14.)*bell((y-519.)/49.)*inside
        Standing.tint(ob.data,shadow[:,None]*np.array([1.,1.,.9]))

    @staticmethod
    def comb(mesh,p):
        x,y,z=p.T
        # The lower locks curl against the trapezius. Slim the fall
        # behind the jaw and turn the tips back out above the collar.
        x*=1.-.112*bell((y-814.)/13.)
        x-=2.63*bell((y-808.)/24.)
        z+=4.1*smooth(z,4.,-31.)*smooth(y,785.,805.)
        nape=smooth(y,742.,707.)
        x*=1.-nape*(.174+.166*bell((y-720.)/13.))
        z-=nape*4.2*smooth(z,4.,-18.)
        x*=1.+.060*bell((y-725.)/16.)*smooth(z,-26.,0.)
        # Keep both edges of the tiny glint ribbons in distinct cells
        # of the compressed position grid. Only tapered tips are affected.
        edges=np.empty((len(mesh.edges),2),'i')
        mesh.edges.foreach_get('vertices',edges.ravel())
        a,b=edges.T
        delta=p[b]-p[a]
        size=np.linalg.norm(delta,axis=1)
        tiny=(size<.058)&(size>1.e-8)
        d=delta[tiny]*(.5*(.058/size[tiny]-1.))[:,None]
        np.add.at(p,a[tiny],-d)
        np.add.at(p,b[tiny],d)
        # Restrained broken sheen across the swept forehead and the back.
        light=.48+.38*np.cos(.39*x-.32*z)+.14*np.cos(1.7*x+.69*z)
        band=bell((y-795.-3.5*np.sin(.117*x)-1.9*np.sin(.22*z))/6.2)
        crest=bell((y-814.-.086*z-.083*x)/4.8)
        secondary=bell((y-765.+.23*x+5.*np.cos(.18*z))/7.2)
        shine=.148*light*band+.071*crest+.079*light*secondary
        shine+=.012*smooth(y,692.,735.)+.024*bell((y-710.)/9.)*light
        Standing.tint(mesh,shine[:,None]*np.array([1.,.965,.97]))

    @staticmethod
    def tint(mesh,add):
        layer=mesh.color_attributes['Tint']
        paint=np.empty((len(mesh.loops),4),'f')
        index=np.empty(len(mesh.loops),'i')
        mesh.loops.foreach_get('vertex_index',index)
        layer.data.foreach_get('color',paint.ravel())
        rgb=paint[:,:3]**(1./2.2)
        paint[:,:3]=np.clip(rgb+add[index],0,1)**2.2
        layer.data.foreach_set('color',paint.ravel())

    def denim(self,ob,p):
        from jiangxu_fabric import bind
        bind(ob,p)
        mesh=ob.data
        x,y,z=p.T
        u=np.abs(x)-39
        weave=np.sin(.23*u+.02*y)+.48*np.sin(.47*u-.019*y)
        sun=bell((u+5.)/26.)*smooth(z,11,37)
        roll=bell((y-72)/27.)+.52*bell((y-244)/37.)
        arcs=y-77+u*.41-np.sign(x)*5.
        turn=.087*bell((arcs-10)/7.)-.142*bell(arcs/7.)+.075*bell((arcs+12)/8.)
        shade=.116*sun+.032*weave-.041*roll-.086*smooth(y,344,417)+turn
        shade+=.066*bell((u-8)/19)*smooth(z,-18,-34)
        shade-=.058*bell((np.abs(u)-23)/5.)*bell((y-265)/150)
        shade+=.069*bell((y-272.)/82.)*smooth(z,4.,37.)
        shade-=.057*bell((y-239.-u*.6)/12.)*smooth(z,17.,-17.)
        shade+=.049*bell((y-221.-u*.63)/14.)*smooth(z,17.,-17.)
        self.tint(mesh,np.array([.166,.151,.117])+shade[:,None])

    def dropped_shoulder(self,ob,p):
        # Recut the set-in sleeve as 17 oblique rings, keeping the woven
        # piping on the original cuff topology. Each side has its own arm.
        rings=[(556,94,26.5,28.5,13),(548,94,27,29,13),(546,94,29,30,13),
               (546.8,94,31.3,32.3,13),(555,93.7,31,32,12.8),(555.8,93.7,30.8,32,12.8),
               (557,93.4,30.6,31.8,12.5),(560,93,30.,31.5,12.5),
               (582,90,28.4,30,11),(606,87,25.8,28,10),(627,83,24,27,8),
               (644,79,22,25,7),(655,77,20,22.5,6),(664,74,18,20,6),
               (671,71,15,17,6),(675.5,68,12,14,5),(678.8,62,8,10,5)]
        panels=p.reshape(2,len(rings),28,3)
        a=np.arange(28)*np.pi/14.
        u,c=np.sin(a),np.cos(a)
        for panel in panels:
            sign=np.sign(panel[0,0,0])
            for i,(y,x,w,d,f) in enumerate(rings):
                loose=1.-smooth(y,585,665)
                k=(.66*np.sin(6*a+y*.04)+.48*np.sin(3*a+y*.021))*loose
                panel[i,:,0]=sign*(x+u*(w+k))
                rise=4.14*smooth(y,640.,673.)
                panel[i,:,1]=y+rise+u*(8.6*smooth(y,612,547)-.93*smooth(y,620,679))-.8*c+k
                panel[i,:,2]=c*(d+k)-f
        x,y,z=p.T
        for sign,side in ((1,'L'),(-1,'R')):
            ids=np.flatnonzero(sign*x>0)
            outside=smooth(sign*x,52,83)
            crown=smooth(y,612,679)
            travel=1.-crown*(1.-.918*outside)
            travel*=1.-.28*bell((y-645.)/10.)*(1.-outside)
            shrug=(.322-.106*smooth(y,647,682))*smooth(y,614,648)*outside
            lower=.37*(1.-smooth(y,532,574))
            self.weights(ob,side,ids,{'Torso':(1-travel)**2*(1-shrug),
                'Yoke':shrug,'Cap':2.*travel*(1.-travel)*(1.-shrug),
                'Upper':travel**2*(1.-shrug)-lower,'Lower':lower})

    @staticmethod
    def weights(ob,side,ids,values):
        groups=ob.vertex_groups
        for group in groups:
            if group.name=='Torso' or group.name.endswith(side):
                group.remove([int(i) for i in ids])
        for key,w in values.items():
            name=key if key=='Torso' else key+side
            group=groups.get(name) or groups.new(name=name)
            for index in ids[w[ids]>1.e-6]:
                group.add([int(index)],float(w[index]),'REPLACE')

    def forearms(self,ob,p):
        x,y,z=p.T
        # The arm cap is entirely inside the sleeve even in a high reach.
        # Share its transition with the lower woven edge at the elbow.
        shorten=smooth(y,546,611)
        x-=np.sign(x)*bell((y-505.)/31.)*(1.9+3.8*smooth(abs(x),85.,109.))
        x+=np.sign(x)*bell((y-383.)/19.)*3.4
        for sign,side in ((1,'L'),(-1,'R')):
            ids=np.flatnonzero((x*sign>0)&(y>499))
            center=sign*ramp(y,[(536,93),(609,84)])
            x[ids]+=((center-x)*shorten*.29)[ids]
            z[ids]+=((-11-z)*shorten*.29)[ids]
            y[ids]-=shorten[ids]*24.
            upper=smooth(y,494,574)
            self.weights(ob,side,ids,{'Lower':1.-upper,'Upper':upper})

    @staticmethod
    def twill(mesh,p,sleeve):
        x,y,z=p.T
        if sleeve:
            across=np.arctan2(abs(x)-88.,z+10.)
            weave=.014*np.sin(5.*across+.025*y)-.011*np.sin(7.*across-.017*y)
            shade=.05*bell((y-648.)/29.)+.027*bell((y-557.)/12.)
        else:
            across=abs(x)
            weave=.014*np.cos(.224*across+.023*y)+.02*np.sin(.145*across-.016*y)
            shade=.05*bell((y-674.)/22.)+.021*bell((y-431.)/12.)
            shade+=.019*bell((across-36.)/7.)
        Standing.tint(mesh,np.array([.046,.041,.031])+(weave+shade)[:,None])

    def drape(self,ob,p):
        x,y,z=p.T
        # Upper yoke and seam move together. Keep the collar, the necklace
        # and the patch pocket anchored to the chest during a high reach.
        r=abs(x)
        y+=smooth(r,39,77)*smooth(y,621,661)*3.7
        # Fit a soft uninterrupted trapezius down from the stand collar.
        # Each station describes the cut height and the dressed envelope.
        line=[(13,700,701),(23,701,704),(29,694,702),(34,692,699),
              (42,694,696),(50,691,692),(56,692,690),(61,689,688),
              (67,689,685),(73,682,682),(76,680,679),(82,651,652)]
        cut,peak=(ramp(r,[(v[0],v[j])for v in line])for j in (1,2))
        y+=(peak-cut)*smooth(y,637,686)
        y-=.78*np.maximum(y-peak,0.)*smooth(r,22.,34.)
        # Roll the rear collar edge into the shirt. Open the small front
        # lapel bevel where the two facets turn toward the neck.
        z+=2.38*smooth(z,-40.,-46.)*bell((y-686.)/5.4)
        y+=.19*bell((r-16.2)/.29)*bell((y-671.4)/.54)*smooth(z,35.,39.)
        for s,key in ((1,'L'),(-1,'R')):
            share=.283*smooth(s*x,36,81)*smooth(y,605,684)
            ids=np.flatnonzero(share>1.e-5)
            self.weights(ob,key,ids,{'Torso':1-share,'Yoke':share})
