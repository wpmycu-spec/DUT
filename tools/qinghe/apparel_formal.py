"""Tailored event and campus staff clothing on the common shoulder block."""
from math import asin, cos, pi, sin, sqrt, tau
import lowpoly as lp
from apparel import _Panel, _angles, _bell, _lerp, _ramp
from apparel_campus import cap_ring, collar_band, depth, disc, palette, section, tube
from apparel_school import SHELL, jacket_sleeves, lapel, patch, shell_front, strap, welt

palette(dressBlue='#222E4C',facings='#364765',midnight='#121C32',velvet='#142441',
        twillBlue='#36435E',twillShade='#192541',insignia='#D8E3F5',polished='#A9BCD2',
        diamond='#F8FEFF',signal='#4799DA',scarlet='#BD2941',rose='#DF4350',merlot='#831A35',
        leaf='#41856C',frostLeaf='#8BA88B',silkGold='#F4CF89',alizarin='#DC4453',
        trackBlack='#263646',trackGrey='#314F5C',trackLining='#121F2D',lagoon='#96EBDB',
        alpaca='#D1C1AC',oatmeal='#E7DAC7',oatShade='#A38C77',taupe='#8E7461',
        robeBlack='#272739',robeLining='#151622',regalia='#395AAF',royal='#294384',
        cornflower='#648BCC',academicGold='#E7BD6C',celeste='#93BDED')


def shield(m,x,z,front,width,colors):
    rows=[]
    corners=[(0,1.),(-.52,.86),(-.93,.79),(-.87,-.13),(-.58,-.64),
             (0,-1.06),(.58,-.64),(.87,-.13),(.93,.79),(.52,.86)]
    for t,d in ((.92,-.52),(1.,.5),(.91,1.2),(.77,1.6),(.67,1.4)):
        row=[]
        for u,v in corners:
            xx=x+u*width*t
            zz=z+v*width*t
            row.append((xx,front(xx,zz)-d,zz,.99+.12*v))
        rows.append(row)
    ids=m.grid(rows,lambda i,j:colors[i])
    m.tip(ids[0],(x,front(x,z)+1.,z),colors[0])
    m.tip(ids[-1],(x,front(x,z)-1.82,z),colors[-1])
    star=m.add([(x+r*sin(a),front(x+r*sin(a),z+r*cos(a))-2.,z+r*cos(a))
                for j,a in enumerate(_angles(10)) for r in [width*(.48 if j%2==0 else .21)]])
    m.tip(star,(x,front(x,z)-2.8,z),'diamond')
    m.tip(star,(x,front(x,z)-1.7,z),'polished')


def wings(m,front,main,stitch,shadow):
    lapel(m,[((2,-39,624),(4,-44,620)),((7,-37,629),(14,-47,603)),
             ((13,-32,634),(23,-47,597)),((17,-28,639),(27,-38,610)),
             ((21,-20,643),(30,-28,625)),((22,-11,645),(30,-15,632)),
             ((22,1,646),(30,0,635)),((18,14,646),(26,17,634)),
             ((10,21,646),(14,27,633)),((0,23,646),(0,30,633))],
          front,main,stitch,shadow,2.2)


def bowtie(m,front):
    for s in (-1,1):
        rows=[]
        for x,w in ((1,3.1),(4,5.3),(11,8.4),(17,10.1),(19,9.4),(19.6,8.6)):
            row=[]
            for u,d in ((-1.,1.),(-.92,2.4),(-.61,3.6),(0.,1.7),(.62,3.8),(.92,2.4),
                         (1.,1.),(.86,-1.1),(.49,-2.3),(0.,-2.72),(-.5,-2.3),(-.87,-1.1)):
                z=611.+w*u
                row.append((s*x,front(x,z)-8.-d,z,.89+.108*d-.16*_bell((x-5)/3)))
            rows.append(row)
        m.loft(rows,lambda i,j:'merlot' if j>=6 else 'rose' if j in (1,4) else 'scarlet','merlot')
    rows=[]
    for z,w in ((605.,3.1),(606.,4.8),(611.,5.2),(616.,4.7),(617.,3.1)):
        rows.append([(*p,1.+.15*cos(j*pi/5)) for j,p in
                     enumerate(lp.oval(10,-w,w,front(0,z)-13,front(0,z)-6,z,2.7))])
    m.loft(rows,'scarlet','merlot')


