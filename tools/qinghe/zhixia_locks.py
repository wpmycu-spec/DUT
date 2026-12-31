"""Chestnut side part and a woven three-strand braid. Neutral 2 mm paper units."""
from math import sin, cos, pi, tau, radians, exp
from mathutils import Vector
from locks import Strand, lock, shell, scalp, BROAD, MEDIUM, FINE, rgb, sat
from locks_arranged import pink_ribbon
from zhixia_pattern import plait, caress, ease


def fringe(piece):
    shell(piece,6.)
    for i,(x,y,z) in enumerate(piece.v):
        forward=2.25*ease((-y-10.)/27.)*ease((z-710.)/14.)
        cover=2.4*ease((z-738.)/18.)*ease((-y+18.)/56.)
        piece.v[i]=(x*.781,y*.844-forward,696.24+(z-648.)*.839+cover)
    # A loose part over one brow. The two inner strands start on the forehead,
    # while the outer sweep covers the hinge and turns up above the ear.
    for s in (-1,1):
        def add(points,w,h,seed,kind='bang',fine=False,spread=.44,n=18,accent=True):
            path=[]
            for j,(x,y,z) in enumerate(points):
                t=j/(len(points)-1)
                path.append((s*x+5.4*(1.-t)**1.5,y+.6*s*sin(t*pi),z+1.1*s*sin(t*tau)))
            lock(piece,path,w,h,n-2 if fine else n,seed=seed+.17*s,mode=kind,root=.24,
                 section=FINE if fine else BROAD,spread=spread,accent=accent and not fine)
        add([(2,-34,799),(9,-48,790),(22,-54,776),(34,-50,757),
             (42,-41,740),(45,-27,725)],21.,8.,2.1,'comb',accent=False)
        add([(0,-25,807),(12,-42,801),(29,-48,790),(44,-44,773),
             (51,-36,753),(53,-20,737),(51,-6,732)],21.,10.,6.6,'bob')
        add([(0,-28,810),(16,-45,803),(31,-55,786),(39,-52,767),
             (48,-46,750),(56,-33,742),(58,-20,744)],17.2,8.9,4.2,'wave')
        add([(2,-13,815),(23,-32,811),(40,-42,793),(53,-40,775),
             (58,-33,754),(60,-17,739),(56,-5,738),(53,8,728)],15.,7.6,8.7,'bob',n=22)
        add([(0,-38,798),(8,-54,791),(18,-60,775),(29,-58,755),
             (41,-49,742),(46,-35,728)],15.7,8.,2.6)
        add([(0,-36,802),(7,-52,795),(14,-63,781),(21,-65,764),
             (32,-61,749),(43,-50,738),(48,-35,731)],11.,6.1,1.5,'wave')
        add([(0,-29,812),(18,-48,807),(30,-57,796),(47,-55,771),
             (57,-46,752),(61,-31,744),(58,-11,740),(55,-3,733)],
             2.16,1.55,3.8,'wave',True,n=22)
        add([(0,-40,801),(7,-57,791),(19,-67,773),(32,-63,753),
             (40,-56,744),(43,-48,737),(44,-36,731)],2.1,1.3,7.1,'wave',True)
        add([(12,-17,812),(32,-33,804),(50,-45,781),(60,-42,759),
             (64,-22,741),(60,-8,729),(52,-2,724)],2.4,1.7,9.8,'bob',True,n=19)
        add([(24,-38,787),(49,-35,754),(52,-28,739),(46,-20,720),
             (43,-18,709),(39,-18,704)],5.8,4.55,4.8,'bob',True)
        # A deeper underlayer tucks behind the upper fringe at the temple.
        add([(10,-22,806),(24,-39,790),(38,-45,775),(48,-39,756),
             (55,-21,745),(55,-7,736),(48,13,723)],
             22.,11.,4.1,'comb',accent=False)
        add([(32,-24,772),(43,-32,758),(45,-37,745),(44,-32,733),
             (44,-26,718),(41,-21,706),(39,-17,702)],9.3,6.8,3.3,'bob',n=18)
        add([(2,-14,814),(7,-31,810),(16,-47,800),(24,-53,790),
             (31,-53,777),(40,-45,760)],19.,11.,7.1,'comb',spread=.38,accent=False)
        add([(4,-21,814),(15,-38,808),(26,-50,796),(40,-51,775),
             (49,-43,756),(55,-28,747)],12.3,6.33,5.1,'wave')
        if s>0:
            add([(1,-29,805),(1,-49,793),(4,-57,782),(9,-61,772),
                 (13,-62,762),(17,-61,756)],3.3,1.7,1.6,'wave',True,n=17)
        # Part closes across the crown in shallow arcs, without a flat cap.
        add([(3,-40,805),(3,-21,815),(4,0,816),(9,17,814),
             (15,36,814),(16,49,799),(14,56,783)],15.,6.7,1.9,'comb',spread=.42,accent=False)
        add([(11,-43,805),(14,-18,815),(16,2,816),(20,24,814),
             (24,41,805),(25,52,789),(24,59,768)],14.,6.3,2.3,'comb',accent=False)
        add([(7,-30,809),(10,-2,819),(11,13,815),(12,34,810),
             (14,53,801),(16,62,781)],2.3,1.43,4.8,'wave',True)
        path=caress(s)
        lock(piece,path,7.7,5.3,22,(s*.8,-.6,0),mode='bob',seed=s*3.,spread=.56)
        lock(piece,[(x+s*(3.24+1.8*sin(.77*i)),y+2.5*cos(i*.64),z+2.1*s-1.8)
                    for i,(x,y,z) in enumerate(path)],2.24,1.25,22,(s*.8,-.6,0),
             mode='wave',seed=5.+s,section=FINE)
    # Low wisps bend out of the central part rather than dividing the face.
    lock(piece,[(6,-43,796),(-3,-57,787),(-6,-62,771),(-4,-63,755),
                (3,-61,747),(10,-58,744)],7.36,4.8,18,(0,-1,0),
         seed=1.7,mode='wave',spread=.45,accent=True)
    lock(piece,[(3,-47,791),(-3,-61,780),(0,-65,761),
                (7,-64,751),(14,-58,747)],2.38,1.44,16,(0,-1,0),
         seed=2.3,mode='bang',section=FINE)
    lock(piece,[(5,-39,795),(-4,-56,788),(-9,-65,776),(-14,-67,760),
                (-23,-60,748),(-34,-51,745)],7.1,4.4,18,(0,-1,0),
         seed=4.3,mode='bang',accent=True)
    lock(piece,[(5,-46,792),(-4,-60,781),(-8,-65,766),
                (-16,-66,752),(-23,-59,744)],2.68,1.64,16,(0,-1,0),
         seed=6.5,mode='bang',section=FINE)


