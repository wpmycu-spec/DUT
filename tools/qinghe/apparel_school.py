"""Turns of the cuff, pockets and badges for the individual campus clubs."""
from math import asin, cos, pi, sin, sqrt, tau
import lowpoly as lp
from apparel import _Panel, _angles, _bell, _lerp, _ramp
from apparel_campus import cap_ring, collar_band, depth, disc, palette, section, short_sleeves, tee, tube

palette(oxford='#B8C4E5',oxfordEdge='#D5DCF0',oxfordStitch='#8E9BBF',oxfordInside='#7082AB',
        cottonInk='#373540',twill='#45424C',chalk='#7E7984',blackout='#201D25',
        antique='#8B8381',platinum='#D4CDD4',buttonShade='#9F968F',tieBlack='#242432',
        blush='#F1BFC0',blushCable='#FFCED1',blushEdge='#DDA2A9',blushDark='#AE707B',
        cream='#FFF3E5',cocoa='#AA7866',marble='#FFFEF8',shell='#EDDFCD',
        wine='#AB3341',poppy='#B83D49',cassis='#711E2D',sour='#F02D41',sourDark='#A3142F',
        satin='#FFF2E9',satinShade='#E0C5BC',green='#538957',lime='#9CB762',crimson='#7A1327',
        ochre='#E18439',persimmon='#F69E45',terrain='#AE581F',bark='#773E1B',
        charcoal='#413D46',rubberBlack='#24232A',visor='#615C64',amber='#FFA646')


def lapel(m,pairs,front,main,edge,under,slip=2,back=None):
    """Mirrored pattern pieces. Each row travels from collar stand to point."""
    rows=[]
    pattern=pairs+[((-a[0],a[1],a[2]),(-b[0],b[1],b[2])) for a,b in pairs[-2::-1]]
    for a,b in pattern:
        row=[]
        for t,d in [(0,0),(.05,.64),(.21,1.1),(.46,1.64),(.7,1.86),
                    (.91,1.52),(.96,1.42),(1.,.82),(1.,-.52),(.71,-1.21),(.31,-1.05),(0.,-.86)]:
            x,y,z=(_lerp(a[j],b[j],t) for j in range(3))
            if back:
                z+=4.2*_bell(y/24.)
                if y>13:
                    y=_lerp(y,max(y,back(x,z)+slip),_ramp((y-13)/12.))
            if y<-18:
                y=min(y,front(x,z)-slip)
            stand=1.-_ramp((abs(y)-6)/23)
            y+=(-1. if y<0 else 1.)*d*(1.-stand)
            z+=d*stand
            row.append((x,y,z,.89+.23*sin(t*pi)-.04*stand))
        rows.append(row)
    m.loft(rows,lambda i,j:edge if j in (0,5) else main if j<7 else under,under)


def patch(m,front,x0,z0,w,d,main,thread,binding):
    """Bent open patch pocket with V base and double-stitched folded top."""
    rows=[]
    for rise in (0,.9,3,9,d-9.8,d-9,d-7.5,d-1.2,d):
        row=[]
        outer=[(-1,.19),(-.947,1.38),(-.895,1.68),(-.61,2.18),(0,2.71),(.61,2.18),
               (.895,1.68),(.947,1.38),(1,.19)]
        top=_ramp((rise-d+10)/2)
        for u,p in outer+[(a,-.9) for a,_ in outer[::-1]]:
            x=x0+u*w
            z=z0+rise+5*abs(u)*_ramp((d-10-rise)/(d-10))
            y=front(x,z)-p-(.68 if p>=0 else .2)*top
            row.append((x,y,z,.86+.14*(1-abs(u))+.093*top))
        rows.append(row)
    def dye(i,j):
        if i==0 or i==4 or j in (0,7):return thread
        if j>=8:return binding
        if i==7 or j in (1,6):return binding
        return main
    m.loft(rows,dye,binding)