def boutonniere(m,front):
    x,z=40.6,583.
    # The stem passes through the notch in the left lapel.
    for dx,dz in ((-6.,13.),(9.,10.),(13.,-3.)):
        path=[(x+dx*u,front(x+dx*u,z+dz*u)-6.1,z+dz*u) for u in (0.,.38,.66,1.)]
        tube(m,path,[1.2,3.,3.6,.29],'leaf',8)
    tube(m,[(x-4,front(x-4,z-19)-5,z-19),(x,front(x,z)-5,z)],[.72,1.6],'frostLeaf')
    disc(m,x,z,lambda x,z:front(x,z)-7.,8.,3.1,('merlot','merlot','rose','scarlet'),16)
    for i in range(8):
        a=i*2.37
        r=1.9+.52*i
        path=[]
        for t in (-.94,-.57,0.,.57,.94):
            xx=x+r*sin(a+t)
            zz=z+r*cos(a+t)
            path.append((xx,front(xx,zz)-12.56+.26*i,zz))
        tube(m,path,[.32,1.48,1.93,1.59,.42],'rose' if i%2 else 'scarlet')
    disc(m,x,z,lambda x,z:front(x,z)-13.,1.47,1.3,('silkGold','silkGold','cream','silkGold'),8)


def tailor(guard,female=False):
    m=_Panel('Campus duty jacket' if guard else 'Midnight dinner suit')
    main,edge,shade=(('twillBlue','dressBlue','midnight') if guard else ('dressBlue','facings','velvet'))
    profile=[(414,84.8,-52.,55.),(416,85.,-52.4,55.),(425,84.6,-52.,55.),
             (430,83.,-51.1,54.4),(439,81.,-50.7,53.),(452,78.6,-49.2,51.6),
             (464,75.,-47.7,49.),(480,72.,-46.7,46.),(497,70.,-45.,44.),
             (513,70.,-44.9,43.8),(530,71.,-45.6,44.),(549,74.,-47.8,44.9),
             (566,77.,-50.,45.),(586,79.,-50.5,45.),(592,79.3,-49.5,44.4),
             (594,79.3,-49.,44.),(603,79.,-47.,42.7),(612,78.,-44.,40.5),
             (620,75.,-40.,37.),(626,68.,-37.,34.),(632,58.,-34.,31.),
             (637,42.,-30.,27.)]
    def front(x,z):return depth(profile,x,z)
    n=52
    rows=[]
    for z,w,f,b in profile:
        row=[]
        for j,a in enumerate(_angles(n)):
            c,u=cos(a),sin(a)
            x,y,h=section(profile,z,a)
            if not guard and c>0:
                spread=abs(a if a<=pi else a-tau)
                seam=asin(min(.7,max(1.6,(z-513)*.25)/w))
                knot=3*tau/n
                arc=_lerp(0,seam,spread/knot) if spread<=knot else _lerp(seam,pi/2,(spread-knot)/(pi/2-knot))
                x,y,h=section(profile,z,arc if u>=0 else -arc)
                h+=17*_bell(x/19.)*_ramp((456-z)/41)
            tuck=.67*_bell((z-458)/32.)*sin(11*a+.067*z)
            k=1.+.079*cos(7*a)-.14*u*u-.17*_bell((z-627)/17.)+.139*tuck
            row.append((x+tuck*u,y-tuck*c,h,k))
        rows.append(row)
    count=len(rows)
    for w,f,b,z,dip,k in [(31.,-31.,25.,640.,12.,.89),(28.,-29.,23.,642.,13.,1.),
                         (25.,-27.,22.,641.,10.,.9)]:
        rows.append(cap_ring(w,f,b,z,dip,k,n))
    def dye(i,j):
        if i>=count+1:return 'skin'
        if i>=count-1:return 'polo' if not guard and min(j,n-1-j)<6 else main
        if guard:
            if i==14:return 'polished'
            if i<2:return 'dressBlue'
            if i==2:return 'midnight'
        elif i>=9 and min(j,n-1-j)<3:return 'polo'
        return main
    ids=m.grid(rows,dye)
    collar_band(m,None if guard else ids[0],ids[-1],True,n)
    if guard:
        from patrol_kit import badge, braid
        wings(m,front,main,'polished',shade)
        if female:braid(m,front)
        else:badge(m,front)
        strap(m,front,0.,414.,624.,6.3,edge,shade)
        for z in (435.,464.,495.,526.,557.,588.,613.):
            disc(m,0,z,lambda x,z:front(x,z)-1.89,2.8,2.35,
                 ('midnight','polished','insignia','silver'),10)
        for s in (-1,1):
            patch(m,front,s*41,536,17.4,34.,main,edge,shade)
            welt(m,front,(s*24.,565.),(s*58.,565.),5.2,(shade,edge,main,main))
            disc(m,s*41.,564.,lambda x,z:front(x,z)-3.2,2.7,2.,
                 (shade,'silver','diamond','polished'),8)
            welt(m,front,(s*39.,493.),(s*55.,454.),3.2,(shade,edge,main,shade))
            # Raised shoulder boards with twin silver bars.
            rows=[]
            for x in (31.,34.,39.,44.,48.,51.,55.,58.,62.,68.,72.):
                h=642.6-.406*(x-31.)
                rows.append([(s*x,y,h+d,.93+.09*d) for y,d in
                             ((-10.,0.),(-9.,1.5),(-6.,2.),(0.,2.13),(6.,2.),
                              (9.,1.5),(10.,0.),(9.,-3.),(0.,-3.),(-9.,-3.))])
            m.loft(rows,lambda i,j:'insignia' if i in (4,6) else
                   'signal' if j in (0,5) else 'midnight',shade)
        shield(m,41.,582.,lambda x,z:front(x,z)-1.35,9.6,
               ('midnight','polished','insignia','royal'))
        welt(m,front,(-56.,581.),(-26.,581.),5.3,(shade,'polished','insignia','insignia'))
        for x in (-51.,-48.,-44.,-40.,-37.,-33.):
            tube(m,[(x,front(x,z)-2.51,z) for z in (579.,583.)],.81,'dressBlue')
    else:
        # Satin peak lapels sit just outside the shirt inset and return
        # over the back yoke. The notch breaks at the buttonhole.
        lapel(m,[((.6,-46,511),(2.,-46,513)),((1.,-47.,519),(10.,-48.,524)),
                ((5.,-49.,534),(24.,-46.,543)),((11.,-51.,558),(38.,-48.,565)),
                ((15.,-54.,578),(51.,-41.,588)),((18.,-52.,590),(39.,-44.,590)),
                ((20.,-48.,600),(48.,-43.,604)),((21.,-42.,613),(42.,-37.,614)),
                ((22.,-32.,626),(38.,-30.,625)),((23.,-21.,636),(36.,-22.,630)),
                ((26.,-10.,645),(36.,-11.,633)),((26.,4.,645),(36.,7.,633)),
                ((20.,20.,645),(29.,24.,632)),((0.,26.,645),(0.,36.,632))],
              front,edge,'midnight',shade)
        wings(m,front,'collar','weave','dart')
        strap(m,front,0.,517.,606.,3.4,'polo','weave')
        for z in (541.,561.,581.,600.):
            disc(m,0.,z,lambda x,z:front(x,z)-2.,1.89,1.46,
                 ('rim','eyelet','pearl','rim'),8)
        strap(m,front,0.,432.,513.,1.22,edge,shade)
        for z in (473.,508.):
            disc(m,0.,z,lambda x,z:front(x,z)-1.9,4.31,2.21,
                 (shade,'silkGold',edge,shade),12)
        for s in (-1,1):
            welt(m,front,(s*26.,477.),(s*58.,473.),4.16,(shade,edge,main,shade))
        welt(m,front,(34.,563.),(58.,567.),3.12,(shade,edge,main,shade))
        bowtie(m,front)
        boutonniere(m,front)
    return m.dye(ash=shade).finish(angle=69)