def gathered(piece):
    for s in (-1,1):
        # Blend a fan following the ear into a denser central swept panel.
        # The last two controls run under the braid at the nape.
        for j in range(9):
            az=radians(68+13.62*j)
            cross=(8-j)/8.
            def p(d,z,lift):
                x,y,h=scalp(s*(az+radians(d)),z,lift)
                return x*.786,y*.866,696.24+(h-648.)*.844
            path=[(5,-18+2.8*j,812+.8*j),p(-8,790,3.7),p(-6,778,5.4),
                  p(6*cross,747,5.),p(23*cross,717,6.7),p(44*cross,693,7.9),
                  ((34-4*j)*s,39+2.58*j,719.8+.42*j),
                  ((19-2.4*j)*s,45+1.67*j,706.2),(-6*s,49,691.4)]
            lock(piece,path,20.9,9.9,20,seed=j+s*.35,mode='bob',root=.27,
                 spread=.45,taper=.84,accent=j%3==0)
        for j in range(3):
            path=[((33-9*j)*s,-33,781+8*j),((48-2*j)*s,-29,765+12*j),
                  ((56+1.3*j)*s,-8,749+12*j),((57+1.4*j)*s,18,740+10*j),
                  ((45+1.4*j)*s,42,728+6*j),((24+j)*s,55,716+4*j),
                  (9*s,57,701+2*j),(-7*s,51,694)]
            lock(piece,path,14.5+1.4*j,7.7,19,seed=.73*s+j,mode='bob',root=.27,
                 spread=.56,taper=1.16,accent=j==1)
        lock(piece,[(39*s,-29,784),(55*s,-19,761),(65*s,-3,744),
                    (62*s,19,730),(47*s,38,720),(29*s,54,713),
                    (7*s,63,702)],2.45,1.7,20,seed=s,section=FINE,mode='bob')
        lock(piece,[(32*s,4,810),(54*s,20,778),(56*s,36,753),
                    (49*s,48,731),(33*s,59,717),(17*s,61,706),
                    (9*s,62,694)],1.46,1.17,21,seed=s,section=FINE,mode='wave')
        lock(piece,[(57*s,16,744),(52*s,26,731),(46*s,37,715),
                    (33*s,47,705),(22*s,52,694),(15*s,56,678),
                    (11*s,49,672)],8.2,5.1,18,seed=s,mode='bob')


