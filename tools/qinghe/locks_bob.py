"""Xiacheng's loose A-line bob and a pair of yellow enamel slides."""
from math import sin, cos, radians
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import lowpoly as lp
from locks import BROAD, FINE, Strand, lock, rgb, shell


def bob(piece):
    # The bottom edge turns under the jaw. Roots spring either side of
    # the part, with a second, shorter layer over the nape.
    for side in (-1, 1):
        def sweep(az, radius, z):
            return Vector((side*radius*sin(radians(az)), 5-radius*1.08*cos(radians(az)), z))
        for i in range(7):
            a=77+16.55*i+side*1.7
            sway=sin(i*2.05+.51*side)
            path=[(side*2, 1+2*i, 794), sweep(a-13,33,790+2*sway),
                  sweep(a-5,57,770), sweep(a+2,69,738),
                  sweep(a+3,70,698), sweep(a-1,69,672),
                  sweep(a-5,55,653), sweep(a-11+8*sway,34,639+4*sway)]
            lock(piece,path,28,18,16,mode='comb',seed=i,root=.41,
                 depth=.19,spread=.6,taper=.98)

        for i in range(9):
            a=68+13.05*i-1.1*side
            sway=sin(i*2.15+.38*side)
            base=629+7*sway+2*cos(i)
            sweep_back=9*cos(i*.82)+3*side
            u=1 if i==0 else .72 if i==1 else 0
            path=[(0, -19+i*4, 793), sweep(a-10,31,796+1.5*sway),
                  sweep(a-8,55,779+sway), sweep(a-3,71,752),
                  sweep(a+1,76,719), sweep(a+3+sweep_back,78+2*sway,682),
                  sweep(a+sweep_back,75+4*sway,656),
                  sweep(a-4,60+2*sway,640+2*sway),
                  sweep(a-side*6-11,32+4*sway,base+u*10)]
            lock(piece,path,25+3*cos(i),11+2*sin(i),26,seed=i+side,section=BROAD,
                 mode='bob',root=.36,spread=.52,taper=1.12,accent=i%3!=1)
            if i in (1,3,6):
                path=[sweep(a-12,51,780),sweep(a-8,74,748),
                      sweep(a+2,77,718),sweep(a+4+sweep_back,84,683),
                      sweep(a-1+sweep_back,83,651),sweep(a-4,68,636),
                      sweep(a-18,48,635+sway*4)]
                lock(piece,path,5.6,4,19,seed=i,section=FINE,mode='bob',spread=.57)
        path=[(0,12,794),(7*side,55,784),(20*side,85,746),
              (22*side,87,709),(14*side,93,678),(-3*side,73,646),(-20*side,49,631)]
        lock(piece,path,22,9,25,seed=side,mode='bob',root=.26,spread=.51,accent=True)
        path=[(42*side,-45,747),(63*side,-25,720),(69*side,-12,692),
              (72*side,-9,668),(66*side,-12,650),(46*side,-14,639)]
        lock(piece,path,17,9,21,seed=side+.4,mode='bob',root=.31,spread=.59,accent=True)
        # Air between these strands and the silhouette reads in profile.
        for i in range(2):
            path=[(20,-20,789),(54,-26,772),(74,-28,737),
                  (88-3*i,-28+35*i,699),(89-3*i,-24+35*i,671-9*i),
                  (78,-23+29*i,655-12*i),(64,-19+21*i,650-9*i)]
            lock(piece,[(x*side,y,z+2.7*side) for x,y,z in path],
                 3.4 if i else 2.2,2,23,mode='bob',section=FINE,seed=side)


