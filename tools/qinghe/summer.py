"""Fit the two active summer outfits to their own neutral pose charts.

Project body landmarks before binding. Finish in left/up/forward space, with
a separate local axis for long bones so the wrist and knee keep their volume.
"""
import numpy as np
from registration import Standing as Base, atelier, front, smooth


def ramp(a,points):
    return np.interp(a,*zip(*points))


def bell(x):
    return np.exp(-x*x)


def tint(mesh,value):
    """Tint in linear vertex space while keeping the drawn highlights."""
    index=np.empty(len(mesh.loops),'i')
    mesh.loops.foreach_get('vertex_index',index)
    paint=np.empty((len(index),4),'f')
    layer=mesh.color_attributes['Tint']
    layer.data.foreach_get('color',paint.ravel())
    paint[:,:3]=np.clip(paint[:,:3]*value[index],0.,1.)
    layer.data.foreach_set('color',paint.ravel())


def assign(ob,side,ids,weights):
    groups=ob.vertex_groups
    for group in groups:
        if group.name=='Torso' or group.name.endswith(side):
            group.remove(ids.tolist())
    for key,w in weights.items():
        name=key if key=='Torso' else key+side
        target=groups.get(name) or groups.new(name=name)
        for i in ids[w[ids]>1.e-6]:
            target.add([int(i)],float(w[i]),'REPLACE')


