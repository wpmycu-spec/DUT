"""Scalloped tulle, sweetheart neckline, pearl fastening and camellia train."""
from math import asin,cos,sin,tau,pi
from apparel import _Panel,_angles,_bell,_lerp
from apparel_campus import palette,tube
from apparel_botanic import blossom
from yuning_dress import apply_surface,pearl
from camellia_pattern import crest,interpolate,fabric,ease

palette(lantern='#FFFBF2',weddingOpal='#FFF6EA',bloom='#FFF7EA',icing='#FFFDF8',
        goldThread='#EAC58D',mutedGold='#C88659',damask='#F7D8AD',cutSilk='#FFEEDE',
        candle='#FCE3D0',floss='#E7CBBE',camelliaBlush='#F3CBC1',weddingMatte='#D6BCC2',
        tulleSkin='#FFE6DB')


def close(m,part,angle=79):
    m.name='Bride.'+m.name.split('.',1)[-1]
    return m.finish(part,angle=angle)


def foundations(d):
    """One continuous panel from the strapless neckline to the clavicle."""
    m=_Panel('Sweetheart silk')
    n=80
    levels=d['bodice']
    def profile(a,z,bias=0.,cloth=1.):
        w,f,b=interpolate(levels,z)
        c,u=cos(a),sin(a)
        folds=sin(12.*a+.023*z)+.42*cos(18.*a-.018*z)
        stitch=.53*folds*cloth*(.37+.63*_bell((z-538.)/35.))
        k=.987+.09*stitch-.071*u*u-.092*_bell((z-526.)/7.)
        fullness=1.28*_bell((z-594.)/24.)*_bell((abs(u)-.41)/.19)*max(0.,c)**2.7
        t=bias+stitch
        return (w+t)*u,(b+f)*.5-((b-f)*.5+t)*c-fullness,z,k
    aa=_angles(n)
    rows=[[profile(a,z) for a in aa]for z,*_ in levels if z<=567.]
    for f in (.24,.46,.65,.84):
        rows.append([profile(a,_lerp(567.,crest(a)-7.84,f))for a in aa])
    q=len(rows)
    for h,r in ((-7.84,.4),(-7.,1.2),(-5.,1.5),(-2.37,1.57),(-.66,1.28),(.44,.38),(.64,-.17)):
        rows.append([profile(a,crest(a)+h+1.15*cos(22.*a),r)for a in aa])
    for f in (.18,.41,.58,.72,.86,1.):
        row=[]
        for a in aa:
            z=_lerp(crest(a)+.64+1.15*cos(22*a),660.,f)
            x,y,h,k=profile(a,z,0.,1.-ease(f*2.6))
            bone=1.73*_bell((z-648.+.194*abs(x))/3.)*max(0.,cos(a))*ease(abs(x)/8.)
            row.append((x,y-bone,h,k+.026*bone))
        rows.append(row)
    for z,w,f,b in d['neck']:
        rows.append([(w*sin(a),.5*(b+f-(b-f)*cos(a)),z,
                      .994-.15*_bell((z-690.)/9.5)*max(0.,cos(a))) for a in aa])
    def dye(i,j):
        if i<q-1:return 'weddingOpal'
        if i<q+6:return ('cutSilk','floss','candle','goldThread','icing','lantern','candle')[i-q+1]
        return 'tulleSkin'
    ids=m.grid(rows,dye)
    m.ladder(ids[0],'weddingMatte')
    m.ladder(ids[-1],'tulleSkin')
    def seam(x,z,depth):
        w=interpolate(levels,z)[0]
        a=asin(x/w)
        _,y,z,_=profile(a,z,depth)
        return x,y,z
    for side in (-1,1):
        # Curved princess seams are couched with a narrower raised thread.
        for j,offset in enumerate((0.,1.7)):
            pts=[]
            for k in range(24):
                t=k/23.
                x=side*(21.7+2.23*t-2.47*sin(pi*t)+offset)
                pts.append(seam(x,524.+87.*t,1.+.47*j))
            tube(m,pts,.57 if j else 1.1,'floss' if j else 'icing',5)
        # Tight lace vine just inside the curved sweetheart edge.
        def petal(x,z,t):return seam(side*x,z,1.24+t)
        for j,(x,z,r) in enumerate(((4,592,4.76),(11,596,5.98),(19,599,5.13),
                                 (27,603,5.63),(36,605,4.3),(42,607,3.91),
                                 (11,585,3.6),(18,588,2.92),(3,579,2.11))):
            blossom(m,petal,x,z,r,.82+j*.32,'candle' if j%2 else 'icing','goldThread',6)
        for j in range(8):
            p=seam(side*(3.6+j*4.9),591.+j*1.92+(-6.32 if j>5 else 9.28),2.4)
            pearl(m,p,1.46,'icing','damask')
    # An open pearl necklace follows the front of the clavicle; its
    # teardrop pendant stays clear of the gold piping below.
    necklace=[]
    for i in range(31):
        a=pi*(i/30.-.5)*.98
        z=658.1-25.*cos(a)**2.1
        x=25.4*sin(a)
        p=seam(x,z,.83)
        necklace.append(p)
        if i%2==0:pearl(m,p,1.71 if i not in (14,16) else 1.93,'icing','damask')
    tube(m,necklace,.64,'goldThread',5)
    drop=[seam(0.,z,1.46)for z in (633.,630.,628.,626.)]
    tube(m,drop,.81,'goldThread',6)
    pearl(m,drop[-1],3.14,'goldThread','icing')
    pearl(m,seam(0.,626.,3.08),2.18,'icing','bloom')
    # Back row of satin-covered buttons below the scoop.
    for z in range(534,584,6):
        p=profile(pi,z,1.52)
        pearl(m,p[:3],2.24,'damask','icing')
    return close(m,'blouse')