def make(key):
    if key in ('groom','guard','guardF'):
        guard=key!='groom'
        sleeve='twillBlue' if guard else 'dressBlue'
        return [tailor(guard,key=='guardF'),jacket_sleeves('guard' if guard else key,sleeve,'polished',
                                             'dressBlue' if guard else 'facings','midnight',.4)]
    if key=='coach':return [tracksuit(True), jacket_sleeves(key,'trackBlack','lagoon','trackGrey','trackLining',1.)]
    if key=='shirt':return [tracksuit(False), jacket_sleeves(key,'alpaca','taupe','oatmeal','oatShade',.71)]
    if key in ('graduate','alumna'):return academic(key=='alumna')
    raise ValueError(key)


def tracksuit(coach):
    m=_Panel('Whistle and tracksuit' if coach else 'Counter cardigan')
    main,band,line,lining=(('trackBlack','trackGrey','lagoon','trackLining') if coach else
                            ('alpaca','oatmeal','taupe','oatShade'))
    n=64
    count=len(SHELL)
    rows=[]
    for i,(z,w,f,b) in enumerate(SHELL):
        row=[]
        for j,a in enumerate(_angles(n)):
            u,c=sin(a),cos(a)
            x,y,h=section(SHELL,z,a)
            if c>0:y=shell_front(x,z)
            crease=_bell((z-448)/11.)
            fold=(sin(9*a+.092*z)+.68*cos(6*a-.11*z))*crease
            relief=.12*cos(32*a) if not coach or i<=4 else 0.
            k=.95+.079*cos(8*a)+.12*fold+relief-.19*u*u-.16*_bell((z-438)/7.)
            if coach:
                h+=_bell((z-592.)/31.)*(4.8*max(c,0.)**3-7.2*u*u)
                h-=7.*_ramp((z-617.)/20)*max(c,0.)**2
            else:
                h-=20.*_ramp((z-593.)/44.)*max(c,0.)**2
            row.append((x+u*fold,y-max(-c,0)*fold,h+.67*fold,k))
        rows.append(row)
    if coach:
        collar=[(35,-32,29,639,8,.85),(34,-33,29,641,8,.89),(31,-32,28,650,7.,1.),
                (30,-31,27,651,6.,.94),(28,-30,26,653,6.,1.03),(24,-27,24,651,6.,.71),
                (22,-25,23,648,5.,.82)]
    else:
        collar=[(39,-37,27,639,20,.89),(38,-38,26.6,639.3,19,.95),(32,-36,25,641,17,1.),
                (31,-35,24.4,641.2,16,.97),(28,-31,24,639,12,.9),(25,-28,23,639,10,.92),
                (23,-26,22,638,8,.86)]
    for w,f,b,z,dip,k in collar:
        rows.append(cap_ring(w,f,b,z,dip,k,n))
    if coach:
        strip=[tuple(_lerp(x,y,.22) for x,y in zip(p,q)) for p,q in zip(rows[16],rows[17])]
        rows.insert(17,strip)
        count+=1
    def color(i,j):
        if i>=count-1:
            neck=([band,main,main,line,band,lining,'skin'] if coach else
                  [lining,band,band,line,'collar','collar','skin'])
            return neck[i-count+1]
        if i==0 or i==3:return lining
        if i<=2:return band
        if coach:
            if i==16:return line
            if i>16:return band
        elif i in (9,13):return band
        return main
    ids=m.grid(rows,color)
    # The jacket sits over the trousers. A turned hem closes the
    # fabric on itself without a horizontal disc passing through the waist.
    collar_band(m,None,ids[-1],True,n)
    inside=m.add([(x*.985,y*.985,z+1.2,.7) for x,y,z,k in rows[0]])
    m.return_edge([inside,ids[0]],lining)
    if coach:
        strap(m,lambda x,z:shell_front(x,z)-.27*_ramp((z-572)/18),0.,423.,627.,2.82,'rubberBlack','visor',True)
        tube(m,[(0.,-37.,624.),(0.,-35.,630.),(0.,-33.,636.),(0.,-32.,646.)],
             1.92,'rubberBlack',8)
        disc(m,0.,636.,lambda x,z:-35.,2.8,1.3,('visor','polished','insignia','visor'),8)
        for s in (-1,1):
            welt(m,shell_front,(s*42.,504.),(s*61.,457.),3.33,
                 ('trackLining','trackGrey','trackBlack','trackLining'))
        shield(m,40.,572.,lambda x,z:shell_front(x,z)-1.36,10.4,
               ('trackLining','trackGrey','insignia','dressBlue'))
        for s in (-1,1):
            # A braided whistle lanyard sits clear of the zipper and bib.
            path=[(s*x,shell_front(x,z)-3.2,z) for x,z in
                  ((26,638),(30,631),(30,619),(27,608),(23,592),(17,571),(10,550),(0,527))]
            tube(m,path,1.13,'trackLining')
            tube(m,[(x,y-.84,z) for x,y,z in path],.54,'polished')
        tube(m,[(0.,-56.,528.),(0.,-56.,522.),(-1.,-56.,516.)],[1.4,2.15,2.41],'polished',8)
        disc(m,0,514.,lambda x,z:-55.1,4.36,3.82,('trackLining','polished','insignia','visor'),10)
        tube(m,[(1.,-56.,514.),(6.,-56.,513.),(10.,-56.,511.)],[2.61,2.1,2.18],'polished',8)
    else:
        wings(m,shell_front,'cream','shell','taupe')
        # Green enamel book pin with a gilt rim and a double leaf.
        def enamel(x,z):return shell_front(x,z)-2.2
        badge=[]
        for k,d in ((.94,-1.),(1.,.1),(.953,1.),(.889,1.14)):
            row=[]
            for u,v in ((-1,.63),(-.94,1),(.94,1),(1,.63),(1,-.63),(.94,-1),(-.94,-1),(-1,-.63)):
                x,z=39.+16.*u*k,581.+6.3*v*k
                row.append((x,enamel(x,z)-d,z))
            badge.append(row)
        m.loft(badge,lambda i,j:'oatShade' if i==0 else 'silkGold','leaf')
        for s in (-1,1):
            tube(m,[(30+s*u,enamel(30+s*u,z)-1.45,z)for u,z in
                    ((0,578.2),(3.3,578.9),(3.3,584.),(0,583.1),(0,578.2))],.39,'silkGold',4)
        for w,z in ((12.4,582.6),(7.8,579.4)):
            tube(m,[(38+u,enamel(38+u,z)-1.66,z)for u in (0,.5*w,w)],.55,'shell',6)
        # Two rows of restrained diamonds in the server's wool knit.
        for z0,step in ((548.,0.),(525.,.5)):
            for j in range(-3,4):
                x0=(j+step)*18.
                if abs(x0)>58:continue
                def rhombus(dx,dz):
                    x=x0+dx
                    z=z0+dz
                    return x,shell_front(x,z)-1.02,z
                rim=m.add([rhombus(x,z) for x,z in ((0,13.),(6.,4.),(8.6,0),(6.,-4.),
                                                       (0,-13.),(-6.,-4.),(-8.6,0),(-6.,4.))])
                dye='oatmeal' if j%2 else 'oatShade'
                m.tip(rim,(x0,shell_front(x0,z0)-1.47,z0),dye)
                m.tip(rim,(x0,shell_front(x0,z0)+.45,z0),dye)
        strap(m,shell_front,0.,425.,617.,6.6,'oatmeal','oatShade')
        for z in (440.,474.,508.,542.,576.,610.):
            disc(m,0.,z,lambda x,z:shell_front(x,z)-2.,3.14,2.21,
                 ('taupe','shell','cream','taupe'))
        for s in (-1,1):
            welt(m,shell_front,(s*38.,487.),(s*59.,459.),3.69,
                 ('taupe','oatShade','oatmeal','taupe'))
    return m.dye(ash=lining).finish(angle=66)