def shirt(black):
    m=_Panel('Twill overshirt' if black else 'Oxford overshirt')
    main,bright,line,shade=(('cottonInk','twill','chalk','blackout') if black else
                            ('oxford','oxfordEdge','oxfordStitch','oxfordInside'))
    shape=[(411,90,-56.3,65,23),(415,90,-56.8,65,23),(416,90,-57,65,23),
           (422,89.5,-57.4,64,22.6),(433,88.3,-56.8,62,22),
           (447,85,-55.9,59,21),(465,82.5,-54,56,20.5),(490,79.6,-53,52,20),
           (514,77,-52,50,19),(539,77.6,-53,50,18.5),(559,79.2,-55,50,18),
           (574,80.8,-55,49.2,18),(589,81.4,-54,48,17.5),(599,81,-51,46.9,17.2),
           (602,80.4,-50,46,17.1),(603,80.1,-49.7,45.6,17.1),
           (612,79.6,-46.2,43.7,17.7),(620,76,-42,40,18.7),
           (625,68,-38,37,19.9),(630,58,-35,34,21),(636,45,-31,29,22.5),
           (641,32,-27,24,22.7),(644,26,-26,22,21.5)]
    def seam(x,z):
        return .71*sin(.31*abs(x)+.055*z)+1.06*cos(.193*abs(x)-.026*z)
    def front(x,z):
        return depth(shape,x,z)-seam(x,z)*(.98-.62*_ramp((z-491)/73))
    def cut(z):
        w,f,b,g=lp.table(shape,z)
        placket=min(12.5,(w-g)*.41)
        root=asin((g+placket)/w)
        half=[asin((g+k*placket)/w) for k in (0,.05,.2,.47,.76,.90,.95,1.)]
        half+=[_lerp(root,pi/2.,i/10.) for i in range(1,11)]
        return half+[pi/2.+a for a in (.172,.338,.49,.64,.81,.95,1.11,1.25,1.38,1.44,1.48,1.52,pi/2.)]
    rows=[]
    for z,w,f,b,g in shape:
        outer=[]; inner=[]
        angles=cut(z)
        for j,a in enumerate(angles+angles[-2::-1]):
            side=1 if j<len(angles) else -1
            col=min(j,len(angles)*2-2-j)
            u,c=sin(a),cos(a)
            x=w*u
            k=.953-.16*u*u-.16*_bell((z-634)/16)
            flap=_ramp((580-z)/110)
            if c>=0:
                y=front(x,z)-(.63 if col<6 else 0)
                k+=seam(x,z)*(.05+.085*flap)
                if col in (6,7):k-=.13
            else:
                # A box pleat is released just below the back yoke.
                p=.5*sin(7*a+z*.022)+.93*cos(13*a-z*.009)
                p+=2.*_ramp((604-z)/22)*_bell((abs(x)-7.)/2.5)
                y=.5*(f+b-c*(b-f))+p
                k+=p*.14-.42*_bell((abs(x)-9.4)/3)*_ramp((604-z)/23)
            h=z+(19*u**4-9.*max(0.,-c)**4)*_ramp((473-z)/62)*(0.24 if black else 1.)
            h+=.9*cos(6*a)*flap
            outer.append((x*side,y,h,k))
            inner.append(((x-2*u)*side,y+2*c,h,.66))
        rows.append(outer+inner[::-1])
    def dye(i,j):
        if j>=len(outer)-1:return shade
        col=min(j,len(outer)-2-j)
        if col in (0,5) or i==1 or (col>=17 and i==14):return line
        if col==6:return shade
        if i==0 or col<6:return bright if black else main
        return main
    m.loft(rows,dye,shade)
    for z in (452,478,504,530,556,582,608):
        x=lp.table(shape,z)[3]+5.72
        colors=(shade,line,bright,'antique') if black else (shade,'buttonShade','cream','pearl')
        disc(m,-x,z,lambda x,z:front(x,z)-1.,2.73,1.88,colors)
        tube(m,[(x,front(x,z+k)-1.,z+k) for k in (-3.,.1,3.)],[.28,.59,.28],line)
    patch(m,front,49.,541,17.,42.,main,line,bright)
    # Wings turn out gently before meeting the stand at the nape.
    lapel(m,[((16,-40,612),(18,-41,614)),((16,-39,618),(23,-43,615)),
             ((18,-35,625),(45,-37,608)),((20,-31,632),(41,-34,616)),
             ((21,-24,640),(37,-29,625)),((22,-16,644),(35,-22,630)),
             ((23,-6,649),(35,-12,636)),((23,4,650),(35,5,637)),
             ((20,14,650),(30,19,637)),((15,20,650),(22,27,636)),
             ((7,22,650),(11,31,636)),((0,23,650),(0,32,636))],front,main,line,shade)
    if black:
        # An asymmetric eighth-note embroidery and a guitar pick pendant.
        def pocket(x,z):return front(x,z)-3.1
        for x,z in ((46,557),(53,561)):
            disc(m,x-1,z,pocket,2.14,1.,('antique','platinum','pearl','glint'),8)
            tube(m,[(x+.41,pocket(x,h),h) for h in (z,z+6,z+10.4)],.78,'platinum')
        tube(m,[(x,pocket(x,z),z) for x,z in ((46.4,567.4),(50,569.4),(53.4,571.4))],1.,'pearl')
        for s in (-1,1):
            path=[(s*x,y,z) for x,y,z in [(19,-19,642),(18,-30,633),(17,-37,625),
                  (14,-38.9,617),(10,-42.4,610),(6,-45.6,603),(0,-48.2,596)]]
            tube(m,path,.8,'antique')
            tube(m,[(x,y-.68,z) for x,y,z in path],.31,'platinum',4)
        # Rounded pick with a second bevel around its pearly insert.
        rows=[]
        for scale,y in ((1.,-47.),(1.,-50.),(.82,-51.),(.66,-51.2),(.53,-51.5)):
            rows.append([(scale*x,y,z*scale+590.4,1+.31*z/7) for x,z in
                         ((0,5),(-4,4.9),(-5.6,3.7),(-5.3,.31),(-3.3,-4.),
                          (0,-7.4),(3.3,-4.),(5.3,.31),(5.6,3.7),(4,4.9))])
        ids=m.grid(rows,lambda i,j:('blackout','platinum','antique','chalk')[i])
        m.tip(ids[-1],(0,-52.8,591.),'platinum')
        m.tip(ids[0],(0,-46.,590.),'blackout')
        disc(m,0,596,lambda x,z:-49.,1.85,1.9,('antique','platinum','antique','blackout'))
    return m.finish(angle=75)