def petals(d):
    n=40
    m=_Panel('Scallop sleeves')
    levels=d['sleeve']
    for side in (-1,1):
        heights=[573.,574.8,576.,578.6,580.,581.,584.,589.,594.,601.,609.,618.,625.,
                 631.,635.,640.,644.,648.,651.,652.,653.]
        rows=[]
        for z in heights:
            w,r=interpolate(levels,z)
            saddle=ease((z-623.)/33.)
            cx=64.5+.162*(641.-z)-7.21*saddle
            cy=4.+.044*(641.-z)
            row=[]
            for j,a in enumerate(_angles(n)):
                u,c=sin(a),cos(a)
                free=ease((652.-z)/74.)
                q=sin(8*a+.014*z)+.43*cos(12*a-.027*z)
                pleat=1.41*free*q
                wave=(2.71*cos(8.*a+.58)+1.2*sin(3.*a+.66))*free
                h=z+.143*u*w+wave+.31*(j%2)*ease((579.-z)/4.)
                x=cx+(w+pleat)*u*(1.-.14*ease((-u-.31)/.53))
                y=cy-(r+pleat)*c
                k=.987+.079*q*free-.127*max(0.,-u)**2
                row.append((x,y,h,k))
            rows.append(row)
        lining=[]
        for i,k in ((0,.96),(4,.91),(7,.82)):
            row=[]
            for x,y,h,v in rows[i]:
                cx=64.5+.162*(641.-h)
                cy=4.+.044*(641.-h)
                row.append((cx+(x-cx)*k,cy+(y-cy)*k,h+.79,.91*v))
            lining.append(row)
        def dye(i,j):
            if i<2:return 'weddingMatte'
            if i<9:return ('floss','icing','goldThread','icing','floss','cutSilk','lantern')[i-2]
            return 'weddingOpal'
        ids=m.grid([[(side*x,y,h,k)for x,y,h,k in row]for row in lining[::-1]+rows],dye)
        m.ladder(ids[-1],'lantern')
        for a,z,r in ((.07,593.,4.64),(.51,599.,3.5),(.94,595.,4.39),
                      (1.68,591.,4.35),(2.23,597.,3.36),(2.91,593.,3.9)):
            def point(dx,h,t):
                x,y,z0=apply_surface(rows,heights,a+dx/26.,h,t+.31)
                return side*x,y,z0
            blossom(m,point,0.,z,r,.41,'candle','goldThread',6)
    return close(m,'scallop')