def academic(alumna):
    """The skirt-weighted robe continues to the shoulder without a waist seam.

    Only the narrow white linen collar and neck need independent skull
    weights. Bell sleeves remain arm-weighted up to the edge of the hand.
    """
    m=_Panel('Pleated academic gown')
    n=64
    hem=200 if alumna else 183
    width=.941 if alumna else 1.
    profile=[(hem,126.,-111.,120.),(hem+2.,126.,-111.,120.),(hem+9.,125.,-110.,119.),
             (hem+11.,124.5,-109.,118.),(hem+26.,123.,-108.,116.),
             (256.,119.,-101.,113.),(285.,114.,-97.,108.),(325.,109.,-91.,98.),
             (361.,104.,-82.,91.),(399.,98.,-74.,79.),(429.,93.,-66.,72.),
             (461.,88.,-61.,65.),(489.,84.,-58.,58.),(512.,82.,-55.,53.),
             (535.,81.,-54.,51.),(554.,81.,-54.,49.),(573.,82.,-55.,49.),
             (590.,82.,-53.,47.),(606.,81.,-49.,43.),(616.,79.,-45.,40.),
             (624.,72.,-40.,36.),(632.,57.,-35.,32.),(638.,39.,-31.,28.)]
    profile=[(z,w*width,f,b) for z,w,f,b in profile]
    rows=[]
    for z,w,f,b in profile:
        row=[]
        for a in _angles(n):
            u,c=sin(a),cos(a)
            x,y,h=section(profile,z,a)
            folds=.68*cos(16*a)+.46*cos(9*a+.012*z)+.19*sin(7*a-.012*z)
            amount=_ramp((618.-z)/221.)*_ramp(abs(x)/18.)
            p=folds*(1.48+4.7*amount)
            y-=p*c
            x+=p*u
            k=.87+folds*.23+.058*cos(3*a)-.16*u*u-.182*_bell((z-605)/14)
            h+=4.41*amount*cos(4*a)+1.74*amount*folds
            row.append((x,y,h,k))
        rows.append(row)
    lining=[]
    for i in (0,4,7,9,12,15,18,21):
        lining.append([(x*.936,y*.918,z+1.,.73) for x,y,z,k in rows[i]])
    def dye(i,j):
        if i<=len(lining)-1:return 'robeLining'
        k=i-len(lining)
        if k==2:return 'royal'
        if j in (0,n-1):return 'robeLining'
        return 'robeBlack'
    ids=m.grid(lining[::-1]+rows,dye)
    m.return_edge(ids,'robeLining')
    def front(x,z):return depth(profile,x,z)-1.74
    strap(m,front,0.,hem+3.,556.,4.6,'robeLining','trackGrey')
    # Blue satin academic hood lined in a lighter shade and edged in gold.
    pairs=[((1.,-59.,525.),(3.,-59.,515.)),((4.,-59.,533.),(14.,-59.,523.)),
           ((10.,-60.,549.),(30.,-58.,537.)),((17.,-60.,568.),(45.,-53.,557.)),
           ((21.,-57.,590.),(57.,-47.,579.)),((23.,-48.,607.),(63.,-42.,599.)),
           ((24.,-33.,626.),(65.,-29.,616.)),((24.,-20.,636.),(63.,-18.,624.)),
           ((24.,-6.,643.),(60.,-3.,630.)),((23.,8.,644.),(60.,13.,629.)),
           ((21.,17.,645.),(60.,34.,616.)),((19.,23.,646.),(57.,47.,596.)),
           ((14.,25.,646.),(45.,59.,575.)),((8.,26.,646.),(26.,63.,550.)),
           ((0.,27.,646.),(0.,66.,534.))]
    def back(x,z):
        w,f,b=lp.table(profile,z)
        return .5*(f+b+(b-f)*sqrt(max(0.,1-(x/w)**2)))+1.72
    lapel(m,pairs,front,'regalia','academicGold','royal',3.1,back)
    for s in (-1,1):
        path=[(s*x,front(x,z)-6.,z) for x,z in [(3.,524.),(15.,533.),(30.,547.),
                                                  (44.,564.),(54.,583.),(60.,601.),(60.,610.)]]
        tube(m,path,1.16,'cornflower')
        path=[(s*x,front(x,z)-5.,z) for x,z in [(2.,532.),(8.,546.),(16.,568.),
                                                  (21.,590.),(23.,606.),(24.,620.)]]
        tube(m,path,1.16,'academicGold')
    # White shirt inset and a small knot inside the V.
    rows=[]
    for z,w in ((535.,2.),(551.,9.),(570.,16.),(590.,21.),(608.,24.),(622.,25.),(632.,23.),(638.,20.)):
        outer=[(-1.,.82),(-.76,1.45),(-.25,1.82),(0.,1.87),(.25,1.82),(.76,1.45),(1.,.82)]
        rows.append([(u*w,front(u*w,z)-d,z) for u,d in outer+[(t,-1.2) for t,_ in outer[::-1]]])
    m.loft(rows,lambda i,j:'polo' if j<6 else 'weave','weave')
    rows=[]
    for z,w in ((541.,.68),(559.,7.1),(579.,6.),(598.,4.6),(603.,4.7),(605.,6.2),(614.,8.),(617.,5.1)):
        rows.append([(u*w,front(u*w,z)-d,z) for u,d in
                     ((-1.,2.),(-.93,3.2),(0.,4.),(.93,3.2),(1.,2.),(.62,1.),(0.,1.),(-.62,1.))])
    m.loft(rows,lambda i,j:'royal' if i==4 or j in (0,3) else 'regalia','royal')
    for z in (521.,490.,459.):
        disc(m,0.,z,lambda x,z:front(x,z)-4.2,4.35,2.28,
             ('robeLining','academicGold','silkGold','academicGold'),10)
    shield(m,42.,582.,lambda x,z:front(x,z)-6.7,9.3,
           ('royal','academicGold','silkGold','royal'))

    neck=_Panel('Academic collar')
    wings(neck,front,'collar','weave','dart')
    rows=[cap_ring(w,f,b,z,dip,k,32) for w,f,b,z,dip,k in
          ((36.,-29.,27.,636.,14.,.87),(30.,-28.,25.,640.,15.,1.),
           (26.,-27.,23.,641.,14.,.93),(23.,-24.,21.,640.,9.,.91))]
    ids=neck.grid(rows,lambda i,j:'skin' if i==2 else 'collar')
    collar_band(neck,ids[0],ids[-1],not alumna,32)
    return [m.finish('skirt',angle=67),neck.finish(),academic_sleeves(alumna)]


