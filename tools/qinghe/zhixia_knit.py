"""The rose cardigan. Stitch, rib and button paths follow the same cut."""
from math import cos, sin, exp, pi, tau, asin
import lowpoly as lp
from apparel import _Panel, _angles
from apparel_campus import palette, tube, disc
from zhixia_pattern import at, ease, cable

palette(cherry='#FFC1C2',sorbet='#FFD2CD',plum='#E18C91',
        shellPink='#FFDFCF',almond='#FFEFDF',clotted='#FFFBEF',husk='#E8BEA8',
        teaSkin='#FFE4D8',warmGold='#E4A269',stud='#FFFCF0',ruby='#D8807A')


def close(m,part,angle=77):
    m.name='Zhixia.'+m.name.split('.',1)[-1]
    ob=m.finish(part,angle=angle)
    if part=='knit':
        # Keep the neckline and its own paint on the same geometric edge.
        skin={i for i,mat in enumerate(ob.data.materials) if mat.name=='QH.teaSkin'}
        corners=[j for f in ob.data.polygons if f.material_index in skin for j in f.loop_indices]
        ob['unwoven']=corners
    return ob


def sweater(d):
    m=_Panel('Rose cardigan')
    levels=d['cardigan']
    angles=_angles(80)
    def profile(a,z):
        w,f,b=at(levels,z)
        u,c=sin(a),cos(a)
        # Gather fabric above the ribbed band. The front and back of the
        # pullover have different fullness; the shoulder saddle stays smooth.
        band=ease((510.-z)/3.)
        fold=sin(13.*a+.031*z)+.57*sin(19.*a-.021*z)+.41*cos(24.*a+.67)
        lift=exp(-((z-518.)/11.)**2)+.65*exp(-((z-547.)/17.)**2)
        rib=.31*cos(40.*a)*band
        r=rib+.87*fold*lift+.29*fold
        x=(w+r)*u
        swell=1.48*exp(-((z-597.)/19.)**2-((abs(x)-17.)/14.)**2)*max(0.,c)
        y=(f+b)*.5-((b-f)*.5+r)*c-swell
        k=1.041-.126*u*u+.069*r+.053*fold*lift-.153*exp(-((z-510.)/4.2)**2)
        return x,y,z,k
    rows=[[profile(a,z) for a in angles] for z,*_ in levels if z<=622.]
    band=len(rows)
    # Scoop the top opening into the clavicle; the back rides high under
    # the plait. The uppermost loops turn inward into exposed skin.
    for delta,bulge in [(-6.,.32),(-1.5,.54),(0.,.45),(.84,1.1),(2.1,1.26),
                        (6.2,.98),(8.,.66),(9.4,.3),(9.8,-1.72)]:
        row=[]
        for j,a in enumerate(angles):
            u,c=sin(a),cos(a)
            f=max(0.,c)
            z=645.8-11.9*f**2.13+1.27*abs(u)**4+delta
            ix=(delta+6.)/15.8
            w=50.6-13.4*ix
            x=(w+bulge)*u
            y=(-3.92+1.32*ix)-(31.9+9.2*f*f-5.5*ix+bulge+3.4*max(0.,-c))*c
            k=.978+.071*(j%2)-.1*u*u
            if delta<0.:
                xb,yb,_,_=profile(a,z)
                q=ease(-delta/7.)
                x+=q*(xb-x)
                y+=q*(yb-y)
            row.append((x,y,z,k))
        rows.append(row)
    edge=rows[-1]
    z0,w0,f0,b0=d['neck'][-1]
    for t in (.18,.43,.70):
        row=[]
        for j,a in enumerate(angles):
            x,y,z,_=edge[j]
            u,c=sin(a),cos(a)
            h=z+(z0-z)*t
            x+=(w0*u-x)*t
            y+=((b0+f0-(b0-f0)*c)*.5-y)*t
            shade=1.-.073*(1.-t)**2-.036*max(0.,c)*exp(-((h-654.-abs(u)*2.)/3.)**2)
            row.append((x,y,h,shade))
        rows.append(row)
    for z,w,f,b in d['neck'][::-1]:
        rows.append([(w*sin(a),(b+f-(b-f)*cos(a))*.5,z,
                      1.-.15*ease((z-673.)/27.)) for a in angles])
    def dye(i,j):
        if i<6:return ('husk','almond','clotted','almond','shellPink','plum')[i]
        if i<band+2:return 'cherry'
        if i>=band+8:return 'teaSkin'
        return ('plum','husk','almond','clotted','almond','husk')[i-band-2]
    ids=m.grid(rows,dye)
    m.ladder(ids[0],'plum')
    m.ladder(ids[-1],'teaSkin')

    def depth(x,z):
        w=at(levels,z)[0]
        angle=asin(x/w)
        y=profile(angle,z)[1]
        # Interpolate the actual front facing over the last eleven units.
        t=ease((z-624.)/13.)
        return y+t*((-3.4-37.3*cos(angle))-y)
    # Centre placket, rounded on both long edges. The button shanks meet
    # the tape even over the gathered rolls of the sweater.
    rail=[494.,496.,499.,505.,509.,512.,516.,522.,527.,535.,543.,549.,556.,
          562.,570.,577.,586.,595.,604.,613.,622.,628.,632.,637.,639.,640.]
    tape=[]
    for z in rail:
        row=[]
        for s in (1,-1):
            for j,x0 in enumerate((-6.85,-6.34,-5.62,-4.2,0.,4.2,5.62,6.34,6.85)):
                x=x0*s
                dz=.14*(1.-abs(x)/7.)
                y=depth(x,z)-(.81+1.32*s)+.37*(abs(x)/7.)**4
                row.append((x,y,z+dz,1.-.17*(abs(x)/7.)**3))
        tape.append(row)
    def facing(i,j):
        if j in (0,7):return 'plum'
        if j in (1,6):return 'almond'
        if j in (2,5):return 'shellPink'
        return 'clotted'
    m.loft(tape,facing,'husk')
    for z in (501.,534.3,568.,602.,635.2):
        def setting(x,h):return depth(x,h)-2.37
        disc(m,0.,z,setting,4.55,2.2,('plum','warmGold','almond','stud','husk'),16)
        for x in (-.98,.98):
            disc(m,x,z,lambda x,h:setting(x,h)-2.03,.49,.23,
                 ('husk','husk','ruby','ruby','ruby'),6)
    # Twin cables cross above and below each other with alternating depth.
    for s in (-1,1):
        for x0 in (20.,35.):
            for q in (0.,pi):
                path=[]
                widths=[]
                end=635.+4.*(x0>30.)
                for i in range(41):
                    z=509.5+(end-509.5)*i/40.
                    x,phase=cable(x0,z,q)
                    x*=s
                    draw=ease((z-509.)/4.)*ease((end+1.-z)/4.)
                    y=depth(x,z)-(.87+.92*phase)*draw
                    path.append((x,y,z))
                    widths.append((1.55-.15*(x0>30.))*(.51+.49*draw))
                tube(m,path,widths,'sorbet' if q else 'shellPink',5)
            edge=x0-5.2
            tube(m,[(s*edge,depth(s*edge,z)-.69,z) for z in rail if 509.<=z<=632.],
                 .44,'plum',4)
    return close(m,'knit')