def sash():
    m=_Panel('Pearled sash')
    rows=[]
    for z,w,r in [(512.,43.,34.2),(511.,46.,37.),(512.,46.4,37.5),(514.,46.3,37.4),
                      (515.,45.8,36.9),(525.,45.7,36.9),(526.,46.,37.4),
                      (527.9,46.3,37.5),(529.1,46.,37.3),(530.,45.6,37.2),(530.,42.,32.)]:
        rows.append([(w*sin(a),-1.6-r*cos(a),z+.9*cos(3*a),1.+.056*sin(a*4.))for a in _angles(48)])
    ids=m.grid(rows,lambda i,j:'goldThread' if i in (2,7) else 'candle' if i in (0,3,6,9) else 'camelliaBlush')
    m.return_edge(ids,'weddingMatte')
    def surface(x,z,t):return x,-40.1-t+.0089*x*x,z
    blossom(m,surface,0.,521.,10.4,.11,'candle','goldThread',7)
    blossom(m,surface,0.,521.,7.3,.51,'icing','mutedGold',7)
    pearl(m,(0.,-43.,521.),3.12,'icing','damask')
    for side in (-1,1):
        for i in range(4):
            x=side*(10.+4.74*i)
            pearl(m,surface(x,520.6+.55*sin(i*.83),.6),1.84,'icing','damask')
    return close(m,'silk')


def train(d):
    m=_Panel('Camellia train')
    for under in (True,False):
        n=80 if under else 112
        angles=_angles(n)
        z0=d['levels']['inner' if under else 'outer']
        heights=[z0+i for i in (0.,1.4,3.5,5.2,7.4,11.,16.,24.,31.)]
        heights+=([58.,74.,95.,117.,153.] if under else
                  [103.,116.,133.,157.,182.,212.,244.,274.,305.,336.,360.,
                   383.,401.,420.,434.,451.,464.,480.,496.,510.,517.])
        rows=[]
        for i,z in enumerate(heights):
            row=[]
            for j,a in enumerate(angles):
                bias=(.26,.89,.74,.58,.21,0.)[i] if i<6 else 0.
                x,y,h,k=fabric(d,a,z,under,bias)
                h+=1.02*(j%2)*(1.-ease((z-z0)/5.))
                row.append((x,y,h,k))
            rows.append(row)
        lin=[]
        for i in (0,4,6,*range(8,len(rows),2),len(rows)-1):
            if i==len(rows)-1 and len(rows)%2:continue
            t=.994 if i==0 else .972 if heights[i]<320 else .96
            lin.append([(x*t,y*t,h+(.76 if i==0 else 0.),.762+.11*k)for x,y,h,k in rows[i]])
        q=len(lin)
        def dye(i,j):
            if i<q-1:return 'weddingMatte'
            if i-q in (-1,0,2,4):return 'floss'
            if i-q in (1,7):return 'goldThread'
            if i-q==3:return 'icing'
            return 'cutSilk' if under else 'lantern'
        ids=m.grid(lin[::-1]+rows,dye)
        m.return_edge(ids,'weddingMatte')
        if under:continue
        # Each raised blossom is evaluated on the gathered surface, so
        # the stems and petals follow the scalloped train on all sides.
        for i in range(16):
            axis=tau*(i+.5)/16.
            for j,(dx,z,r) in enumerate(((0.,112.,6.5),(-11.,109.,3.84),(11.,109.,3.84),
                                         (0.,125.,3.1),(28.,102.,3.9),(-28.,102.,3.9))):
                def point(x,h,t):
                    return apply_surface(rows,heights,axis+x/169.,h,t+.66)
                blossom(m,point,dx,z,r,.34*j+.17,'candle' if j%2 else 'icing','goldThread',7)
    return close(m,'silk')


def gown(d):
    return [foundations(d),petals(d),sash(),train(d)]