class Standing(Base):
    head_scale=.926

    def __init__(self,tape,bones):
        self.tape=tape
        self.unit=tape['unit']
        self.a={k:front(v) for k,v in tape['anchors'].items()}
        self.h=tape['levels']
        self.scale=self.head_scale
        self.source={k:front(v[1]) for k,v in bones.items()}
        self.bones=self._joints(bones)

    def head(self,x,y,z):
        h=self.h
        # Keep the corneas and both lids rigidly seated. Alter the rise
        # above the brow and the length of the lower face independently.
        eye=h['eye']-719.34*self.scale
        up=ramp(y,[(590,609),(654,666),(675.4,h['chin']),
                   (696,696*self.scale+eye),(744,744*self.scale+eye),(824.51,h['crown']),(859,856)])
        return np.column_stack((x*self.scale,up,z*self.scale-1.25))

    def arm(self,x,y,z):
        keys=['fingertip','palm','wrist','elbow','shoulder']
        src=np.array([[112.,340.1,17.],self.source['KnucklesL'],
            self.source['HandL'],self.source['LowerL'],self.source['UpperL']])
        dst=np.array([self.a[k] for k in keys])
        def at(t,i):
            return np.interp(y,src[:,1],t[:,i])
        rise=at(dst,1)+np.minimum(y-src[0,1],0.)+np.maximum(y-src[-1,1],0.)
        hold=smooth(y,472.,409.)
        r=ramp(y,[(340,.92),(420,.96),(480,.94),(526,1.03),(551,1.02),(592,.84)])
        x=np.sign(x)*(at(dst,0)+(np.abs(x)-at(src,0))*r)
        z=at(dst,2)+(z-at(src,2))*(.987-.079*hold)
        return np.column_stack((x,rise,z))

    def legs(self,x,y,z,kind):
        s=np.sign(x)
        a=self.a
        cy=self.source['CalfL'][1]
        up=ramp(y,[(0,0),(46.84953,a['ankle'][1]),(117.8,self.h['sock']),
            (cy,a['knee'][1]),(349.,self.h['hem']+1),(434.,self.h['hip']),(514.8,self.h['waist'])])
        leg=np.abs(x)-self.source['ThighL'][0]
        if kind=='shoe':
            heel,toe=a['heel'][2],a['toe'][2]
            z=heel+(z+27.9)*(toe-heel)/104.7
            x=s*(a['ankle'][0]+leg*1.062+.044*(z-3.))
            z-=.038*leg
            up+=3.1*bell((z-66.)/19.)*smooth(up,48,17)*smooth(up,0,11)
        elif kind=='denim':
            # The two cuffs are siblings of their own thighs, while the
            # waistband stays on the trunk. Broaden the pockets near the hip.
            up+=smooth(y,419.,350.)*(3.8*(np.abs(x)-37.)/33.-.019*z)
            x=x*ramp(up,[(383.,1.104),(403,1.10),(449,1.078),(482,1.103),(525,1.112)])
            z=z*ramp(up,[(394.,1.16),(432.,1.145),(479.,1.112),(525.,1.01)])
            z+=smooth(up,490,390)*4.9-.5
        else:
            shift=ramp(up,[(0,29.),(118,29.),(168,32.2),(201,32.5),(245,30.2),
                (274,26.5),(300,26.),(347,29.8),(398,36.3),(451,a['hip'][0])])
            width=ramp(up,[(0,1.),(117,.91),(183,1.026),(215,1.022),(241,1.041),(264,1.012),
                (282,1.044),(331,1.01),(389,1.052),(406,1.017)])
            x=s*(shift+leg*width)
            z=z*ramp(up,[(34,1.084),(134,.97),(189,1.073),(271,1.054),(309,1.117),(395,1.079)])
            z+=ramp(up,[(54,-10),(125,-9.),(194,-6.5),(227,-4.),(274,4.),
                        (334,6.15),(381,5.2),(417,4.)])
        return np.column_stack((x,up,z))

    def project(self,p,part):
        x,y,z=p.T
        if part in ('head','tail','eye'):return self.head(x,y,z)
        if part in ('joint','arm'):return self.arm(x,y,z)
        if part in ('leg','denim','shoe'):return self.legs(x,y,z,part)
        up=ramp(y,[(478,499),(490.5,513),(508,529),(581,592),(615,621),(637.868,641),
                   (651,656),(676,680),(706.88,715)])
        f=smooth(y,684.,637.)
        shift=ramp(y,[(470,1.119),(527,1.103),(585,1.056),(620,1.059),(647,1.)])
        x*=1.+(shift-1)*f
        z*=1.+f*(.117+.018*smooth(z,2.,39.))
        return np.column_stack((x,up,z))

    @staticmethod
    def hair(ob,p):
        x,y,z=p.T
        r=abs(x)
        if 'slides' in ob.name:
            y+=3.2+.172*(-x-47)
            return
        side=smooth(r,30.,60.)
        # Tuck the clipped side over the ear. Leave asymmetric flyaways in
        # front, with the ends curving back under the jaw at the nape.
        behind=smooth(z,43.,9.)*smooth(z,-75.,-35.)
        gather=side*bell((y-728.)/30.)*behind*np.where(x<0,1.,.61)
        z-=22.5*gather
        x*=1.-.095*gather-.061*side*bell((y-750.)/47.)
        # Curve the skirt of the cut out underneath the ear, then turn
        # the last few centimetres towards the cheek instead of a hard V.
        x+=np.sign(x)*side*(6.4*bell((y-699.)/27.)-2.4*bell((y-727.)/17.))
        y+=6.73*smooth(y,705.,666.)*smooth(r,53.,18.)
        y+=9.*smooth(y,732.,664.)+2.8*smooth(z,19.,60.)*bell((y-749)/18)
        y+=(825.-y.max())*smooth(y,776.,821.)
        y-=5.1*bell((x-1.)/23.)*bell((y-757.)/27.)*smooth(z,54.,67.)
        x+=3.72*np.sin((y-746.)*.050)*smooth(z,48,69)*smooth(y,799,754)
        x*=1.-.05*smooth(y,709.,674.)
        line=y-773.+.27*abs(x)+.061*z+2.4*np.cos(.177*x-.023*y)
        glints=(.25*bell(line/9.)+.29*bell((line-4.)/2.1))*smooth(z,-72.,25.)
        strand=.059*np.sin(x*.41+z*.36+y*.131)+.043*np.cos(x*.37-y*.29)
        edge=bell((y-696.)/22.)
        tint(ob.data,(.934+glints+strand-.12*edge)[:,None]*np.array([1.03,1.,.971]))

    @staticmethod
    def face(ob,p):
        x,y,z=p.T
        if 'Auricle' in ob.name:
            x+=np.sign(x)*3.7;z+=3.43
            return
        # Lift the apple of the cheek, preserve the nose tip's convexity,
        # round the two lip planes and retain a small hollow under the lip.
        x+=np.sign(x)*1.32*bell((y-699.)/11.4)*smooth(abs(x),14.,30.)*smooth(z,6.,44.)
        z+=1.17*bell((abs(x)-29.)/13.)*bell((y-713.)/12.)*smooth(z,19.,50.)
        z+=.62*bell(x/7.1)*bell((y-720.)/6.2)*smooth(z,40.,58.)
        z+=(.91*bell((y-703.8)/1.9)+.81*bell((y-698.7)/2.1)-
            .33*bell((y-696.)/1.8))*bell(x/10.)*smooth(z,34.,45.)

    @staticmethod
    def sleeve(ob,p):
        # The inside of the turned hem has a real opening. Slope the
        # shoulder apex into the hood and the lower edge away from the elbow.
        rim=[(577,77,20.,24.,6),(568,77.2,20.2,24.5,6),(566,77.,22.6,27.,6),
             (566.9,77.,22.9,27.7,6),(573.7,76.,22.5,27.7,5.6),(574.3,76.,22.4,27.6,5.5),
             (575.,75.8,22.32,27.4,5.5),(578,75.2,21.9,27.,5.3),(591,73.,21.4,26.,5.),
             (605,70.,20.6,25.3,4.5),(618,67.6,19.7,23.9,4.1),(629,65.5,17.5,21.8,3.7),
             (636,63.6,15.6,19.,3.3),(641,61.6,13.4,16.,3.1),
             (644.8,59.,11.,13.,2.9),(647.3,56.,8.,10.,2.6),(649.5,53.,5.,8.,2.5)]
        a=np.arange(28)*np.pi/14.
        u,c=np.sin(a),np.cos(a)
        for panel in p.reshape(2,len(rim),28,3):
            s=np.sign(panel[0,0,0])
            for i,(h,cx,w,d,cy) in enumerate(rim):
                loose=smooth(h,643,589)
                folds=(.68*np.sin(a*4.+h*.063)+.61*np.cos(a*7.-h*.035))*loose
                panel[i,:,0]=s*(cx+u*(w+folds))
                panel[i,:,1]=h+u*(7.35*smooth(h,611,566)-1.96*smooth(h,612,648))-.78*c+.91*folds
                panel[i,:,2]=c*(d+folds)-cy
        x,y,z=p.T
        for s,k in ((1,'L'),(-1,'R')):
            ids=np.flatnonzero(x*s>0)
            outside=smooth(x*s,49.,80.)
            attached=smooth(y,577,647)*(1.-.665*outside)
            travel=1.-attached
            cap=1.34*travel*(1-travel)
            shrug=.146*smooth(x*s,35.,62.)*smooth(y,577.,633.)
            shrug+=.091*bell((x*s-64.)/12.3)*smooth(y,592.,643.)
            shrug+=.054*smooth(x*s,71.,49.)*bell((y-606.)/15.)
            shrug=np.minimum(.89*attached,shrug)
            cap=np.minimum(cap,1.96*(attached-shrug))
            assign(ob,k,ids,dict(Torso=attached-.5*cap-shrug,Cap=cap,Upper=travel-.5*cap,Yoke=shrug))

    @staticmethod
    def yoke(ob,p):
        x,y,z=p.T
        for s,k in ((1,'L'),(-1,'R')):
            ids=np.flatnonzero((x*s>27)&(y>579)&(y<665))
            shrug=.143*smooth(x*s,30.,58.)*smooth(y,584.,646.)*smooth(y,668.,654.)
            assign(ob,k,ids,dict(Torso=1.-shrug,Yoke=shrug))

    @staticmethod
    def forearm(ob,p):
        x,y,z=p.T
        for s,k in ((1,'L'),(-1,'R')):
            ids=np.flatnonzero((x*s>0)&(y>490))
            x+=s*np.where(x*s>0.,1.,0.)*smooth(x*s,73.,52.)*smooth(y,553.,588.)*8.15
            upper=smooth(y,507.,560.)
            assign(ob,k,ids,dict(Upper=upper,Lower=1.-upper))

    def finish(self,items):
        for ob in items:
            part=ob['part']
            if part=='eye':continue
            mesh=ob.data
            raw=np.empty((len(mesh.vertices),3),'f')
            mesh.vertices.foreach_get('co',raw.ravel())
            label=ob.name.lower()
            if 'shoe' in label:part='shoe'
            if 'shorts' in label:part='denim'
            p=self.project(front(raw)/self.unit,part)
            if '•' in label:self.hair(ob,p)
            if label in ('head','lids and expression','auricle'):self.face(ob,p)
            if 'sleeves' in label:self.sleeve(ob,p)
            if 'forearms' in label:self.forearm(ob,p)
            if 'hood' in label:self.hood(ob,p)
            if 'jacket' in label or 'cotton tee' in label or 'hood' in label:self.yoke(ob,p)
            if 'anatomical leg' in label or part=='denim':self.lap(ob,p,part=='denim')
            if part=='denim':self.shorts(ob,p)
            raw[:]=atelier(p)*self.unit
            mesh.vertices.foreach_set('co',raw.ravel())
            mesh.update()

    @staticmethod
    def hood(ob,p):
        x,y,z=p.T
        rib=smooth(z,-12.,-47.)*smooth(y,657.,615.)
        z-=rib*(5.+5.77*bell((y-612.)/16.)+2.18*np.cos(.172*x-.1*y))
        y+=rib*(.136*(623.-y)+3.83*bell((x-4.)/13.))

    def lap(self,ob,p,denim):
        x,y,z=p.T
        if denim:
            # Round the cut above the fly and carry each lined turn-up
            # round the leg intact. Shorten the front rise on the lap.
            up=self.h['hem']
            x*=1.-.068*smooth(y,477.,516.)
            z*=1.-.085*smooth(y,492.,522.)*smooth(z,-3.,-35.)
            axis=smooth(y,up+10.,up+54.)
            w=smooth(z,-42.,27.)
            transfer=smooth(y,up+14.,up+66.-24.*w)
            hold=(1.-transfer)
            face=smooth(z,-1.,38.)*np.clip((up+110.-y)/91.,0.,1.)*transfer
            share=smooth(x,-.61-15.*axis,.61+15.*axis)
            weights={'Torso':transfer-face,'FrontL':hold*share,'FrontR':hold*(1.-share),
                     'BackL':face}
            ids=np.arange(len(x))
        else:
            # Local muscle relief inside the turn-up leaves the lower
            # thigh silhouette intact. Blend into the free knee gradually.
            inner=smooth(abs(x),30.,2.)*smooth(y,355.,398.)
            x+=np.sign(x)*4.25*inner
            bend=np.clip((y-285.)/113.,0.,1.)
            f=.35*smooth(y,284.,399.)+.65*bend
            f*=1.-.24*bell((y-355.)/26.)*smooth(z,-2.,36.)
            if self.tape['key']=='taotao':
                f+=(1.-f)*smooth(y,359.,389.)
            # Preserve the patellar blend below the upper-thigh correction.
            calf=smooth(y,self.a['knee'][1]+47.,self.a['knee'][1]-47.)
            ids=np.flatnonzero(y>284.)
            weights={}
            for k,s in (('L',1),('R',-1)):
                side=(x*s>0)
                weights['Calf'+k]=side*calf
                weights['Thigh'+k]=side*(1.-f-calf)
                weights['Front'+k]=side*f
        groups=ob.vertex_groups
        for group in groups:group.remove(ids.tolist())
        for name,weight in weights.items():
            group=groups.get(name) or groups.new(name=name)
            for i in ids[weight[ids]>1.e-7]:group.add([int(i)],float(weight[i]),'REPLACE')

    @staticmethod
    def shorts(ob,p):
        import jiangxu_fabric
        x,y,z=p.T
        # Keep the leg panels in separate halves of the twill; the pocket
        # topstitch and the waist facing share the same continuous phase.
        jiangxu_fabric.bind(ob,p,summer=True)
        fade=bell((abs(x)-35.)/24.)*smooth(z,0.,45.)
        pleat=(y-463.)+.34*abs(x)+3.*np.sin(.14*x)
        shade=.12*fade+.084*bell((pleat-4.)/4.)-.135*bell(pleat/6.)
        shade-=.092*bell((abs(x)-61.)/7.)+.12*bell((y-508.)/19.)
        shade+=.048*np.cos(.18*x+.015*y)+.075*smooth(y,426.,406.)
        tint(ob.data,(1.19+shade)[:,None]*np.array([1.26,1.15,1.04]))
