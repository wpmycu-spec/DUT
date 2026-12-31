"""Fit the ceremonial guards, including the seated shuttle driver."""
import numpy as np
from registration import front, atelier, smooth
from summer import Standing as Campus, ramp, bell, assign, tint
from jiangxu import Standing as Menswear


def build(plan,info,mode):
    from patrol_style import portrait
    from outfit import Dresser
    import apparel
    items=portrait(plan,info,mode=='clay')
    if mode!='clay':
        items+=apparel.build(plan['key'],skin='#'+info.skin)
    if mode not in ('face','clay','study'):
        kit=Dresser(plan['key'],info)
        kit.colours.update(pants='27354C' if info.male else '28364E',
                           cuff='1E293D',thread='637899',seam='475B78',
                           sole='161825',quarter='24273A',toe='353848',welt='363749',
                           insignia='E7EFFB',polished='A8BDDC',face='23324E')
        items+=kit.dress()
    return items


class Standing(Campus):
    def __init__(self,tape,bones):
        self.female=tape['key']=='guardF'
        self.head_scale=.877 if self.female else .815
        super().__init__(tape,bones)
        for s in ('L','R'):
            _,knee,ankle=self.bones['Calf'+s]
            self.bones['Back'+s]=('Thigh'+s,knee,ankle)

    def project(self,p,part):
        x,y,z=p.T
        h=self.h
        if part in ('head','eye','tail','hat'):
            eye=h['eye']-(718.71 if self.female else 715.7)*self.scale
            up=ramp(y,[(524,566),(655,693),(675.4 if self.female else 673.6,h['chin']),
                       (694,694*self.scale+eye),(737,737*self.scale+eye),
                       (819 if self.female else 804,825),(854,855)])
            x=x*self.scale
            z=z*self.scale-1.1
            if part=='hat':
                x*=.947 if self.female else .925
                z*=.942 if self.female else .919
                up-=4.6 if self.female else 3.6
            return np.column_stack((x,up,z))
        if part in ('joint','sleeve'):
            if self.female:return self.arm(x,y,z)
            return Menswear.project(self,p,part)
        if part in ('leg','pants','shoe'):
            return self.legs(x,y,z,part)
        up=ramp(y,[(409,h['hem']-17),(426.5,h['hem']),(458,h['waist']+5),
                   (514,528),(590,606),(637.87,h['shoulder']),
                   (650.49,h['clavicle']),(665,h['neck']),(706.88,h['chin']+24.)])
        shoulder=bell((y-627.)/74.)
        waist=bell((y-523.)/42.)
        width=1.036+.143*shoulder-.063*waist
        if self.female:
            width=1.074+.147*shoulder-.086*waist
            z=z*(1.117-.061*waist)+11.8*bell((y-582.)/41.)*smooth(z,1.,36.)
        else:
            z=z*(1.046+.096*shoulder)
        x=x*width
        outside=smooth(abs(x),40.,84.)*smooth(up,618.,682.)
        up-=14.2*outside
        up+=4.2*bell((abs(x)-57.)/11.)*smooth(up,630.,680.)
        # Ease the bottom of the button band over the seated waistband.
        z+=2.36*smooth(z,26.,41.)*bell(x/26.)*bell((up-495.)/48.)
        neck=smooth(up,681.,716.)
        x*=1.-(.228 if self.female else .193)*neck
        z*=1.-.068*neck
        return np.column_stack((x,up,z))

    def legs(self,x,y,z,part):
        ankle,knee,hip=(self.a[k] for k in ('ankle','knee','hip'))
        levels=[0,self.source['ShoeL'][1],241.455,434.,473.64]
        up=np.interp(y,levels,[0,ankle[1],knee[1],hip[1],self.h['waist']])
        s=np.sign(x)
        r=abs(x)-self.source['ShoeL'][0]
        if part=='shoe':
            tip=self.a['toe'][2]
            f=(z-(24.43 if self.female else 28.55))*self.tape['widths']['shoeLength']/(104.72 if self.female else 122.41)+.5*(tip+self.a['heel'][2])
            x=s*(ankle[0]+1.031*r+.078*(f-ankle[2]))
            z=f-.069*r
            up+=1.31*bell((z-tip+11.)/12.)*smooth(y,17.,5.)
        else:
            axis=np.interp(y,levels[1:4],[ankle[0],knee[0],hip[0]])
            ahead=np.interp(y,levels[1:4],[ankle[2],knee[2],hip[2]])
            if part=='pants':
                # Pressed crease, two shallow breaks behind the knee and
                # the bias of the bottom hem over the vamp of the oxford.
                blend=smooth(y,277.,379.)
                flare=bell((y-170.)/90.)
                scale=1.009+.11*flare+.064*bell((y-66.)/47.)
                width=1.098 if self.female else .971
                x=s*((axis+r*scale)*(1.-blend)+abs(x)*width*blend)
                z=z*(1.024+.161*flare+.122*smooth(y,127.,68.))+ahead+2.1
                phase=np.arctan2(abs(x)-axis,z-ahead)
                knee=up-243.+7.*np.sin(phase)
                cuff=up-74.+.33*r
                fold=(1.62*bell((knee-11.)/9.)-2.6*bell(knee/7.)+1.1*bell((knee+11.)/6.))*smooth(z,14.,-18.)
                fold+=2.1*bell((cuff-7.)/7.)-2.5*bell(cuff/5.)+1.33*bell((cuff+9.)/7.)
                fold+=1.45*bell(np.sin(phase)/.20)*smooth(y,356.,318.)
                x+=s*np.sin(phase)*fold
                z+=np.cos(phase)*fold
                up+=smooth(y,111.,50.)*(1.8+2.6*np.cos(phase))
                z-=4.2*smooth(y,106.,55.)*smooth(z,3.,-14.)
            else:
                x=s*(ankle[0]+r)
                z=z+ahead
        return np.column_stack((x,up,z))

    def face(self,p):
        x,y,z=p.T
        eye=self.h['eye']
        k=y-eye
        f=smooth(z,13.,33.)
        jaw=bell((k+30.)/12.)
        if self.female:
            x*=1.-.044*jaw
            z+=.89*bell((k+16.)/5.)*f*bell(x/6.1)
            z+=.71*bell((k+37.)/5.)*f*bell(x/11.)
            y+=.59*bell((k-13.)/5.)*bell((abs(x)-21.)/8.)*f
        else:
            x*=1.+.106*jaw
            z+=(1.67*bell((k+15.)/6.)+1.15*bell((k+9.)/11.))*f*bell(x/7.)
            z+=1.35*bell((k+37.)/5.)*f*bell(x/11.)
            z-=.47*bell((k+22.)/6.)*f*bell((abs(x)-16.)/8.)
            y+=.94*bell((k-12.)/5.)*bell((abs(x)-23.)/9.)*f

    def sleeve(self,ob,p):
        x,y,z=p.T
        shoulder=self.h['shoulder']
        wrist=self.a['wrist'][1]
        ax=self.a['shoulder'][0]
        rim=smooth(y,wrist+31.,wrist+9.)
        y+=4.1*rim
        y+=4.7*smooth(y,shoulder-46.,shoulder+3.)*smooth(abs(x),ax+24.,ax+7.)
        y+=.381*np.clip(ax+9.-abs(x),0.,32.)*smooth(y,shoulder-42.,shoulder+11.)
        z+=1.87*smooth(y,shoulder-86.,shoulder+4.)
        for s,k in ((1,'L'),(-1,'R')):
            ids=np.flatnonzero(x*s>0)
            outer=smooth(x*s,ax-21.,ax+18.)
            sewn=smooth(y,shoulder-64.,shoulder+11.)*(1.-.68*outer)
            shrug=np.minimum(sewn*.39,(.164+.08*bell((x*s-ax)/13.))*smooth(y,shoulder-68.,shoulder-12.))
            cap=np.minimum(1.37*sewn*(1.-sewn),1.99*(sewn-shrug))
            bend=self.a['elbow'][1]
            fold=smooth(z,-17.,16.)
            lower=smooth(y,bend+71.+fold*23.,bend-68.-fold*26.)*smooth(y,shoulder-64.,shoulder-84.)
            assign(ob,k,ids,dict(Torso=sewn-.5*cap-shrug,Cap=cap,Upper=1.-sewn-.5*cap-lower,
                                 Yoke=shrug,Lower=lower))

    def trousers(self,ob,p):
        from linyue import waist
        from wenyu import fold
        ob.vertex_groups.clear()
        def group(name):
            return ob.vertex_groups.get(name) or ob.vertex_groups.new(name=name)
        hip,knee=self.h['hip'],self.a['knee'][1]
        for i,(x,h,z) in enumerate(p):
            s='L' if x>=0. else 'R'
            if h>hip-61.:
                fit=waist((x,-z,h-hip+430.),True)
            elif h>hip-78.:
                gap=4.+18.*smooth(h,hip-78.,hip-35.)
                left=smooth(x,-gap,gap)
                fit={'ThighL':left,'ThighR':1.-left}
            elif h>144.:
                t=fold(h,knee,58.+43.*smooth(z,17.,-17.))
                cap=.79*(1.-smooth(abs(h-knee),4.,57.))*smooth(z,-10.,19.)
                fit={'Thigh'+s:t*(1.-cap),'Calf'+s:(1.-t)*(1.-cap),'Back'+s:cap}
            else:
                shoe=1.-fold(h,88.,53.)
                fit={'Calf'+s:1.-shoe,'Shoe'+s:shoe}
            for key,w in fit.items():
                if w>1.e-6:group(key).add([i],float(w),'REPLACE')

    def finish(self,items):
        for ob in items:
            part=ob['part']
            if part=='eye':continue
            mesh=ob.data
            raw=np.empty((len(mesh.vertices),3),'f')
            mesh.vertices.foreach_get('co',raw.ravel())
            name=ob.name.lower()
            if part=='arm':part='sleeve' if 'sleeves' in name else 'joint'
            if 'trousers' in name:part='pants'
            if 'oxford' in name:part='shoe'
            if 'service cap' in name:part='hat'
            p=self.project(front(raw)/self.unit,part)
            x,y,z=p.T
            if '•' in name:
                y-=(y.max()-825.)*smooth(y,786.,820.)
                # Light from the cap brim falls across the shorter temple
                # locks. Keeps the strands distinct in the two middle LODs.
                sheen=bell((y-775.+.16*abs(z))/9.)*smooth(abs(x),22.,50.)
                tint(mesh,1.+sheen[:,None]*np.array([.68,.61,.68]))
            elif name in ('head','lids and expression'):self.face(p)
            elif part=='pants':
                fade=1.07+.215*np.sin(np.arctan2(abs(x)-40.,z)*6.+.014*y)
                tint(mesh,fade[:,None]*np.array([1.04,1.02,1.03]))
                self.trousers(ob,p)
            elif part=='sleeve':
                self.sleeve(ob,p)
                shade=1.+.055*bell((y-598.)/59.)-.073*bell((y-528.)/26.)
                tint(mesh,shade[:,None]*np.array([1.09,1.11,1.105]))
            elif part=='joint':
                level=self.a['wrist'][1]
                grip=smooth(y,level-17.,level-1.)
                axis=self.a['wrist'][0]-.081*(y-level)
                x+=(np.sign(x)*axis-x)*grip*.265
                z+=(self.a['wrist'][2]-.192*(y-level)-z)*grip*.237
                for s,k in ((1,'L'),(-1,'R')):
                    ids=np.flatnonzero((x*s>0)&(y>level-19.))
                    tight=smooth(y,level-19.,level-3.)
                    assign(ob,k,ids,dict(Hand=1.-tight,Lower=tight))
            elif part=='trunk':
                fall=bell((y-517.)/80.)
                phase=np.arctan2(abs(x),z)
                grain=(.02*np.cos(13.*phase+.017*y)+.029*np.sin(22.*phase-.017*y))*fall
                shade=1.+grain-.11*bell((y-441.)/13.)-.09*bell((y-644.)/24.)
                tint(mesh,shade[:,None]*np.array([1.09,1.11,1.105]))
                for s,k in ((1,'L'),(-1,'R')):
                    ids=np.flatnonzero(((x>=0.)if s>0 else(x<0.))&(y<585.))
                    lift=.798*smooth(z,-20.,31.)*np.clip((582.-y)/(582.-self.h['hem']),0.,1.)
                    assign(ob,k,ids,dict(Torso=1.-lift,Front=lift))
                    ids=np.flatnonzero((x*s>29.)&(y>588.)&(y<704.))
                    shrug=.164*smooth(y,589.,663.)*smooth(x*s,32.,73.)
                    assign(ob,k,ids,dict(Torso=1.-shrug,Yoke=shrug))
            raw[:]=atelier(p)*self.unit
            mesh.vertices.foreach_set('co',raw.ravel())
            mesh.update()
