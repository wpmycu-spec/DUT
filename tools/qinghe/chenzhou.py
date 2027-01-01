"""Fit the photographer's Oxford shirt, turned sleeves and chinos in 2 mm units."""
import numpy as np
from jiangxu import Standing as Tailored, bell, ramp
from registration import front, atelier, smooth


class Standing(Tailored):
    """Reuse the men's set-in shoulder, with a higher wrist and shorter forearm."""
    def __init__(self,tape,bones):
        self.tape=tape
        self.unit=tape['unit']
        self.a={k:front(q) for k,q in tape['anchors'].items()}
        self.h=tape['levels']
        self.scale=.761
        self.source={k:front(v[1])for k,v in bones.items()}
        self.bones=self._joints(bones)

    def project(self,points,part):
        if part in ('head','tail','eye'):
            x,y,z=points.T
            offset=self.h['eye']-714.93*self.scale
            up=ramp(y,[(470,557),(644,693),(673.73,self.h['chin']),
                       (697,697*self.scale+offset),(735,735*self.scale+offset),
                       (812.94,self.h['crown']),(850,852)])
            return np.column_stack((x*self.scale,up,z*self.scale+.4))
        result=super().project(points,part)
        x,y,z=result.T
        if part=='trunk':
            chest=smooth(z,4,32)
            opening=smooth(abs(x),49.,20.)*chest
            x*=1.-.122*opening*smooth(y,690,625)
            z-=5.3*chest*smooth(y,590,442)
            z+=smooth(z,0.,-41.)*ramp(y,[(400,9.),(491,5.3),(600,3.1),(685,1.1)])
            y-=3.2*smooth(y,720,680)*smooth(y,584,642)
            z-=5.55*bell((y-612.)/88.)+4.5*chest*smooth(y,526.,429.)
            y-=4.7*smooth(z,2.,-38.)*smooth(y,495.,407.)
        return result

    def finish(self,items):
        for ob in items:
            part=ob['part']
            if part=='eye':continue
            mesh=ob.data
            src=np.empty((len(mesh.vertices),3),'f')
            mesh.vertices.foreach_get('co',src.ravel())
            name=ob.name
            if part=='arm':part='joint'
            if 'shoe' in name or 'oxford' in name:part='shoe'
            p=self.project(front(src)/self.unit,part)
            if '•' in name and part=='head':self.comb(mesh,p)
            if name in ('Head','Lids and expression'):
                self.portrait(ob,p)
                # Tuck the tip of the jaw back under the lip. The lip
                # return keeps a highlight in the three-quarter view.
                x,y,z=p.T
                d=y-self.h['chin']
                low=smooth(z,11.,27.)
                mid=low*bell(x/13.)
                z-=mid*(3.38*smooth(d,13.,0.)+.67*smooth(d,4.,0.))
                z+=mid*(.39*bell((d-13.)/4.)+.89*bell((d-21.)/2.3))
                z-=mid*.38*bell((d-32.)/4.3)
                if 'Lids' in name:
                    y+=.33*bell((d-18.)/4.)*smooth(abs(x),3.,9.)
                else:
                    x*=1.+.034*bell((d-13.)/8.)*low
            if 'cotton tee' in name:
                self.cotton(ob,p)
                x,y,z=p.T
                neck=smooth(y,678.,705.)*smooth(y,733.,703.)
                x*=1.-.064*neck
                z+=neck*1.54*smooth(z,-6.,14.)
                # Taper the nape below the ear, leaving the Oxford collar
                # and the underside of the jaw in their fitted positions.
                rise=smooth(y,686.,724.)*smooth(y,756.,724.)
                back=smooth(z,3.,-21.)
                z+=5.2*rise*back
                x*=1.-.033*rise*back
                warmth=smooth(y,689.,720.)*smooth(y,752.,729.)
                self.tint(mesh,warmth[:,None]*np.array([.042,.009,.025]))
            if 'trousers' in name:
                self.chino(ob,p)
                self.trousers(ob,p)
            if 'cuffs' in name:self.rolled(ob,p)
            if 'Forearms' in name:self.forearms(ob,p)
            if 'overshirt' in name:
                self.drape(ob,p)
                self.oxford(mesh,p)
            if 'overshirt' in name or 'cotton tee' in name:self.fronts(ob,p)
            if 'Wristband' in name:
                x,y,z=p.T
                y[:]=448.6+.88*(y-456.)-.277*(x-98.)
                x[:]=96.+.925*(x-98.)
                z[:]=10.+.988*(z-9.)
            if part=='shoe':
                x,y,z=p.T
                x[:]=np.sign(x)*(38.5+.955*(abs(x)-38.5))
                z-=.65
                y-=3.68*smooth(z,59.,87.)*smooth(y,15.,28.)
                self.ankle(ob,p,True)
            src[:]=atelier(p)*self.unit
            mesh.vertices.foreach_set('co',src.ravel())
            mesh.update()

    def portrait(self,ob,p):
        x,y,z=p.T
        y-=3.
        super().portrait(ob,p)
        y+=3.
        if 'Lids' in ob.name:
            brow=y>766.4
            y[brow]=771.65+.78*(y[brow]-769.)+.78*smooth(abs(x[brow]),20.,7.)
            z[brow]+=.54
            # Give the capped lash and crease a finite projected bevel.
            # The lash tip uses a 4-point diamond. Widen its tapered
            # sidewalls enough that both survive 1/16384 m encoding.
            x+=np.sign(x)*(abs(x)-26.664)*2.1*bell((abs(x)-26.664)/.056)*bell((y-763.97)/.21)
            y+=.014*bell((abs(x)-18.42)/.25)*bell((y-755.76)/.2)
        else:
            x[y==np.unique(y)[1]]*=1.38
        base=bell((y-734.)/7.)*smooth(z,18.,32.)
        x*=1.-.042*base
        z+=.37*base*bell(x/12.)
        profile=bell(x/9.)*smooth(z,16.,31.)
        y-=2.*profile*bell((y-751.)/6.)
        y-=3.1*bell((y-741.)/6.25)*smooth(abs(x),17.,8.)*smooth(z,21.,32.)
        z+=profile*ramp(y,[(719.,-.25),(726.,-1.73),(732.,-1.29),(735.,-1.75),
                            (737.,-2.06),(738.4,-2.22),(739.,-1.36),(740.,-.95),
                            (742.,-.47),(746.,-.81),(748.,.73),(750.,.86),(753.,.36),(758.,0.)])
        if 'Lids' in ob.name:
            y-=.45*bell((y-740.)/4.6)*smooth(abs(x),3.,8.)
            z+=.046*bell((y-740.)/4.6)

    def cotton(self,ob,p):
        x,y,z=p.T
        super().cotton(ob,p)
        ease=np.maximum(smooth(abs(x),28.,59.),smooth(z,5.,-29.))
        y+=13.*smooth(y,628.,670.)*smooth(y,714.,686.)*smooth(z,-7.,29.)
        z-=2.*smooth(y,681.,702.)
        y+=21.2*ease*smooth(y,496.,421.)
        x*=1.-.082*ease*smooth(y,491.,440.)
        z*=1.-.069*ease*smooth(y,499.,432.)

    def comb(self,mesh,p):
        x,y,z=p.T
        y-=(y.max()-self.h['crown'])*smooth(y,777,822)
        y+=3.45*bell((y-807.)/10.)*smooth(y,824.,818.)
        x*=1.-.105*bell((y-811.)/16.)
        # Keep the undercut inside the soft outer wave at each temple.
        x*=1.-.054*bell((y-780.)/18.)
        z+=.89*bell((y-805.)/14.)*smooth(z,-4.,25.)
        x-=1.21*bell((y-805.)/17.)
        z+=3.72*bell((y-788.)/23.)*smooth(z,1.,-32.)
        z+=5.2*smooth(z,-4.,-38.)*smooth(y,783.,810.)
        x*=1.-.086*smooth(y,756,725)
        edges=np.empty((len(mesh.edges),2),'i')
        mesh.edges.foreach_get('vertices',edges.ravel())
        a,b=edges.T
        delta=p[b]-p[a]
        size=np.linalg.norm(delta,axis=1)
        tiny=(size<.058)&(size>1.e-8)
        shift=delta[tiny]*(.5*(.058/size[tiny]-1.))[:,None]
        np.add.at(p,a[tiny],-shift)
        np.add.at(p,b[tiny],shift)
        light=.48+.31*np.cos(.33*x-.35*z)+.21*np.cos(1.24*x+.74*z)
        band=bell((y-795.-3.2*np.sin(.127*x)-2.3*np.sin(.19*z))/5.5)
        crest=bell((y-813.-.082*z-.077*x)/4.5)
        low=bell((y-767.+.28*x+5.*np.cos(.19*z))/6.9)
        self.tint(mesh,(.14*light*band+.058*crest+.048*light*low)[:,None]*np.array([1.,.964,.96]))

    def chino(self,ob,p):
        x,y,z=p.T
        s=np.sign(x)
        axis=ramp(y,[(46,38.5),(240,39.5),(420,39)])
        u=abs(x)-axis
        edge=smooth(y,322,397)
        scale=ramp(y,[(50,1.03),(80,1.15),(122,1.17),(190,1.01),(241,.963),(320,.958),(396,.925)])
        scale*=ramp(y,[(48,.86),(70,.94),(150,.96),(230,.95),(310,.913),(368,.93),(390,.97)])
        x[:]=s*((axis+u*scale)*(1-edge)+.909*edge*abs(x))
        x-=s*ramp(y,[(48,1.5),(170,2.2),(290,2.1),(357,1.8),(390,0.)])*smooth(abs(x),12.,38.)
        cuff=smooth(y,118,51)
        z*=1.017+.197*bell((y-136)/98.)+.142*cuff+.081*bell((y-236.)/36.)
        z+=ramp(y,[(51,2.),(120,2.6),(243,2.),(308,4.1),(385,5.2),(468,3.4)])
        z+=6.5*smooth(z,0.,27.)*bell((y-161)/110.)
        z-=4.1*smooth(z,4.,30.)*bell((y-268.)/96.)
        z+=6.*smooth(z,8.,-24.)*smooth(y,292.,388.)
        z-=3.1*smooth(z,8.,-24.)*bell((y-209.)/54.)
        y-=cuff*(10.95-11.8*smooth(z,-19,30.))
        x+=s*cuff*.084*(abs(x)-39.5)
        angle=np.arctan2(u,z+3.)
        a=y-77.+.50*u-4.*s
        b=y-62.-.42*u+4.*s
        k=y-243.+.67*u
        roll=4.17*bell((a-10)/10.)-4.12*bell(a/6.)+3.79*bell((a+12)/7.)
        roll+=(2.6*bell((b-8)/8)-2.4*bell(b/5.7))*smooth(z,3,25)
        fold=(3.80*bell((k-11.)/12.)-2.52*bell(k/11.))*smooth(z,34,-19.)
        fold+=smooth(z,12.,-22.)*(3.6*bell((k+15.)/12.)-2.8*bell((k+27.)/14.))
        fall=.97*np.sin(4*angle-y*.018)*smooth(y,385,310)
        roll*=.77
        x+=s*(roll+fold+fall)*np.sin(angle)
        z+=(roll+fold+fall)*np.cos(angle)
        y+=cuff*(1.65*np.sin(3*angle+s)+.62*np.cos(5*angle))
        z-=.82*bell((y-383.)/2.)*bell((abs(x)-1.7)/.49)*smooth(z,34.,43.)
        # Soft oblique folding around the lap and pressed crease.
        dart=y-365.-s*.15*u-.88*u
        line=.94*bell((dart-7.)/8.)-.72*bell(dart/6.)
        z+=line*smooth(z,6.,27.)*smooth(y,386.,366.)
        shade=.024*roll+.024*fold+.038*bell((u-5.)/17.)*smooth(z,13.,36.)
        tuck=bell((u+3.-1.4*np.sin(.017*y))/4.7)*smooth(z,9.,29.)*smooth(y,381.,295.)*smooth(y,68.,157.)
        z+=1.16*tuck
        shade+=.04*tuck+.04*line*smooth(z,5.,29.)*smooth(y,388.,366.)
        shade+=.025*np.sin(.185*u+.011*y)-.082*smooth(y,372,421)
        shade-=.035*bell((abs(u)-22.)/7.)*bell((y-235.)/127.)
        self.tint(ob.data,shade[:,None]*np.array([1.,.92,.86]))
        ease=smooth(y,90.,49.)
        x+=s*ease*(abs(x)-39.)*.065
        y+=ease*3.1*smooth(z,-30.,11.)
        z+=ease*(z+6.)*.076
        self.ankle(ob,p,False)

    def ankle(self,ob,p,shoe):
        # Keep the heel cup and the lowest turned hem on the same support
        # while the calf changes angle. Ease into the calf above the instep.
        x,y,z=p.T
        lock=np.ones(len(y)) if shoe else smooth(y,99.,53.)
        for s,key in ((1,'L'),(-1,'R')):
            ids=np.flatnonzero((s*x>0)&(y<110.))
            self.weights(ob,key,ids,{'Calf':1.-lock,'Shoe':lock})

    def rolled(self,ob,p):
        # The two returns form a single sleeve from cuff to upper arm.
        rings=[(525,94,18,20,7),(510,94.5,18.7,20.9,4),(508.8,94.5,21,23,4),
               (509.7,94.5,23,25,4),(511.5,94.5,23.5,25.2,4.3),(518,94.4,24.,26.,5),
               (529,94.2,25.9,27.1,8),(535,94.2,27.4,28.8,9),
               (536,94.2,27,28,9),(536.5,94.2,24.7,26.2,9),
               (537.5,94,22.7,24.6,10),(542,93.5,22.5,25.2,11),
               (547,93.6,24.8,26.1,12),(553,93,25.7,27.8,13),(559,92,25.8,28.7,13),
               (566,91,25.65,28.2,12),(574,90,25.35,27.8,11),(587,88.8,25.1,27.6,11),
               (606,87,24.56,27.1,10),(629,83,23.6,26.2,9),(643,79,22.2,24.6,8),
               (655,76,19.5,21.4,8),(663,73,16.5,18.4,7),(670,68,13.4,14.5,6),
               (674.5,62,7.3,10.6,6)]
        a=np.arange(28)*np.pi/14.
        u,c=np.sin(a),np.cos(a)
        tones=[]
        for panel in p.reshape(2,len(rings),28,3):
            sign=np.sign(panel[0,0,0])
            for i,(y,x,w,d,f) in enumerate(rings):
                loose=smooth(y,651,591)
                fold=bell((y-548)/21)
                wave=.51*np.sin(5*a+y*.039)+.35*np.sin(3*a+y*.025)
                crumple=1.13*np.sin(3*a+.24*y)+.77*np.cos(2*a-.42*y)
                dart=y-548.+11.*u+3.3*c
                ridge=1.7*bell((dart-8.)/7.)-1.44*bell(dart/4.8)
                k=(wave+fold*crumple)*loose+ridge*smooth(y,535,543)
                roll=(4.2*u+3.55*c)*smooth(y,563,536)
                x-=2.2*bell((y-608.)/31.)
                rise=6.9*smooth(y,629.,676.)-1.14*u*smooth(y,645.,671.)
                rise+=2.55*bell((y-662.)/10.)
                panel[i,:,0]=sign*(x+u*(w+k))
                panel[i,:,1]=y+rise+roll+k*1.13-.33*c
                panel[i,:,2]=c*(d+k)-f
                tones.append(.03*wave+.065*crumple*fold+.039*ridge+.051*bell((y-520.)/13.)
                             -.071*bell((y-538.)/4.)+.029*bell((y-643.)/16.))
        self.tint(ob.data,np.array(tones).reshape(-1,1)*np.array([1.,.95,.92]))
        x,y,z=p.T
        for s,key in ((1,'L'),(-1,'R')):
            ids=np.flatnonzero(s*x>0)
            outside=smooth(s*x,52,83)
            crown=smooth(y,608,675)
            travel=1.-crown*(1.-.918*outside)
            travel*=1.-.28*bell((y-641.)/10.)*(1.-outside)
            shrug=(.32-.077*smooth(y,643,678))*smooth(y,610,644)*outside
            lower=1.-smooth(y,519,569)
            self.weights(ob,key,ids,{'Torso':(1-travel)**2*(1-shrug),
                'Yoke':shrug,'Cap':2.*travel*(1.-travel)*(1.-shrug),
                'Upper':travel**2*(1.-shrug)-lower,'Lower':lower})

    def forearms(self,ob,p):
        x,y,z=p.T
        x+=np.sign(x)*bell((y-393.)/19.)*3.4
        for s,key in ((1,'L'),(-1,'R')):
            ids=np.flatnonzero((s*x>0)&(y>484))
            inset=smooth(y,480,537)
            x[ids]+=((s*94.-x)*inset*.19)[ids]
            z[ids]+=((-6.-z)*inset*.19)[ids]
            self.weights(ob,key,ids,{'Lower':np.ones(len(y))})
        # Terminate the arm inside the turned cuff, before its lining cap.
        fade=smooth(y,494.,530.)
        x+=fade*(np.sign(x)*94.-x)*.16
        z+=smooth(y,520.,555.)*(-4.-z)*.38
        y[:]=np.minimum(y,495.)+np.maximum(y-495.,0.)*.325

    def oxford(self,mesh,p):
        x,y,z=p.T
        r=abs(x)
        collar=smooth(y,644.,701.)*smooth(r,57.,24.)
        y+=collar*(9.1+1.35*smooth(z,1.,-28.))
        y+=4.1*bell((y-667.)/20.)*smooth(r,63.,42.)*smooth(z,-7.,21.)
        # Keep the folded lapel return above its facing after compression.
        y+=.18*bell((r-16.12)/.31)*bell((y-673.1)/1.32)*smooth(z,34.,36.)
        y+=.092*bell((r-16.68)/.28)*bell((y-673.8)/.7)*smooth(z,34.,36.)
        # Relax the bevel at the two lapel tips.
        corner=bell((r-15.887)/.097)*bell((y-672.89)/.18)*bell((z-36.585)/.21)
        y+=.144*corner
        z+=.147*corner
        corner=bell((r-16.322)/.104)*bell((y-673.401)/.134)*bell((z-36.505)/.27)
        x+=np.sign(x)*.04*corner
        y-=.08*corner
        z+=.13*corner
        # Taper into the raised crown instead of exposing the lining.
        y+=2.75*bell((y-674.)/11.)*smooth(r,49.,68.)
        y+=1.61*bell((r-31.)/9.)*bell((y-700.)/9.)
        z-=.55*bell((y-695.)/12.)*smooth(z,-8.,-20.)
        y-=3.2*smooth(y,473.,420.)+6.4*smooth(y,459.,407.)*smooth(z,2.,-31.)
        # All 23 shirt bands have a 61-point outer panel with a matching
        # return. Keep the upper lining on the inner side of the sloped yoke.
        lining=p[:23*122].reshape(23,122,3)[:,61:,:]
        lining[:,:,1]-=2.55*smooth(lining[:,:,1],645.,693.)
        soft=.016*np.cos(.265*r+.017*y)+.016*np.sin(.145*r-.016*y)
        # The shoulder pleat opens into a soft diagonal below the armpit.
        dart=y-514.+1.13*(r-39.)
        wing=bell((r-62.)/14.)*smooth(z,8.,38.)
        crease=1.7*bell((dart-14.)/16.)-1.38*bell(dart/10.)
        z+=wing*crease
        soft+=.021*wing*crease
        soft+=.010*np.cos(1.17*x+.41*y)
        shade=.037*bell((y-673.)/23.)+.022*bell((y-425.)/11.)
        shade+=.024*bell((r-33.)/7.)-.014*bell((r-72.)/8.)
        self.tint(mesh,(soft+shade)[:,None]*np.array([1.,.97,.92]))