def sleeves(d):
    m=_Panel('Ribbed sleeves')
    angles=_angles(40)
    shoulder=d['anchors']['shoulder']
    elbow=d['anchors']['elbow']
    for s in (-1,1):
        rows=[]
        for z,w,depth in d['puff']:
            t=max(0.,(shoulder[2]-z)/(shoulder[2]-elbow[2]))
            cx=shoulder[0]+(elbow[0]-shoulder[0])*t
            cy=shoulder[1]+(elbow[1]-shoulder[1])*t
            saddle=ease((z-626.)/33.)
            cx-=6.8*saddle
            w+=5.25*saddle*ease((661.-z)/8.)
            row=[]
            for j,a in enumerate(angles):
                u,c=sin(a),cos(a)
                fold=sin(11.*a+.027*z)+.59*cos(6.*a-.021*z)+.27*cos(14.*a+.22)
                under=ease((594.-z)/28.)*ease((z-569.)/7.)
                cap=ease((z-619.)/29.)*ease((661.-z)/7.)
                rib=ease((572.-z)/4.)
                q=.67*(.56+.84*under+.53*cap)*fold*(1.-rib)+rib*.38*(j%2)
                r=w+q
                x=cx+r*u
                y=cy-(depth+q)*c
                h=z+(.138-.094*saddle)*w*u+.61*under*fold-.84*saddle
                k=1.018+.073*u+.125*q+.19*rib*(j%2)-.206*exp(-((z-571.)/4.)**2)
                row.append((x,y,h,k))
            rows.append(row)
        lining=[]
        for i,k in ((0,.937),(4,.872),(7,.736)):
            row=[]
            for x,y,z,q in rows[i]:
                row.append((76.+(x-76.)*k,7.+(y-7.)*k,z+.99,.78))
            lining.append(row)
        def dye(i,j):
            if i<2:return 'plum'
            if i<9:return ('husk','almond','clotted','almond','shellPink','plum','sorbet')[i-2]
            return 'cherry'
        # Lift the front of the ribbing over the fold of the elbow. The
        # camera pose brings the forearm to the inner rim. Leave the sleeve
        # open at the liner, with no hidden polygon cutting across the arm.
        def cut(x,y,z,k):
            fold=ease((580.-z)/19.)*ease((5.-y)/12.)
            return s*x,y-.63*fold,z+4.75*fold,k
        ids=m.grid([[cut(*p) for p in row] for row in lining[::-1]+rows],dye)
        m.ladder(ids[-1],'plum')
    return close(m,'puff')