def rolled_sleeves():
    m=_Panel('Turned up cuffs')
    for s in (-1,1):
        rows=[]
        for z,rx,ry,dx,wrinkle in [
            (503,22,22,0,.72),(489,22.6,23.4,0,.5),(487,24.8,25.,0.,.33),
            (488,27.4,26.9,0.,.42),(490,28,27.,.3,.62),
            (497,28.5,28.,.6,.77),(505,30.2,30.2,1.,.97),(510,31.4,31.2,1.,.81),
            (511.3,30.7,30.4,1.,.91),(512,27.5,26.4,1.,1.07),
            (513,25.2,24.2,0.,1.34),(518,25.6,26.1,0,1.58),(524,28.5,28.4,.7,1.82),
            (531,29.7,29.5,.5,1.52),(538,30.,29.4,.45,1.39),
            (545,29.3,30.3,0.,1.13),(551,29.,29.8,0.,.82),(562,28.,29.,0.,.66),
            (579,27.5,28.3,0,.8),(597,27,27.9,-.6,.44),(608,26.6,26.9,-2,.2),
            (616,22.,23.9,-5.,.32),(622,17.5,21.4,-10.,.15),
            (625,10.5,15.,-15.,.1),(626.7,4.3,8.,-18.,0.)]:
            row=[]
            for a in _angles(28):
                u,c=sin(a),cos(a)
                rolled=_bell((z-518)/20.)
                p=sin(4*a+.062*z)+.81*sin(7*a+.017*z)
                fold=(.8*cos(3*a+.23*z)+.81*cos(2*a-.31*z))*rolled
                t=wrinkle*(p*.76+fold)
                h=z+1.21*p*wrinkle+.51*fold+(5.7*u+3.26*c)*_ramp((547-z)/29)
                k=.92+.099*t-.21*max(-u,0)**2-.24*_bell((z-512)/4.)
                row.append((s*(77+dx+u*(rx+t)),-c*(ry+t),h,k))
            rows.append(row)
        m.loft(rows,lambda i,j:'oxfordInside' if i<=1 else 'oxfordStitch' if i in (2,8,9)
               else 'oxfordEdge' if i<=7 else 'oxford','oxfordInside')
    return m.finish('arm')


def make(key):
    if key in ('jiangxu','chenzhou'):
        black=key=='jiangxu'
        return [tee(True),shirt(black),
                short_sleeves('cottonInk','chalk','twill',True,513,3.2) if black else rolled_sleeves()]
    if key=='zhixia':return [cardigan(),puffed()]
    if key=='taotao':return [tee(),letterman(),jacket_sleeves(key)]
    if key=='wenyu':return [anorak(),jacket_sleeves(key),storm_hood()]
    raise ValueError(key)


