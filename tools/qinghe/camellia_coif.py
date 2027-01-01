"""Lifted side part, gathered nape and a low coiled knot below the wedding comb."""
from math import sin,cos,pi,tau,radians,exp
from locks import Strand,lock,scalp,shell,rgb,BROAD,MEDIUM,FINE
from camellia_pattern import ease


def hair(label):
    part=Strand(label,'yuning')
    part.name=part.name.replace('Yuning','Bride')
    part.palette=tuple(map(rgb,('26101F','321827','452836','784654','C79481')))
    return part


def convert(p):
    x,y,z=p
    return x*.765,y*.824,694.6+(z-648.)*.802


def gather(piece):
    shell(piece,-12.,crown_lift=4.)
    piece.v[:]=[convert(p) for p in piece.v]
    piece.v[:]=[(x,y,z-3.48*ease((z-790.)/16.)) for x,y,z in piece.v]
    for sign in (-1,1):
        for j in range(10):
            start=sign*(48.+j*14.4)
            middle=sign*(72.+j*11.97)
            pull=1.14*sin(2.1*j+sign)
            points=[(-12.,2+2.2*j,804.),
                    (sign*(11.+6.7*sin(j*.34)),2.4+j*2.6,808.3-.51*j),
                    convert(scalp(radians(start-14*sign),788,6.3)),
                    convert(scalp(radians(start),772+pull,4.3)),
                    convert(scalp(radians(middle),739.+pull,5.2)),
                    convert(scalp(radians(middle),710+pull,4.1)),
                    (sign*(42-3.84*j),54.+1.3*j,724.+3.14*pull),
                    (sign*(11-.76*j),63.,716.+pull)]
            lock(piece,points,22.,11.9,18,mode='comb',seed=j+.26*sign,
                 root=.37,spread=.48,taper=.89,accent=j%3==2)
        # Crest of the outer wave carries the side teeth of the comb.
        lock(piece,[(sign*x,y,z)for x,y,z in
             ((9.,3.,808.),(32.,2.,802.),(50.,2.,790.),(59.,1.,777.),
              (62.,0.,762.),(59.,10.,747.),(44.,35.,733.),(26.,50.,716.))],
             18.1,10.7,21,mode='wave',seed=.53+sign,root=.34,spread=.49,taper=.84)
        for j in range(5):
            a=105.+j*18.
            pts=[convert(scalp(radians(sign*a),z,3.8 if z>672 else 1.6))
                 for z in (719.,696.,681.,666.)]
            pts.extend([(sign*(36.-7.*j),42.+2.*j,703.+.78*j),
                        (sign*(16.-2.*j),57.,708.+j*1.12)])
            lock(piece,pts,21.6,8.6,14,mode='comb',seed=4.+j+.41*sign,
                 root=.71,spread=.33,taper=.85,accent=j%2==1)
        # Three combed side waves overlap over the ear and pass into the knot.
        for j in range(3):
            p=[(23.,-29.,790.),(43.,-38.,777.6),(55.,-21.,752.),
               (54.3,1.6,741.),(51.2,23.,738.),(40.,45.,727.),(27.,53.,718.),(10.,55.,712.)]
            pts=[(sign*(x+1.23*j),y+.92*j,z+j*6.5) for x,y,z in p]
            lock(piece,pts,16.2-j*.68,8.8,19,mode='comb',seed=j+sign*1.2,root=.4,
                 section=BROAD,spread=.47,taper=.72,accent=True)
        lock(piece,[(sign*x,y,z) for x,y,z in ((48.,-27.,753.),(56.2,-9.,739.),
                (55.2,1.,728.),(49.,13.,714.),(42.,22.,702.),(39.,26.,687.),(45.,21.,679.))],
             3.5,2.41,17,mode='wave',seed=sign,section=FINE)