def fringe(piece):
    # Gently rounded short fringe, longer over the center of the brows.
    bangs=[
        ([(0,-18,791),(-30,-46,776),(-46,-59,751),(-54,-50,722),(-60,-29,696)],25,13),
        ([(1,-19,792),(26,-48,776),(41,-61,751),(47,-57,722),(60,-34,690)],25,13),
        ([(1,-21,791),(-25,-55,772),(-37,-66,742),(-42,-66,722),(-52,-57,703)],19,11),
        ([(1,-21,792),(19,-55,772),(31,-70,743),(38,-68,724),(48,-57,705)],22,12),
        ([(-2,-24,790),(-18,-58,771),(-23,-74,744),(-29,-77,724),(-33,-70,706)],17,11),
        ([(2,-25,790),(12,-57,769),(16,-75,746),(20,-77,725),(29,-70,710)],17,10),
        ([(-1,-22,791),(-10,-58,770),(-13,-77,745),(-12,-79,721),(-19,-71,701)],15,10),
        ([(1,-22,791),(5,-59,768),(7,-78,744),(12,-79,720),(25,-71,704)],15,9),
        ([(-1,-24,792),(-3,-59,770),(-2,-79,744),(1,-80,721),(13,-72,699)],13,9)]
    for i,(path,width,h) in enumerate(bangs):
        lock(piece,path,width,h,20,seed=i+.4,mode='bang',section=BROAD,root=.17,
             spread=.54,taper=1.21 if i<5 else 1.29,accent=i not in (0,1,5))
    for side in (-1,1):
        def add(path,w,h,**opts):
            lock(piece,[(x*side,y,z) for x,y,z in path],w,h,21,seed=side,**opts)
        add([(2,-24,790),(29,-44,779),(48,-56,750),(57,-46,717),
             (57,-37,686),(54,-38,667),(46,-45,658)],14,9,mode='bang',accent=True)
        add([(1,-15,791),(25,-32,787),(45,-46,769),(56,-52,739),
             (62,-43,711),(67,-29,688),(70,-19,667)],19,10,mode='bang',accent=True)
        add([(2,-12,792),(29,-29,787),(51,-38,767),(62,-40,739),(65,-38,708),
             (71,-39,680),(73,-31,661),(63,-25,644)],18,9,mode='bob',accent=True)
        add([(9,-51,777),(19,-74,749),(24,-79,729),(29,-74,712),
             (35,-64,701+3*side)],2.6,2,mode='bang',section=FINE)
        add([(42,-52,753),(52,-58,731),(52,-55,710),(55,-51,695),
             (55,-46,681),(49,-49,672)],3,3,mode='bang',section=FINE)
        add([(58,-37,733),(68,-39,705),(74,-40,683),(73,-39,659),
             (64,-39,647),(54,-36,646)],4,3,mode='bob',section=FINE)
        # Narrow, stepped flyaways catch the cheek light on the way to
        # the ear. Separate them from the tucked load-bearing bob.
        length=667. if side<0 else 660.
        add([(42,-52,747),(55,-47,727),(59,-40,704),
             (58,-39,687),(54,-44,length+4),(58,-40,length-5)],
             5.6,3.4,mode='bang',section=FINE,accent=True)
        add([(49,-36,726),(60,-34,711),(62,-34,697),
             (61,-33,length+13),(57,-37,length+3)],
             2.1,2.1,mode='bang',section=FINE)
    lock(piece,[(-2,-32,784),(-7,-69,758),(-8,-84,738),(-6,-82,715),(-10,-72,698)],
         2.2,1.8,17,mode='bang',seed=3,section=FINE)

    lock(piece,[(6,-37,783),(17,-72,756),(20,-81,733),(22,-81,718),(34,-67,704)],
         3.1,2.2,17,mode='bang',seed=4,section=FINE)
    lock(piece,[(-4,-43,782),(-12,-74,756),(-17,-82,736),(-20,-79,719),(-30,-70,706)],
         2.2,1.9,15,mode='bang',seed=2,section=FINE)
    # A little lift at the part, with a curved end over the crown.
    lock(piece,[(4,-41,779),(3,-24,794),(-2,-10,802),(-15,-7,804),
                (-27,-13,797),(-36,-27,786)],3.9,3.2,19,
         mode='comb',seed=2,section=FINE,accent=True)


def slides(piece,hair):
    # A fine dark metal bezel under the enamel.
    gold,orange,edge,shine,shade=map(rgb,('FFCC32','D98520','8D4C27','FFF1A1','67301F'))
    profile=[(-1,-.28,edge),(-.91,.53,orange),(-.72,1,gold),(.34,1,gold),
             (.71,.97,shine),(.87,.75,gold),(1,.23,orange),(.8,-.87,edge),
             (.13,-1,shade),(-.83,-.88,shade)]
    mesh=BVHTree.FromPolygons(hair.v,hair.f)
    for i in range(2):
        path=lp.curve([(-70+2*i,-36,726+13*i),(-63+2*i,-48,727+13*i),
                       (-54+2*i,-59,727+13*i),(-44+2*i,-66,727+13*i)],12)
        # Project each span onto the silhouette of the finished comb.
        # Round the profile over small grooves between adjacent locks.
        rays=[Vector((p.x,p.y-5,0)).normalized() for p in path]
        heights=[]
        for p,d in zip(path,rays):
            heights.append(max(mesh.ray_cast(p+d*35+Vector((0,0,z)),-d)[0].dot(d)
                               for z in (-2,0,2)))
        for j,(p,d) in enumerate(zip(path,rays)):
            level=max(h-.43*abs(k-j) for k,h in enumerate(heights))
            path[j]=p+d*(level+.28-p.dot(d))
        rows,cols=[],[]
        for j,p in enumerate(path):
            t=(path[min(j+1,11)]-path[max(0,j-1)]).normalized()
            outward=Vector((t.y,-t.x,.18)).normalized()
            width=t.cross(outward).normalized()
            r=.70 if j in (0,11) else 1
            rows.append([p+outward*y*1.4*r+width*x*3.1*r for x,y,_ in profile])
            cols.append([c.lerp(shine,.14 if j in (6,7) else 0) for _,_,c in profile])
        piece.skin(rows,cols)


def build():
    hair=Strand('Honey bob','xiacheng')
    shell(hair)
    bob(hair)
    fringe(hair)
    pins=Strand('Enamel slides','xiacheng',accessory='F5B92A')
    slides(pins,hair)
    return [hair.object(),pins.object()]