def cardigan():
    m=_Panel('Peach cable knit')
    shape=[(466,66,-45,45),(467.4,66.7,-45.7,45.7),(470,66.7,-46.4,46.4),
           (477.3,65,-45.5,45.5),(479,64,-45,45),(481,64,-45,45),
           (484,65.9,-46.6,45.5),(489,67.1,-48,46),(497,66.7,-47.8,46),
           (508,64,-46,44),(522,62,-46,42.3),(535,63,-47.1,42.3),
           (550,66.3,-52,43.5),(562,69,-58.2,44.5),(573,69.2,-59,44),
           (585,68.7,-56.4,42.7),(595,69,-52.5,42.),(606,69.2,-47,39.),
           (615,68.5,-43,35.5),(622,65.9,-40.,33.7)]
    def front(x,z):
        return depth(shape,x,z)-.71*sin(.215*abs(x)+.17*z)*_bell((z-489)/18)
    count=76
    rows=[]
    for i,(z,w,f,b) in enumerate(shape):
        row=[]
        for j,a in enumerate(_angles(count)):
            u,c=sin(a),cos(a)
            rib=.28 if j%2 else -.28
            x,y,h=section(shape,z,a)
            if c>0:y=front(x,z)
            tuck=_bell((z-487)/10)
            p=sin(16*a-.087*z)+.65*cos(10*a+.026*z)
            k=.94+.31*rib+.12*p*tuck-.19*_bell((z-480)/6)-.13*abs(u)
            row.append((x+u*(rib+.72*tuck*p),y-c*rib,z+.88*p*tuck,k))
        rows.append(row)
    n=len(rows)
    for rx,f,b,h,dip,k in [(57,-39.6,32,627,7,.92),(46,-40,29,633,18,.83),
                            (44,-40.5,29,635,20,.87),(43,-41,29,636,20,.95),
                            (35,-38,26,638,16,1.),(34,-37,25.4,638.5,16,.92),
                            (31,-34,24.,638,15,.83),(26,-30,23.,637,12,.96)]:
        ring=cap_ring(rx,f,b,h,dip,k,count)
        rows.append([(x,y,z,k*(.86 if j%2 and rx>33 else 1.)) for j,(x,y,z,k) in enumerate(ring)])
    def yarn(i,j):
        if i in (0,4,n+1,n+5):return 'shell'
        if i>=n+6:return 'skin'
        if i>=n+2 or i<4:return 'cream'
        if i==5:return 'blushEdge'
        return 'blush'
    ids=m.grid(rows,yarn)
    collar_band(m,ids[0],ids[-1],False,count)
    # Two cords alternate over and under each other. The second pair
    # wraps around the end of the sleeve before reaching the neckline.
    for s in (-1,1):
        for x0,size,top in ((25.,3.17,615),(41.,2.48,619)):
            for delta in (0,pi):
                path=[]; radii=[]
                for j in range(47):
                    z=_lerp(482,top,j/46.)
                    phase=tau*(z-487)/26.+delta+(x0-25)*.132
                    x=s*(x0+size*sin(phase)+1.6*_bell((z-574)/28)-1.8*_bell((z-509)/22))
                    path.append((x,front(x,z)-1.79-1.04*cos(phase),z))
                    radii.append(2.18*(.9+.12*cos(phase))*(.39 if j in (0,46) else 1))
                tube(m,path,radii,'blushCable',6)
            for off in (-6.21,6.21):
                path=[]
                for z,*_ in shape[5:]:
                    x=s*(x0+off+1.6*_bell((z-574)/28)-1.8*_bell((z-509)/22))
                    path.append((x,front(x,z)-.93,min(z,top)))
                tube(m,path,.64,'blushEdge',6)
    # A contrasting folded cream placket with five shell buttons.
    rows=[]
    for z,*_ in shape+[(624,)]:
        edge=.39 if z in (466,624) else 1.
        cuts=[(-8.,.5),(-7.21,2.),(-6.48,2.22),(-5.67,2.68),(-4,2.56),
              (0,2.91),(4,2.56),(5.67,2.68),(6.48,2.22),(7.21,2.),(8.,.5)]
        rows.append([(x,front(x,z)-t,z,(.91+.04*cos(x*2.))*edge+.08)
                     for x,t in cuts+[(u,-1.) for u,t in cuts[::-1]]])
    m.loft(rows,lambda i,j:'blushDark' if j in (0,9) else 'shell' if j in (1,8)
           else 'cream' if j<10 else 'blushEdge','shell')
    for z in (474,509,544,579,614):
        disc(m,0.,z,lambda x,z:front(x,z)-3.,5.14,3.12,('cocoa','shell','marble','pearl'),14)
        for x in (-1.05,1.05):
            disc(m,x,z,lambda x,z:front(x,z)-6.1,.66,.43,('rim','cocoa','cocoa','rim'),6)
    return m.finish(angle=78)


def puffed():
    m=_Panel('Gathered puff sleeves')
    for s in (-1,1):
        rows=[]
        for i,(z,w,d,dx,puff) in enumerate([
           (536,18.2,20.,0.,0.),(532,18.2,20.,0.,0.),(531,20.7,22.,0.,0.),
           (532.2,21.3,22.5,0.,0.),(541.,21.3,22.8,0.,0.),(542.,21.,23.,0.,0.),
           (543.,21.8,23.,0.,0.),(545,25.,25.5,0.,.62),(549,28.,28.5,.5,1.36),
           (556.,30.,30.5,1.,1.61),(563,30.8,31.5,1.2,1.43),(571.,29.,31.,1.5,1.11),
           (583.,26.,28.,1.,.87),(595.,24.9,27.3,.2,.65),(606,23.5,26.,-2.,.66),
           (615,20.,23.5,-5.,.71),(621,15.6,19.,-9.,.47),(624.3,10.,14.,-15.,.27),
           (626,5.,7.,-18.,.1)]):
            row=[]
            for j,a in enumerate(_angles(40)):
                u,c=sin(a),cos(a)
                rib=.32 if j%2 else -.32
                wrinkle=sin(8*a+.041*z)+.61*cos(6*a-.057*z)
                p=puff*wrinkle+rib*.69
                k=.94+.36*rib+.113*p-.27*max(-u,0.)-.22*_bell((z-543)/6)
                h=z+(1.7*u+.83*p)*_ramp((591-z)/36)
                row.append((s*(77+dx+u*(w+p)),-c*(d+p),h,k))
            rows.append(row)
        m.loft(rows,lambda i,j:'shell' if i in (0,1,2,4) else 'cream' if i==3
               else 'blushDark' if i==5 else 'blush','blushEdge')
    return m.finish('arm',angle=65)


