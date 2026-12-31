"""Taotao: rolled baseball jacket, bound track shorts and a raised chignon.

The upright cut is on the same two-millimetre grid as the standing drawing.
The exposed crown, rather than the top of the knot, sets the actor scale.
"""
import numpy as np
from summer import Standing as Summer, assign, ramp, bell, tint
from registration import smooth


class Standing(Summer):
    head_scale=.91

    def head(self,x,y,z):
        eye=self.h['eye']-717.82*self.scale
        up=ramp(y,[(612,631),(650,673),(675.6,698.),
                   (698,eye+698*self.scale),(741,eye+741*self.scale),
                   (777,796),(814,825),(862.25,857),(875,868)])
        return np.column_stack((x*self.scale,up,z*self.scale-1.15))

    def project(self,p,part):
        x,y,z=p.T
        if part in ('head','tail','eye'):return self.head(x,y,z)
        if part in ('joint','arm'):return self.arm(x,y,z)
        if part in ('leg','denim','shoe'):return self.legs(x,y,z,part)
        up=ramp(y,[(449,476),(453,480),(470,496),(490,516),(515,539),(565,587),
                   (609,624),(637.87,649),(651,668),(668,687),(706.88,727)])
        shift=ramp(y,[(451,1.103),(487,1.104),(526,1.101),(558,1.108),(610,1.126),
                       (642,1.137),(665,1.056),(680,1.041),(704,1.036)])
        depth=ramp(y,[(451,1.017),(484,1.056),(510,1.091),(590,1.108),(619,1.107),
                       (646,1.10),(669,1.036),(685,1.011)])
        return np.column_stack((x*shift,up,z*depth))

    def legs(self,x,y,z,part):
        ankle,knee,hip=[self.a[k] for k in ('ankle','knee','hip')]
        h=self.h
        sign=np.sign(x)
        rise=ramp(y,[(0,0),(46.84953,ankle[1]),(132.,h['sock']),
                   (self.source['CalfL'][1],knee[1]),(359.,h['hem']),
                   (434.,hip[1]),(514.83,h['waist'])])
        if part=='shoe':
            dx=abs(x)-self.source['ThighL'][0]
            z=-42.+(z+27.93)*127./104.72
            x=sign*(28.+1.086*dx+.068*(z+6.))
            z-=.03*dx
            rise+=1.85*bell((z-70.)/14.)*smooth(rise,0.,8.)
        elif part=='denim':
            # A bound scallop at each outseam. It starts rising near the
            # side, leaving the two central arcs nearly level.
            x=x*ramp(rise,[(394.,1.107),(432.,1.085),(468.,1.095),(514.,1.146),(536.,1.207)])
            z=z*ramp(rise,[(396.,1.116),(444.,1.12),(480.,1.08),(536.,1.046)])
            z+=smooth(rise,493.,399.)*(4.+2.23*smooth(z,14.,41.))-.9
            tuck=bell((rise-483.)/21.)
            x*=1.-.09*tuck
            z*=1.-.136*tuck*smooth(z,-1.,-39.)
            z-=2.2*bell((rise-432.)/17.)*smooth(z,-16.,-38.)
            curve=1.8*bell((abs(x)-11.)/17.)+4.4*smooth(abs(x),49.,77.)
            rise+=smooth(rise,442.,400.)*(curve-.036*z)
        else:
            leg=abs(x)-self.source['ThighL'][0]
            center=ramp(rise,[(0.,28.),(100.,28.),(139.,29.5),(202.,34.2),(235.,33.5),
                        (263.,30.6),(281.,29.),(306.,29.3),(356.,35.1),(398.,37.),(454.,37.8)])
            width=ramp(rise,[(55.,1.012),(135.,.952),(179.,.997),(216.,1.06),
                        (245.,1.07),(270.,1.025),(282.,1.036),(322.,1.),(377.,1.028),(416.,1.052)])
            x=sign*(center+leg*width)
            z=z*ramp(rise,[(45.,1.12),(132.,.977),(199.,1.053),(254.,1.029),
                        (281.,1.088),(313.,1.118),(373.,1.137),(415.,1.101)])
            z+=ramp(rise,[(0.,-10.),(133.,-9.7),(194.,-7.2),(247.,-1.8),(267.,3.3),
                        (282.,6.1),(328.,5.5),(382.,4.8),(417.,2.6)])
        return np.column_stack((x,rise,z))

    @staticmethod
    def hair(ob,p):
        x,y,z=p.T
        band='scrunchie' in ob.name
        knot='Wound knot' in ob.name
        if knot:
            # Restore the roundness of the coil after fitting the head.
            # The knot is lifted behind the top of the skull, off its axis.
            u=(y-y.min())/np.ptp(y)
            y[:]=795.+62.*u
            z[:]=-59.+.914*(z-.5*(z.min()+z.max()))
            x[:]=-2.6+x*1.072+1.83*np.sin(.104*z+.059*y)
            crown=.37*bell((y-843+.28*abs(x)+.108*z)/7.)
            tint(ob.data,(1.26+crown+.097*np.sin(.402*x-.29*y))[:,None]*np.array([1.,1.089,1.105]))
            return
        fold=smooth(y,781.,828.)*smooth(z,25.,-34.)
        z-=fold*(7.3+.056*(y-828.))
        x+=-2.*fold+2.15*np.sin(.072*y+.043*z)*fold
        if band:
            x*=1.087
            z=1.038*z-1.95
            y+=1.63*np.sin(.24*x+.13*z)-1.45
            light=1.07+.2*np.sin(.34*x+.17*z)
            tint(ob.data,light[:,None]*np.array([1.16,.97,1.03]))
            return
        # Flatten the part over the temples and roll the hair behind the
        # ear. A longer lock on the unpinned side sweeps across the cheek.
        temple=smooth(abs(x),29.,58.)*bell((y-753.)/22.)
        z-=15.*temple*bell((z-8.)/17.)
        x*=1.-.096*temple*bell((z+3.)/25.)
        nape=smooth(z,1.,-38.)*smooth(y,737.,689.)
        y+=4.8*nape
        fringe=smooth(z,32.,60.)*smooth(y,804.,775.)
        y+=fringe*(3.5*bell((y-756.)/19.)-2.85*bell((y-702.)/24.)*(x>0))
        x+=fringe*(2.78*np.cos((y-730.)*.065)+1.16)
        z-=5.3*fringe*bell((y-772.)/25.)
        y+=(825.-max(y))*smooth(y,790.,817.)
        # Break the hairline at the temples with alternating fibres.
        x+=.81*np.sin((z+.51*y)*.31)*smooth(y,786.,739.)*smooth(abs(x),38.,53.)
        rear=smooth(z,-22.,-62.)
        z+=3.82*rear*smooth(y,775.,728.)
        y-=3.72*rear*bell((y-720.)/13.)
        arc=y-788.+.323*abs(x)+.047*z+2.4*np.sin(.21*x-.063*z)
        spec=(.194*bell(arc/10.)+.217*bell((arc-1.6)/1.93))*smooth(z,-52.,21.)
        streak=.12*np.cos(.36*x+.094*y+.16*z)+.064*np.sin(.29*z+.37*y-.14*x)
        shade=1.19+spec*1.59+streak+.24*bell((y-837.)/17.)-.088*bell((y-730.)/21.)
        tint(ob.data,shade[:,None]*np.array([.97,1.049,1.051]))

    @staticmethod
    def face(ob,p):
        x,y,z=p.T
        if 'Auricle' in ob.name:
            x+=np.sign(x)*3.76
            z+=4.05
            y+=.3
            return
        # A slightly longer lower face and a short bridge with a soft
        # highlight give a more defined profile under the pulled-back part.
        front=smooth(z,20.,43.)
        x*=1.+.043*bell((y-714.)/14.)*front
        y-=2.08*bell((y-721.)/9.7)*bell(x/16.)*front
        z+=1.35*bell((abs(x)-25.)/12.)*bell((y-730.)/10.)*front
        z+=1.16*bell(x/6.4)*bell((y-735.)/6.2)*front
        z+=(.71*bell((y-722.)/1.8)+.88*bell((y-716.)/2.35)
            -.45*bell((y-713.)/2.4))*bell(x/10.)*front
        y+=.59*np.tanh(x*.117)*bell((y-721.)/4.)*bell(x/12.)*front

    @staticmethod
    def sleeve(ob,p):
        # Directly follow the measured sleeve cards from the gathered
        # wrist up to the raglan panel. Keep the side seam on one grain.
        rows=[
            (452.5,102,14,15.9,-1), (454,102,18,19,-.8), (455,101.8,21,21.5,-.8),
            (457.8,101.6,23.1,23.3,-.4),(461.2,101.2,24.6,24.1,-.1),(466,100.7,26.2,26.5,.25),
            (474,99.7,26.9,27.4,1.2),(482,98.5,26.6,27.3,2.2),(493,96,25,26,3.1),
            (504,93.6,23.9,25,4.4),(516,91.2,23.2,24.8,6.2),(524,89.6,22.9,24.4,7.4),
            (530,88,22.7,24.6,8.3),(534,87.6,22.8,24.9,8.7),(539,86.5,23,25.3,9.),
            (546,85.7,22.9,25.4,8.9),(556,84,22.4,25.4,8.35),(558,83.6,22.4,25.5,8.2),
            (571,81,22.45,25.8,7.6),(590,78.3,22.1,25.6,6.8),(609,74.9,21.3,25,5.7),
            (626,71.3,20.4,24,4.65),(640,68.6,18.3,22.1,3.7),(650,65,15.9,19,2.9),
            (656.8,60.8,13.2,15.3,2.5),(660.8,56.3,9.4,11,2.35),(663.,52.7,5.9,8.3,2.)]
        cuff=[(441.,12.,13.4),(433.,12.5,13.7),(432.4,14.4,16.),(433.4,14.9,16.4),
              (438.6,15.3,16.8),(439.6,15.47,17.1),(446.8,15.84,17.7),(447.8,15.89,17.8),
              (453.6,16.2,18.2),(454.5,15.83,17.85),(454.7,13.,15.7)]
        for panel in p.reshape((2,1108,3)):
            side=np.sign(panel[0,0])
            a=np.arange(28)*np.pi/14.
            u,c=np.sin(a),np.cos(a)
            for i,(h,cx,w,d,b) in enumerate(rows):
                gather=bell((h-462.)/19.)
                elbow=bell((h-524.)/18.)
                wave=1.14*np.sin(5*a+.062*h)+.89*np.cos(7*a-.038*h)
                fold=(.31+.91*gather+.34*elbow)*wave*smooth(h,661,610)
                fold+=1.73*gather*np.cos(4*a-.075*h)
                slope=.162*u*w+1.06*c-1.9*u*smooth(h,616.,652.)
                ring=panel[i*28:i*28+28]
                ring[:,0]=side*(cx+(w+fold)*u)
                ring[:,1]=h+slope+.71*fold
                ring[:,2]=(d+fold)*c-b
            a=np.arange(32)*np.pi/16.
            u,c=np.sin(a),np.cos(a)
            ribs=.16*np.cos(16.*a)
            for i,(h,w,d) in enumerate(cuff):
                ring=panel[756+32*i:756+32*i+32]
                ring[:,0]=side*(102.8-.091*(h-433.)+(w+ribs)*u)
                ring[:,1]=h+.147*u*w+1.42*c
                ring[:,2]=(d+ribs)*c+2.72-.114*(h-433.)
        x,y,z=p.T
        for s,k in ((1,'L'),(-1,'R')):
            ids=np.flatnonzero(x*s>0)
            outside=smooth(x*s,52.,85.)
            attached=smooth(y,588,659)*(1.-.637*outside)
            travel=1.-attached
            cap=1.36*travel*(1.-travel)
            shrug=.147*smooth(x*s,38.,65.)*smooth(y,588.,646.)
            shrug+=.088*bell((x*s-67.)/14.3)*smooth(y,601.,656.)
            shrug+=.061*smooth(x*s,76.,51.)*bell((y-616.)/17.)
            shrug=np.minimum(.89*attached,shrug)
            cap=np.minimum(cap,1.96*(attached-shrug))
            press=smooth(z,-12.,13.)*bell((y-536.)/40.)
            lower=smooth(y+z*.09,581.+press*25.,492.-press*29.)
            assign(ob,k,ids,dict(Torso=attached-.5*cap-shrug,Cap=cap,Upper=travel-.5*cap-lower,
                                 Yoke=shrug,Lower=lower))

    @staticmethod
    def forearm(ob,p):
        x,y,z=p.T
        fill=smooth(y,433.,452.)
        cx=102.5-.128*(y-435.)
        cz=2.66-.114*(y-433.)
        x+=(np.sign(x)*cx-x)*fill*.32
        z+=(cz-z)*fill*.27
        for s,k in ((1,'L'),(-1,'R')):
            ids=np.flatnonzero((s*x>0)&(y>=421.))
            lock=smooth(y,421.,438.)
            assign(ob,k,ids,dict(Lower=lock,Hand=1.-lock))

    @staticmethod
    def yoke(ob,p):
        # One carrier for the ribbed waistband, above the rising shorts.
        x,y,z=p.T
        satin='jacket' in ob.name.lower()
        for s,k in ((1,'L'),(-1,'R')):
            ids=np.flatnonzero((x*s>26.)&(y>590.)&(y<675.))
            shrug=.148*smooth(x*s,31.,62.)*smooth(y,598.,655.)
            assign(ob,k,ids,dict(Torso=1.-shrug,Yoke=shrug))
        if satin:
            x*=1.+.041*smooth(y,521.,484.)*smooth(abs(x),18.,61.)
            z*=1.+.067*smooth(y,531.,487.)*smooth(z,-3.,-36.)
            ids=np.flatnonzero(y<554.)
            lap=smooth(z,-3.,31.)*smooth(y,554.,488.)
            assign(ob,'R',ids,dict(Torso=1.-lap,Back=lap))
            crease=.076*np.cos(.31*x-.08*y)*bell((y-506.)/17.)
            shade=1.03+crease+.033*np.sin(.34*x-.023*y)-.037*np.cos(.47*x+.028*y)
            tint(ob.data,shade[:,None]*np.array([.952,.887,.888]))

    @staticmethod
    def shorts(ob,p):
        x,y,z=p.T
        press=bell((y-490.)/37.)*np.cos(abs(x)*.37+.021*y)
        hem=smooth(y,444.,399.)
        pinch=smooth(abs(x),4.,26.)*smooth(abs(x),69.,55.)
        z+=np.sign(z)*press*pinch*1.12
        shade=1.24+.22*press+.32*hem-.2*bell((abs(x)-4)/6.)+.17*np.sin(.204*x-.014*y)
        tint(ob.data,shade[:,None]*np.array([1.32,1.28,1.084]))
