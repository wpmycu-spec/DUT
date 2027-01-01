"""Articulated cargo trousers, gusset and folded bellows pockets."""
from math import sin,cos,pi,tau
import lowpoly as lp
from binding import smooth
from limbs import _piping
from linyue_kit import bell, mix
from wenyu_shell import Cut, lap, N, theta


def leg(tape,a,z,r=0.):
    # Bias seams and a pair of transverse creases below the knee.
    x,y,w,d=lp.table(tape['cargo'],z)
    c,s=cos(a),sin(a)
    outer=max(0.,s)
    vertical=(.36*cos(14.*a+.032*z)+.72*sin(7.*a-.023*z)+.47*sin(5.*a+.029*z))*smooth(z,94.,123.)
    v=z-254.+17.*s+8.*sin(2.*a)
    knee=(2.44*bell((v-9.)/7.)-3.91*bell(v/5.9)+1.53*bell((v+8.)/6.2))
    k=z-224.-14.*s+3.*sin(3.*a)
    shin=(2.14*bell((k-7.)/7.)-2.86*bell(k/5.)+1.49*bell((k+6.)/6.25))
    f=z-114.-9.*c-4.*sin(2.*a)
    gather=(1.84*sin(.29*z+2.29*c)+1.16*sin(.12*z+5.3*a))*smooth(z,96.,108.)*smooth(z,154.,115.)
    gather+=-2.41*bell(f/4.35)+1.72*bell((f+5.)/4.)
    amount=(vertical+knee+shin+gather)*smooth(z,350.,315.)
    amount+=smooth(z,97.,94.)*(.63*cos(17.*a)+.22*sin(21.*a))
    amount+=.77*bell((a-pi*.5)/.092)
    X=x+(w+amount+r)*s
    Y=y-(d+amount+r)*c
    h=z+1.3*sin(3.*a+.73)*smooth(z,365.,320.)*smooth(z,98.,136.)
    shade=5.43*amount-10.*max(0.,-s)**3-4.*outer
    return X,Y,h,0.,shade


def cargo(tape):
    m=Cut('Field cargo trousers')
    extra=16
    n=2*N+extra
    angles=[tau*(j-extra/2)/n for j in range(n)]
    waist=m.add([lap(j) for j in range(2*N+1)])
    for z in (438.,432.,423.,415.,406.):
        w,f,b=lp.table(tape['waist'],z)
        row=[]
        for j in range(2*N+1):
            a=mix(theta(j),j*pi/(2*N),smooth(z,443.,410.))
            c,s=cos(a),sin(a)
            fold=(.71*cos(a*9.-.02*z)+.52*sin(6.*a+.032*z))*(1.-s**4)
            row.append(((w+fold)*s,mix(f,b,.5-.5*c)-fold*c,z,0.,4.*fold-11.*smooth(z,410.,441.)))
        now=m.add(row)
        m.bridge(waist,now,'cargo')
        waist=now
    prev=waist+m.add([(0.,1.+48.*cos(pi*j/extra),406.-31.*sin(pi*j/extra),0.,-11.)
                      for j in range(1,extra)])
    top=[m.v[i]+(m.shade[i],) for i in prev]
    for k in range(1,10):
        row=[]
        for j,(x,y,z,c) in enumerate(top):
            a=angles[j]
            u,v,h,_,tint=leg(tape,a,358.)
            under=sin(pi*(j-2*N)/extra) if j>2*N else 0.
            t=k/9
            blend=under*t+(1.-under)*smooth(t,0.,1.)
            roll=1.46*sin(t*pi)**2
            row.append((mix(x,u,blend)+roll*max(0.,sin(a))**3,
                        mix(y,v,blend)-roll*cos(a)**3,
                        mix(z,h,t+under*(1.-cos(pi*t*.5)-t)),0.,mix(c,tint,t)))
        now=m.add(row)
        m.bridge(prev,now,'cargo',True)
        prev=now
    for z,r,col in [(z,0.,'cargo') for z in
        (349.,339.,329.,319.,310.,301.,295.,289.,283.,277.,271.,265.,259.,253.,247.,241.,235.,
         229.,223.,217.,211.,204.,196.,187.,177.,168.,157.,148.,139.,133.,127.,122.,117.,112.,108.,
         104.,101.,98.)]+[(96.,-.52,'crease'),(95.,.55,'stitch'),(93.8,.35,'char'),
          (84.,.33,'char'),(81.7,.34,'char'),(80.,.4,'stitch'),(79.,-.3,'char'),(79.,-1.45,'crease')]:
        now=m.add([leg(tape,a,z,r) for a in angles])
        def band(j):
            if j==23 and z>98.:return 'char'
            return col
        m.bridge(prev,now,band,True)
        prev=now
    # Skin continues inside the shoe. It is part of the same calf mesh.
    for z,w,d,col,v in [(80.3,12.54,14.31,'warm',-19.),(79.,12.45,14.23,'warm',-13.),
                         (75.,12.4,14.10,'skin',-4.),(69.,12.4,14.2,'skin',-7.),
                         (62.,12.54,14.3,'skin',-15.),(55.,13.,14.3,'skin',-23.),
                         (43.,12.7,13.7,'skin',-29.)]:
        now=m.add([(50.5+w*sin(a),6.-d*cos(a),z,0.,v) for a in angles])
        m.bridge(prev,now,col,True)
        prev=now
    return m.finish('cargo')