def jacket_sleeves(key,main=None,detail=None,band=None,shade=None,extra=0.):
    """Long set-in sleeves, wrist ribbing and the tailored upper arm.

    Cut above the wrist with the character's elbow pointing down. All
    folds, including the inner lining, travel with the arm after posing.
    """
    baseball=key=='taotao'
    alpine=key=='wenyu'
    sport=key=='coach'
    if baseball:
        main,detail,band,shade='satin','satinShade','wine','cassis'
        extra=1.8
    if alpine:
        main,detail,band,shade='ochre','charcoal','ochre','terrain'
        extra=2.1
    m=_Panel('Tailored long sleeves')
    for s in (-1,1):
        rows=[]
        for z,w,d,x0,p in [
             (397,14.8,16.1,0,.22),(400,17.9,18.5,0,.42),
             (402,20.7,21.,0,1.01),(406,22.,22.8,-.2,1.61),
             (411,24.,24.2,-.2,2.1),(417,25.4,25.5,.5,1.82),
             (426,26.,26.3,.7,1.5),(435,25.7,25.8,1.,1.25),
             (449,24.6,25.5,1.3,.96),(462,23.7,24.2,1.6,.57),
             (479,23.3,23.4,1.47,.47),(494,23.2,23.2,1.1,.61),
             (503,23.3,23.4,.61,.97),(510,23.3,23.,.2,.96),
             (516,24.,23.7,.2,1.11),(524,24.,23.7,0,.71),
             (534,24.,24.,0,.66),(535,24.,24.,0,.66),
             (549,24.4,25.,.2,.69),(569,24.7,25.8,.1,.53),
             (586,25.3,26.2,-.1,.46),(600,24.8,26.,-1.4,.29),
             (610,23.,24.9,-3.4,.31),(617,20.,22.2,-6.,.17),
             (622,15.,18.8,-10.,.13),(625,10.,12.1,-15.,.1),(626,5.,7.,-18.,.08)]:
            row=[]
            for j,a in enumerate(_angles(28)):
                u,c=sin(a),cos(a)
                inflate=_ramp((z-394)/22)
                puff=extra*inflate+(2.8*_bell((z-426)/32) if baseball else 0.)
                press=_bell((z-412)/19.)
                ripple=sin(5*a+.071*z)+.68*cos(8*a-.046*z)
                flex=(.92*sin(2*a-.166*z)+.76*cos(3*a+.262*z))*_bell((z-514)/23)
                if alpine:
                    flex+=1.21*cos(3*a+.111*z)+.54*sin(2*a-.26*z)
                t=(ripple*.68+.58*flex+.89*press*sin(3*a+.18*z))*p
                h=z+.62*t+1.85*flex*press+1.7*p*cos(2*a+.071*z)
                if alpine:h-=11.*u*_bell((z-535)/27)
                k=.95+.087*t+.07*u-.19*max(0.,-u)**2-.14*press-.09*_bell((z-509)/13)
                row.append((s*(77+x0+u*(w+puff+t)),-c*(d+puff+t),h,k))
            rows.append(row)
        def dye(i,j):
            if alpine and i>=16:return detail if i>16 else shade
            if sport and j in (6,7):return detail
            if key=='guard' and i==20:return detail
            return main
        if key=='guard':
            # One continuous cuff from the pressed fold to a narrow
            # return on the inside of the wrist. No disk across the palm.
            rings=[(389.,12.9,14.),(382.,12.9,14.1),(381.,14.8,15.7),
                   (382.3,15.5,16.3),(387.3,15.9,16.9),(388.4,16.,17.),
                   (394.,16.2,17.3),(396.,16.2,17.3)]
            cuff=[]
            for z,w,d in rings:
                cuff.append([(s*(77+w*sin(a)),-d*cos(a),z+.22*sin(a),.88+.095*(j%2))
                             for j,a in enumerate(_angles(28))])
            def fabric(i,j):
                if i>=len(cuff):return dye(i-len(cuff),j)
                if i in (0,1,2,7):return shade
                return detail if i==4 else band
            ids=m.grid(cuff+rows,fabric)
            m.ladder(ids[-1],main)
            continue
        if baseball or key in ('coach','shirt','chef','barista','baker'):
            ids=m.grid(rows,dye)
            m.ladder(ids[-1],main)
        else:
            m.loft(rows,dye,main)
        rows=[]
        for z,w,d in [(389,13.,14.),(381.5,13.,14.3),(381,14.8,15.7),(382.3,15.5,16.3),
                      (387.3,15.9,16.9),(388.4,16.,17.),(395.,16.5,17.7),(396.,16.5,17.7),
                      (401.,16.8,18.2),(402.,16.4,18.),(402.1,14.,15.)]:
            row=[]
            for j,a in enumerate(_angles(32)):
                rib=(.2 if j%2 else -.2)*(.29 if alpine else 1.)
                row.append((s*(77+(w+rib)*sin(a)),-(d+rib)*cos(a),z+.31*sin(a),.94+.51*rib))
            rows.append(row)
        def cuff(i,j):
            if i in (0,1,2,8,9):return shade
            if baseball:
                return 'satin' if 4<=i<=6 else 'wine'
            if alpine and 4<=i<=6 and 4<=j<=10:return 'rubberBlack'
            return band
        ids=m.grid(rows,cuff)
        m.return_edge(ids,shade)
    return m.finish('arm',angle=68)