def weave(piece,tape):
    ink,shadow,mid,lustre,sun=piece.palette
    for strand in range(3):
        rows,dye=[],[]
        for i in range(65):
            t=i/64.
            x,y,z,r=plait(tape,t,strand)
            r*=1.-.25*ease((t-.924)/.094)
            center=Vector((x,y,z))
            ang=10.94*t+tau*strand/3.+.56
            # Angle the stitch instead of flattening the strands at crossings.
            u=Vector((1,0,12.65*r*cos(ang)*10.94/140.)).normalized()
            v=Vector((0,1,0))
            ring,cols=[],[]
            for j in range(14):
                a=tau*j/14
                ridge=cos(5*a+.81*sin(ang))
                ring.append(center+u*(11.64*r*cos(a))+v*(10.68*r*sin(a)+.25*ridge))
                light=.43+.57*abs(sin(a))
                tone=shadow.lerp(mid,sat(.2+.65*light+.07*ridge))
                tone=ink.lerp(tone,sat(.58+.43*light+.13*sin(2*ang)))
                tone=tone.lerp(lustre,.21*abs(sin(a))**3+.29*max(0.,ridge)**2)
                tone=tone.lerp(sun,.11*max(0.,sin(a))**3*max(0.,sin(2*ang)))
                cols.append(tone)
            rows.append(ring)
            dye.append(cols)
        piece.skin(rows,dye)
    for j in range(7):
        a=tau*j/7.
        x=8.4*sin(a)
        y=72+7.4*cos(a)
        path=[(2.+x*.64,72,574.),(2.+x,y,559.),(-.5+1.43*x,y+1.5,543.),
              (-.4+1.43*x,y+.15,528.),(3.+x*1.2,y-5.,517+3.6*cos(2.*a)),
              (12.+x,y-13.,513+6.2*sin(a))]
        lock(piece,path,11.2,8.7,15,(sin(a),cos(a),0),mode='fall',seed=j,
             root=.61,spread=.47,taper=.92,accent=j%3==0)


def style(tape):
    top=Strand('Chestnut fringe','zhixia')
    braid=Strand('Plait hair','zhixia')
    for o in (top,braid):
        o.palette=tuple(map(rgb,('23141C','41212A','70413F','C0846F','FFC494')))
    fringe(top)
    gathered(top)
    # A wispy line arcs out of the crown into the wide side of the part.
    lock(top,[(6,-13,814),(-5,-25,819),(-21,-41,812),(-39,-50,793),
              (-53,-48,764),(-56,-43,752),(-57,-26,743)],1.92,1.44,22,(0,-1,.3),
         section=FINE,mode='wave',seed=6.7)
    lock(top,[(5,-42,799),(1,-59,785),(-3,-68,769),(-1,-69,755),
              (2,-67,749),(6,-62,746)],1.65,1.17,16,(0,-1,.3),
         section=FINE,mode='bang',seed=5.8)
    # The lightest flyaways leave small triangular windows at the temples.
    for s in (-1,1):
        lock(top,[(32*s,-39,788),(48*s,-43,772),(58*s,-40,753),
                  (65*s,-29,739),(63*s,-17,726),(55*s,-14,722)],
             1.42,1.05,22,(s*.55,-.82,0.),mode='wave',section=FINE,seed=s+3.)
        lock(top,[(45*s,8,753),(51*s,14,732),(50*s,19,715),
                  (46*s,22,705),(42*s,25,698),(34*s,32,690+s*3.6)],
             1.83,1.32,17,(s*.93,-.34,0.),mode='bob',section=FINE,seed=s+2.)
    # Lift the part and roll the outer crown continuously into the side panels.
    for i,(x,y,z) in enumerate(top.v):
        radius=(x*x+.78*(y-6.)**2)**.5
        drop=(6.9*ease(radius/49.)+.23*sin(x*.32))*ease((z-790.)/28.)
        lift=.99*exp(-((y+9.)/18)**2)*ease((z-808.)/14.)
        # Ear bows thread below the fringe. Clear the optical rings and top
        # of the lenses before easing the temple curls back alongside the jaw.
        clear=ease((-y-21.)/17.)*ease((abs(x)-18.)/12.)*ease((abs(x)-55.)/-8.)
        clear*=ease((756.-z)/11.)*ease((z-715.)/12.)
        xx=x*(1.+.029*clear-.044*ease((abs(x)-48.)/13.)*ease((z-730.)/12.))
        # Warm glints follow the curvature of the hair instead of a flat band.
        f=abs(y-6.)+.64*abs(x)
        tone=top.tint[i]
        wave=.13*exp(-((z-785.+6.17*sin(x*.14+y*.07))/11.)**2)
        wave+=.087*exp(-((z-809.-3.54*cos(y*.18+x*.14))/6.7)**2)
        luster=ease((tone.x-.144)/.38)
        top.tint[i]=tone.lerp(top.palette[-1],luster*wave*ease((f-11.)/39.))
        part=ease((-y-31.)/17.)*exp(-((x-17.)/17.)**2-((z-762.)/21.)**2)
        top.v[i]=(xx+4.61*part,y+2.34*clear,z+3.53*clear+5.74*part-drop+lift)
    high=max(p[2] for p in top.v)
    top.v[:]=[(x,y,z+(tape['levels']['crown']-high)*ease((z-782.)/34.)) for x,y,z in top.v]
    weave(braid,tape)
    knot=pink_ribbon()
    x0,y0,z0=tape['plait'][4]
    knot.v[:]=[(x0+x*.956,y0+.896*(y-76.),z0+.958*(z-508.)) for x,y,z in knot.v]
    return [top.object('crown'),braid.object('fall'),knot.object('fall')]