def paint(ob,part):
    """Knit grain is UV, larger folds are geometry. Clip the atlas at the neck."""
    if part not in ('knit','puff','denim'):return
    import numpy as np
    import bpy
    mesh=ob.data
    points=np.empty((len(mesh.vertices),3),'f')
    mesh.vertices.foreach_get('co',points.ravel())
    x,y,z=points.T/lp.SCALE
    if part=='denim':
        q=56.+.57*x+.12*y
        h=368.+(z-38.)*.184
        # Shade the two loaded diagonals above the cuff. Fade the front
        # crease towards the slack inside leg. No horizontal knee band.
        side=(np.abs(x)-33.)/34.
        front=np.clip((5.-y)/36.,0.,1.)
        def bell(a):return np.exp(-a*a)
        gather=z-79.-13.3*side
        fold=.052*bell((gather-15.)/8.5)-.085*bell((gather-6.)/7.3)
        fold+=.056*bell((z-65.+12.*side)/6.7)-.074*bell((z-58.+12.*side)/5.)
        knee=z-255.-23.*side
        fold+=.044*bell((knee-13.)/9.7)-.065*bell(knee/8.7)
        shade=1.+front*fold-.047*bell((side-.61)/.32)*bell((z-172.)/138.)
        corners=np.empty(len(mesh.loops),'i')
        mesh.loops.foreach_get('vertex_index',corners)
        color=mesh.color_attributes['Tint'].data
        pigment=np.empty((len(color),4),'f')
        color.foreach_get('color',pigment.ravel())
        pigment[:,:3]=np.clip(pigment[:,:3]*shade[corners,None],0.,1.)
        color.foreach_set('color',pigment.ravel())
    elif part=='puff':
        center=62.+.165*np.maximum(0.,645.-z)
        q=58.+(np.abs(x)-center)*1.8+.32*y
        h=10.+(z-553.)*3.03
    else:
        q=57.+.83*x+.063*y
        h=9.+(z-493.)*1.96
    ids=np.empty(len(mesh.loops),'i')
    mesh.loops.foreach_get('vertex_index',ids)
    uv=np.stack((np.clip(h,7.,453.),1024.-np.clip(q,5.,110.)),axis=1)[ids]/1024.
    if part=='knit':
        uv[list(ob['unwoven'])]=(.5,.975)
        del ob['unwoven']
    mesh.uv_layers[0].data.foreach_set('uv',uv.astype('f').ravel())
    ob['paint']=True
    material=mesh.materials[0].copy()
    material.name=ob.name.split('.')[0]+' • spun cotton'
    mesh.materials[0]=material
    nodes=material.node_tree.nodes
    link=material.node_tree.links.new
    old=next(n for n in nodes if n.type=='VERTEX_COLOR')
    target=old.outputs[0].links[0].to_socket
    yarn=nodes.new('ShaderNodeTexImage')
    yarn.image=next(img for img in bpy.data.images if img.name.startswith('Lagoon'))
    yarn.location=-1090,-260
    product=nodes.new('ShaderNodeMixRGB')
    product.location=-583,0
    product.blend_type='MULTIPLY'
    product.inputs[0].default_value=1.
    link(old.outputs[0],product.inputs[1])
    link(yarn.outputs['Color'],product.inputs[2])
    link(product.outputs[0],target)