def welt(m,front,a,b,width,colors):
    """Pressed double lip following the curved shell underneath."""
    dx,dz=b[0]-a[0],b[1]-a[1]
    scale=width/sqrt(dx*dx+dz*dz)
    rows=[]
    for q in (0,.045,.15,.31,.5,.69,.85,.955,1):
        row=[]
        for t,d in [(-1.,.3),(-.89,1.1),(-.69,1.56),(-.19,1.94),(.0,.86),
                    (.19,1.94),(.69,1.56),(.89,1.1),(1.,.3),(.9,-1.),(0.,-.9),(-.9,-1.)]:
            t*=scale*(.73 if q in (0,1) else 1.)
            x=a[0]+q*dx-dz*t
            z=a[1]+q*dz+dx*t
            row.append((x,front(x,z)-d,z,.98+.086*cos(q*pi)))
        rows.append(row)
    m.loft(rows,lambda i,j:colors[(0,1,2,3,3,2,1,0,0,0,0,0)[j]],colors[0])


def letterman():
    m=_Panel('Cherry letter jacket')
    profile=[(440,78,-52.,54.,32),(441,78.2,-52.5,54.4,32.),
             (446,77.1,-52.3,53.7,31.),(452,75.4,-51.,52.8,30.),
             (456,74.1,-49.9,51.9,29.),(458,73.,-49.7,51.,28.5),
             (460,75.,-52.,52.,28.5),(464,78.8,-55.2,53.4,28.),
             (472,80.,-56.1,54.,27.7),(479,78.4,-54.,52.,27.5),
             (492,74.2,-52.,50.,27.2),(506,71.,-49.5,47.,26.6),
             (522,70.,-49.,46.,26.4),(537,70.,-51.,45.,26.1),
             (549,72.,-56.,45.,26.),(560,74.,-61.,45.,25.),
             (571,74.,-64.4,46.,24.),(581,74.,-62.,45.,23.),
             (593,74.,-56.8,44.,22.),(605,74.,-50.1,41.7,21.8),
             (614,73.,-45.7,38.,22.),(622,70.,-40.,35.,22.8),
             (628,60.,-36.,32.,23.5),(634,48.,-32.,28.,23.3),
             (639,37.,-28.,25.,21.),(642,29.,-25.,23.,19.8)]
    def front(x,z):
        fold=_bell((z-469)/11)
        return depth(profile,x,z)-fold*(1.17*sin(.259*abs(x)-.13*z)+1.2*cos(.29*x))
    rows=[]
    for z,w,f,b,g in profile:
        outer=[];inner=[]
        end=min(g+10.2,.88*w)
        first=asin(end/w)
        angles=[asin(_lerp(g,end,t)/w) for t in (0,.08,.37,.68,.91,1)]
        # The contrasting raglan panel narrows continuously into the
        # underarm. Keep the seam on the same two warp threads.
        drop=_ramp((z-584)/48)
        opening=_lerp(1.55,_lerp(first,pi/2,.21),drop)
        angles+=[_lerp(first,opening,i/5.) for i in range(1,6)]
        angles+=[_lerp(opening,pi-opening,i/6.) for i in range(1,7)]
        angles+=[pi-opening+opening*i/6 for i in range(1,7)]
        for i,a in enumerate(angles+angles[-2::-1]):
            side=1 if i<len(angles) else -1
            u,c=sin(a),cos(a)
            x=w*u
            y=front(x,z) if c>=0 else section(profile,z,a)[1]
            fold=sin(7*a+.066*z)+.46*cos(12*a-.055*z)
            t=_bell((z-470)/16)
            k=1.-.11*u*u-.16*_bell((z-460)/5)+.146*t*fold-.14*_bell((z-626)/17)
            if min(i,len(angles)*2-2-i)<=4:
                y-=.9
            else:
                y+=t*fold*max(-c,0)*1.84
            h=z+1.26*t*fold
            if z<=458:k=.89+.1*cos(52*a)
            outer.append((x*side,y,h,k))
            inner.append(((x-2.3*u)*side,y+2.3*c,h,.62))
        rows.append(outer+inner[::-1])
    def color(i,j):
        if j>=len(outer)-1:return 'cassis'
        col=min(j,len(outer)-2-j)
        if col in (0,4):return 'cassis'
        if col<4:return 'poppy'
        if i<6:return ['cassis','wine','satin','wine','cassis','wine'][i]
        if 10<=col<16 and i>=17:return 'satin'
        return 'wine'
    m.loft(rows,color,'cassis')
    # Double-striped stand collar on its own curve, dipping at the neck.
    rows=[]
    for q,d in [(0.,-.6),(.08,.5),(.24,.9),(.41,1.),(.62,1.),(.79,.88),
                (.96,.61),(1.,-.19),(.94,-2.1),(.5,-2.1),(.04,-2.)]:
        row=[]
        for a in [_lerp(.82,tau-.82,j/36.) for j in range(37)]:
            u,c=sin(a),cos(a)
            drop=max(c,0.)/.683
            w=35.-7.1*q
            x=(w+d)*u
            y=-(31.-5.*q+d)*c-24*drop**2
            z=630+20*q-21.*drop**3
            if c>0:y=min(y,front(x,z)-1.2-d)
            row.append((x,y,z,.94+.06*cos(4*a)))
        rows.append(row)
    section_rows=[list(col) for col in zip(*rows)]
    for row in section_rows:row.append(tuple(_lerp(a,b,.52) for a,b in zip(row[0],row[-1])))
    m.loft(section_rows,lambda i,j:('cassis','wine','satin','wine','satin','wine','wine',
                                   'cassis','cassis','cassis','cassis','cassis')[j],'wine')
    for s in (-1,1):
        for z in (446,456,477,507,537,568,598):
            x=s*(lp.table(profile,z)[3]+5.1)
            colors=('cassis','antique','platinum','glint' if s<0 else 'cassis')
            disc(m,x,z,lambda x,z:front(x,z)-1.68,2.3,1.65,colors)
        welt(m,front,(s*48,528),(s*64,489),4.16,('cassis','satinShade','satin','satin'))
    # Twin embroidered cherries, curved stems, folded leaves and enamel glints.
    for x,z in ((43,567),(53,565.6)):
        def fruit(x,z):return front(x,z)-1.9
        tube(m,[(u,fruit(u,v)-1.,v) for u,v in ((x,z+3.),(_lerp(x,49,.49),z+11),(49.,582.5))],1.27,'cream')
        tube(m,[(u,fruit(u,v)-2.,v) for u,v in ((x,z+3.),(_lerp(x,49,.49),z+11),(49.,582.5))],.82,'green')
        disc(m,x,z,fruit,6.08,3.,('cassis','cream','cream','cream'),12)
        disc(m,x,z,lambda x,z:fruit(x,z)-2.75,4.96,2.,('sourDark','sourDark','sour','sour'),12)
        disc(m,x-1.84,z+1.64,lambda x,z:fruit(x,z)-4.96,1.2,.5,('cream','cream','glint','glint'),6)
    for dx in (-1,1):
        leaf=[(x,front(x,z)-3.,z) for x,z in ((49,582),(49+dx*4,583.5),(49+dx*8,582.),(49+dx*11,580.))]
        tube(m,leaf,[1.,3.9,3.53,.38],'cream',8)
        tube(m,[(x,y-1.6,z+.2) for x,y,z in leaf],[.52,3.11,2.86,.18],'green',8)
    return m.finish(angle=72)