def academic_sleeves(alumna):
    m=_Panel('Blue edged bell sleeves')
    for s in (-1,1):
        rows=[]
        for z,w,d,p in [(415.,25.,27.,.42),(396.,29.,31.,.74),(389.,32.,35.,1.3),
                        (388.,34.,37.,1.3),(390.,35.,38.,1.3),(395.,35.,38.,1.28),
                        (397.,34.8,37.8,1.27),(410.,34.,37.,1.14),(412.,34.,37.,1.1),
                        (418.,33.,36.,1.),(432.,31.,34.,1.),(452.,29.,32.,1.),
                        (477.,27.,29.5,.91),(502.,26.,28.,.61),(516.,26.1,28.1,.77),
                        (530.,26.,27.,.5),(550.,26.5,28.,.43),(573.,27.,29.,.54),
                        (590.,27.,28.,.53),(606.,25.,27.,.31),(616.,22.,23.,.18),
                        (622.,17.,20.,.15),(626.,12.,15.,.13),(627.,6.,9.,.08)]:
            row=[]
            for a in _angles(32):
                u,c=sin(a),cos(a)
                delta=1.52*p*(cos(6*a+.025*z)+.59*cos(4*a-.052*z))
                reach=_ramp((491-z)/86)
                inset=_ramp((z-598)/32)
                x0=77.+reach*3.-inset*18.
                rx=w+delta-(1.82 if alumna else 0.)
                h=z+3.13*reach*u+delta*.5
                row.append((s*(x0+rx*u),-c*(d+delta),h,.91+.11*delta+.16*u))
            rows.append(row)
        m.loft(rows,lambda i,j:'robeLining' if i<3 else 'royal' if i in (3,4,8) else
               'academicGold' if i in (5,7) else 'regalia' if i==6 else 'robeBlack','robeLining')
    return m.finish('arm',angle=67)