def parting(piece):
    def sweep(path,w,h,n,seed,accent=True):
        lock(piece,path,w,h,n,mode='wave',seed=seed,section=BROAD if w>12. else
             MEDIUM if w>5. else FINE,root=.292,spread=.38,taper=1.36,accent=accent)
    sweep([(-14.,-31.,799.),(-23.,-47.,788.),(-36.,-53.,762.),(-44.,-45.,744.),
           (-47.,-31.,723.),(-44.,-29.,701.)],19.1,10.6,17,6.3)
    sweep([(-9.,-13.,798.),(-26.,-39.,799.),(-42.,-48.,777.),(-52.,-35.,757.),
           (-55.,-18.,733.),(-51.,-13.,719.)],21.8,11.5,19,6.7)
    sweep([(-8.,-28.,786.),(-19.,-55.,781.),(-29.,-59.,761.),(-38.,-54.,751.),
           (-45.,-39.,732.),(-41.,-30.,718.)],14.,9.6,18,1.2)
    sweep([(-13.,-53.,779.),(-24.,-65.,769.),(-33.,-61.,754.),(-42.,-48.,745.),
           (-45.,-37.,730.)],2.83,2.5,17,1.5,False)
    sweep([(-11.,-26.,795.),(-3.,-51.,794.),(19.,-54.,777.),(33.,-50.,760.),
           (51.,-32.,748.),(56.,-9.,740.),(52.,15.,736.)],31.,14.4,19,5.3)
    sweep([(-12.,-19.,796.),(-1.,-45.,798.),(23.,-49.,788.),(43.,-43.,773.),
           (54.,-26.,749.),(51.5,-8.,728.),(48.,5.,718.)],23.,12.,18,3.1)
    sweep([(-14.,-45.,787.),(-3.,-61.,775.),(14.,-63.,760.),(29.,-57.,750.),
           (42.,-43.,739.),(49.,-31.,721.),(45.,-24.,710.)],20.5,9.62,17,3.6)
    sweep([(-14.,-53.,782.),(-8.,-60.,766.),(3.,-67.,753.),(16.,-66.,746.),
           (23.,-60.,742.)],10.,6.,16,4.9)
    sweep([(-12.,-54.,775.),(-10.,-65.,761.),(-4.,-65.,749.),(3.,-64.,742.),
           (10.,-63.,741.)],3.47,2.4,16,2.45,False)
    sweep([(-17.,-52.,790.),(1.,-65.,780.),(19.,-62.,769.),(40.,-54.,758.),
           (52.,-40.,749.),(54.,-30.,742.)],3.42,2.32,18,1.76,False)
    sweep([(-13.,-18.,798.),(-16.,-33.,802.),(-19.,-42.,791.),(-16.,-52.,776.)],
          14.,9.8,14,2.51)
    for s in (-1,1):
        # A wispy lock starts in front of the ear, arcs away from the
        # jaw and returns just above the neckline.
        curl=[(42.,-26.,757.),(47.,-28.,742.),(43.,-31.,722.),
              (44.,-29.,707.),(49.,-24.,694.),(47.,-21.,680.),
              (39.,-24.,675.),(35.,-21.,680.)]
        sweep([(s*x,y+4.5*s,z+s*4.)for x,y,z in curl],7.64,5.91,21,2.7+s)
        sweep([(s*(x+3.),y+4.5*s,z+s*4.+3.41)for x,y,z in curl],2.3,1.83,19,3.1+s,False)
        # Tiny interleaved wisps along the hairline, below the comb.
        sweep([(-13.+s*4.,-22.,801.),(19.*s,-32.,806.),(42.*s,-21.,794.),
               (55.*s,1.,773.),(61.*s,29.,751.),(51.*s,43.,738.)],2.25,1.52,16,3.8+s,False)


def knot(part):
    # A shallow central roll remains under the plait even at the far cut.
    _,shadow,mid,light,_=part.palette
    grid=[]
    dye=[]
    for i in range(1,14):
        b=pi*i/14.
        row=[]
        colours=[]
        for j in range(36):
            a=tau*j/36.
            row.append((37.*sin(a)*sin(b),61.-21.*cos(a)*sin(b),722.+26.*cos(b)))
            colours.append(shadow.lerp(mid,.41+.4*cos(9.*a+b*.9)))
        grid.append(row)
        dye.append(colours)
    rows=part.skin(grid,dye,False)
    part.spike(rows[0],(0.,61.,748.),mid)
    part.spike(rows[-1],(0.,61.,696.),shadow)
    # Broad overlapping ribbons spiral inward from the lifted nape.
    # Their long edges cross the roll on alternating sides of the seam.
    for i in range(8):
        pts=[]
        for j in range(9):
            t=j/8.
            a=i*tau/8.+1.64*t
            r=1.+.138*sin(pi*t)-.79*t*t
            x=37.*cos(a)*r
            z=722.+26.*sin(a)*r
            y=56.+29.4*sin(1.94*t)+1.35*sin(i*1.9+t*2.6)
            pts.append((x,y,z))
        lock(part,pts,19.5,10.2,21,(0.,1.,0.),seed=i*.57,mode='wave',
             spread=.46,root=.54,taper=.75,section=BROAD,accent=i%2==0)
    for i in range(3):
        path=[]
        for j in range(8):
            t=j/7.
            a=tau*i/3.+t*3.28
            r=1.-.86*t
            path.append((23.*cos(a)*r,78.+13.1*sin(2.6*t),722.+16.*sin(a)*r))
        lock(part,path,12.1,6.6,15,(0.,1.,0.),seed=i*.96,mode='wave',
             spread=.44,root=.62,taper=.76)


def style(d):
    main=hair('Camellia fringe')
    gather(main)
    parting(main)
    # Keep the crown directly under the game's pearl comb, including
    # the outermost curled strand. Width increases toward the temples.
    for j,(x,y,z) in enumerate(main.v):
        t=ease((z-763.)/51.)
        temple=ease((abs(x)-32.)/17.)*ease((z-702.)/41.)
        x*=1.+.013*ease((z-731.)/27.)-.052*temple+.025*ease((z-751.)/21.)
        front=ease((-y-24.)/22.)
        z+=front*ease((788.-z)/26.)*ease((z-728.)/17.)*5.3
        y+=front*(3.2+1.79*temple)
        # Round the upper forehead into the comb and fall away at the
        # gathered edge of the veil behind the crown.
        top=817.3-.0083*x*x-.0046*(y-9.)**2-.0038*max(0.,y-19.)**2
        rise=z+5.1*t+1.67*t*exp(-((y-9.)/22.)**2)
        z=min(rise,top-.047*max(0.,rise-top))

        main.v[j]=(x,y,z)
    bun=hair('Braided coil')
    knot(bun)
    bun.v[:]=[(x*.831,55.+(y-61.)*.91,726.+(z-722.)*.82)for x,y,z in bun.v]
    return [main.object('crown'),bun.object('crown')]