# Shared pattern for the mountain jacket and uniform coats. An arc-length
# correction near the throat gives the front zipper and lapels a deep V.
SHELL=[(423,82.8,-51.1,55.),(424.,83.6,-51.7,56.),(427,83.8,-52.,56.),
       (435,82.,-51.3,55.),(436,81.7,-50.7,54.4),(439,83.,-52.,55.6),
       (443,84.,-53.,56.1),(449,84.3,-53.8,56.3),(456,82.9,-53.6,54.6),
       (467,80.,-51.6,52.5),(481,77.4,-50.7,50.5),(500,75.,-49.6,49.),
       (518,74.5,-49.6,48.),(536,75.6,-50.,48.),(553,78.,-51.7,48.2),
       (570,79.,-53.,48.3),(586,79.7,-52.7,47.),(597,80,-50.3,45.9),
       (608,79.5,-46.8,43.),(616,78.,-43.6,40.),(621,74.,-40.,37.),
       (627,65.,-36.7,34.),(633,52.,-32.,30.),(637,40.,-29.,26.)]


def shell_front(x,z):
    fold=sin(.192*x-.11*z)+.61*cos(.149*x+.156*z)
    return depth(SHELL,x,z)-1.58*fold*_bell((z-449)/17)*_ramp(abs(x)/34.)


def slider(m,front,x,z):
    disc(m,x,z,lambda x,z:front(x,z)-2.,2.52,1.66,('rubberBlack','visor','charcoal','visor'),8)
    tube(m,[(x,front(x,z)-3.,z),(x,front(x,z)-4.,z-4.),(x+.2,front(x,z)-5.,z-7.),
            (x,front(x,z)-5.,z-11.)],[.68,.91,1.39,1.38],'rubberBlack',6)


def strap(m,front,x,z0,z1,width,dye,detail,noise=False):
    count=86 if noise else max(4,int((z1-z0)/8))
    rows=[]
    for i in range(count+1):
        z=_lerp(z0,z1,i/count)
        row=[]
        for u,d in [(-1.,.24),(-.83,1.22),(-.51,1.49),(-.15,1.72),(.15,1.72),
                    (.51,1.49),(.83,1.22),(1.,.24),(.81,-.96),(-.81,-.96)]:
            px=x+u*width
            y=front(px,z)-d
            k=1.45 if noise and abs(u)<.2 and i%2 else .95
            row.append((px,y,z,k))
        rows.append(row)
    m.loft(rows,lambda i,j:detail if j in (0,3,6) else dye,detail)


def anorak():
    m=_Panel('Alpine shell')
    count=60
    rows=[]
    for z,w,f,b in SHELL:
        row=[]
        for j,a in enumerate(_angles(count)):
            u,c=sin(a),cos(a)
            high=_ramp((z-580)/60.)
            arc=a-.169*high*sin(a*2.)
            x,y,h=section(SHELL,z,arc)
            if c>0:y=shell_front(x,z)
            t=_bell((z-448)/13.)
            p=sin(9*a-.117*z)+.81*cos(15*a+.09*z)
            h+=1.07*t*p+_bell((z-596)/36)*(6.6*c**4-7.*u*u)
            h-=high*max(0.,c)**6*31.
            k=.95+.1*t*p+.042*p-.17*u*u-.16*_bell((z-437)/5.)-.24*high
            row.append((x+u*t*p,y+max(0.,-c)*p*t,h,k))
        rows.append(row)
    n=len(rows)
    for w,f,b,z,dip,k in [(34.,-46.,26.,640,34,.97),(32.,-46.,25.,641,32,1.),
                         (29.,-42.,24.,641,28,.81),(26.,-37.,23.,640,23,.92),
                         (25.,-32.,22.,639,19,.84)]:
        rows.append(cap_ring(w,f,b,z,dip,k,count))
    def color(i,j):
        if i in (0,3):return 'terrain'
        if i>=n+3:return 'skin'
        if i>=n-1:return ('terrain','persimmon','rubberBlack','charcoal')[i-n+1]
        if i>=17:return 'charcoal'
        return 'ochre'
    ids=m.grid(rows,color)
    collar_band(m,ids[0],ids[-1],True,count)
    # Orange storm flaps slip between the soft hood and the zip tape.
    lapel(m,[((.5,-51,591),(1.4,-52,598)),((3.,-51.,598),(8.,-52.,600)),
             ((9.,-49.,607),(18.,-51.,609)),((18.,-44.,618),(35.,-45.,617)),
             ((25.,-38.,628),(43.,-38.,621)),((27.,-28.,637),(42.,-27.,627)),
             ((28.,-18.,644),(40.,-15.,632)),((26.,-3.,650),(38.,0.,636)),
             ((24.,10.,651),(32.,16.,636)),((17.,20.,651),(22.,28.,635)),
             ((9.,23.,650),(12.,32.,635)),((0.,24.,650),(0.,33.,635))],
          shell_front,'ochre','persimmon','terrain')
    strap(m,shell_front,0,423,599,3.08,'rubberBlack','visor',True)
    slider(m,shell_front,0,596)
    for s in (-1,1):
        welt(m,shell_front,(s*47.,513),(s*63.,456),5.07,('terrain','ochre','charcoal','rubberBlack'))
        slider(m,shell_front,s*47.2,509)
        tube(m,[(s*82.,0.,436.),(s*84.,-1.,429.),(s*87.,-3.,423.),
                (s*87.,-3.,416.)],[1.,1.36,1.73,2.1],'rubberBlack',6)
    welt(m,shell_front,(32.,588.),(27.,544.),4.27,('terrain','ochre','charcoal','rubberBlack'))
    slider(m,shell_front,31.45,585)
    return m.finish(angle=69)


def storm_hood():
    m=_Panel('Folded weather hood')
    pairs=[((12,-51,605),(13,-52,608)),((16,-48,613),(26,-50,615)),
           ((23,-43,622),(45,-44,615)),((28,-33,634),(55,-35,622)),
           ((30,-22,645),(60,-21,623)),((31,-6,650),(64,-8,625)),
           ((31,9,652),(68,14,621)),((28,18,653),(65,32,608)),
           ((24,23,653),(58,48,593)),((19,28,653),(48,56,580)),
           ((12,31,653),(32,62,571)),((7,32,653),(16,67,565)),
           ((0,33,653),(0,68,564))]
    pattern=pairs+[((-a[0],a[1],a[2]),(-b[0],b[1],b[2])) for a,b in pairs[-2::-1]]
    rows=[]
    for a,b in pattern:
        row=[]
        for t,d in [(0.,.58),(.041,1.28),(.09,1.74),(.19,.64),(.33,2.76),
                    (.48,3.31),(.59,1.32),(.7,1.89),(.86,3.9),(.966,1.),(1.,.1),
                    (.94,-2.),(.79,-2.6),(.59,-2.),(.39,-1.5),(.21,-1.4),(.08,-1.68),(0.,-1.8)]:
            x,y,z=(_lerp(a[i],b[i],t) for i in range(3))
            back=_ramp((y-7.)/22.)
            if y<0:
                y-=d*_ramp((-y-6.)/26)
                if y<-18:y=min(y,shell_front(x,z)-2.4)
            y+=back*(14.7*sin(pi*t)+d+2.1*sin(.094*x+16*t))
            z+=d*(1.-_ramp((abs(y)-8.)/22.))-3.8*back*sin(pi*t)
            k=.92+.12*d-.31*_bell((t-.59)/.087)-.14*_bell((t-.22)/.096)
            row.append((x,y,z,k))
        rows.append(row)
    m.loft(rows,lambda i,j:'rubberBlack' if j in (0,9,10) else 'visor' if j in (1,8)
           else 'charcoal' if j<=10 else 'terrain','rubberBlack')
    for s in (-1,1):
        tube(m,[(s*28,-39,633),(s*30,-47,623),(s*32,-50,613),(s*34,-51.,601)],
             [1.2,1.1,1.1,1.05],'rubberBlack')
        tube(m,[(s*33.5,-51,604),(s*34,-51,600),(s*34,-51.,596)],[1.29,1.84,1.9],'visor')
        tube(m,[(s*34,-51.,598),(s*34,-51.,595)],2.,'rubberBlack')
    return m.finish(angle=66)
