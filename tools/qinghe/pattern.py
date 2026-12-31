"""Before Blender: the standing master, the raglan cut and the distal landmarks.

These three drawings only consume the approved tape and the parametric Atelier
templates. Keep them independent of GLB, texture and orthographic review code.
"""
import json
from math import pi
import numpy as np

import foot_form
import hand_form
from board import PEN, NOTE, PRINT, TEAL, RED, page, field, dot, text, line, spline, ellipse

CLOTH='#cbe0fc'
UNDER='#fbf6f3'
GUIDE='#c3ceda'


def stroke(book,pts,c=PEN,thickness=1.65,level=4):
    a=np.asarray(pts)
    book.ink(0,level,spline(a,54) if len(a)>2 else a,c,thickness,(.65,1,.91,.65))


def fill(book,left,right,colour,level=2):
    a,b=(spline(path,52) for path in (left,right))
    book.fill(0,level,np.vstack([a,b[::-1]]),colour)
    for path in (a,b):
        book.ink(0,level+1,path,PEN,1.7,(.6,.94,.83,.75))


def save(directory,book,name,i,title,labels,notice):
    content=['<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000">',
             '<rect width="1600" height="1000" fill="#fffdfb"/>',
             text(68,67,'晴禾',34,PRINT,serif=True,spacing=5),line(163,39,143,69,PEN),
             text(183,65,title,27,PRINT,serif=True,spacing=3),
             text(1532,62,f'{i:02d}   /   03       站姿纸样     ·     单位  cm',17,PEN,'end'),
             line(68,91,1532,91),line(68,91,146,91,RED,3),
             field(book),*labels,line(68,916,1532,916),text(68,958,notice,17,NOTE),
             text(1532,958,'网球社    /    蓝白运动外套',17,TEAL,'end'),'</svg>']
    (directory/(name+'.svg')).write_text(''.join(content))
    (directory/(name+'.json')).write_text(json.dumps(book.records,separators=(',',':')))


def body(d,folder):
    p=page()
    h,a=d['levels'],d['anchors']
    labels=[]
    def xys(x,z,side=False):
        return (ox+x*.849,876-.849*z)
    for i,ox in enumerate((330,785,1240)):
        side=i==1
        def pt(point,s=1):
            x,y,z=point
            return xys(y if side else s*x,z)
        labels.append(text(ox,143,('正面','左侧','背面')[i],22,PRINT,'middle',serif=True))
        for z in [h['crown'],h['chin'],h['clavicle'],h['waist'],h['hem'],a['knee'][2],0]:
            y=xys(0,z)[1]
            p.ink(0,0,[(ox-158,y),(ox+158,y)],GUIDE,1,(1,),dash=(3.,5.))
            if i==0:labels.append(text(ox-166,y+6,f'{z*.2:.1f}',15,NOTE,'end'))
        for name,mat in [('throat',UNDER),('jacket',CLOTH),('skirt','#e3e6ee')]:
            v=np.array(d[name])
            left,right=(v[:,2],v[:,3]) if side else (-v[:,1],v[:,1])
            fill(p,[xys(x,z) for x,z in zip(left,v[:,0])],[xys(x,z) for x,z in zip(right,v[:,0])],mat)
        c=(h['crown']+h['chin'])*.5
        orb=ellipse(*xys(1,c),57 if side else 52,.849*(h['crown']-c))
        p.fill(0,5,orb,UNDER)
        p.ink(0,6,orb,PEN,1.4,(1,))
        stroke(p,[xys(-50,h['eye']),xys(49,h['eye'])],TEAL,1.35,7)
        for s in ([1] if side else [-1,1]):
            for chain,w,tone in [(('shoulder','elbow','wrist','palm','fingertip'),[16,19,10,7,3],RED),
                                 (('hip','knee','ankle'),[30,17,12],TEAL)]:
                coords=np.array([pt(a[limb],s) for limb in chain])
                rr=np.column_stack([w,np.zeros(len(w))])
                fill(p,coords-rr,coords+rr,UNDER,1)
                p.ink(0,6,coords,tone,1.6,(1,))
                for x,y in coords[:3]:dot(p,x,y,4.35,tone)
            if side:
                stroke(p,[pt(a['toe']),pt(a['ankle']),pt(a['heel']),pt(a['toe'])],PEN,1.35)
            else:
                x,y=pt(a['ankle'],s)
                stroke(p,[(x-13,y-3),(x-19,871),(x,876),(x+19,871),(x+13,y-3)])
    save(folder,p,'standing',1,'身段与关节',labels,'同一站姿投影至三个方向。红色为上肢，绿色为下肢。头部保留定标椭圆，五官另画。')


def sleeves(d,folder):
    p=page()
    a,h=d['anchors'],d['levels']
    r=d['raglan']
    y=h['shoulder']
    def plane(x,z):
        return 464+3.88*x,577-3.88*(z-y)
    def arm(x,z):
        return 951+2.56*x,228-2.56*(z-y)
    labels=[text(464,162,'领口与肩头',22,PRINT,'middle',serif=True),
            text(1182,162,'袖山与袖口',22,PRINT,'middle',serif=True)]
    def eased(x):
        t=max(0,min(1,(x-r['across'][0])/np.ptp(r['across'])))
        return r['raise']*t*t*(3-2*t)
    for s in (-1,1):
        def q(x,z):
            return plane(s*x,z)
        edge=[(x,y+z) for x,z in [(16,51),(16,35),(18,26),(25,22),(43,14),(54,11),(64,4),(74,-10),(82,-28),(88,-50)]]
        before=[q(x,z) for x,z in edge]
        after=[q(x,z+eased(x)) for x,z in edge]
        stroke(p,before,GUIDE,1.2)
        stroke(p,after,PRINT,2.2)
        stroke(p,[q(x,y+z+eased(x)) for x,z in [(26,-10),(43,-15),(58,-21),(71,-32),(88,-49)]],TEAL)
        stroke(p,[q(0,h['clavicle']-7),q(14,h['clavicle']-1),q(27,h['clavicle']),q(53,y+7)],PEN)
        dot(p,*q(a['shoulder'][0],y),5)
    stroke(p,[plane(-62.5,y),plane(62.5,y)],RED,1.6)
    labels.append(text(464,611,f"肩轴间距  {d['widths']['shoulderAxis']*.2:.1f}",19,RED,'middle'))
    for key,z,offset in [('下巴',h['chin'],-3),('锁骨',h['clavicle'],5)]:
        x,t=plane(-24,z)
        p.ink(0,3,[(x-116,t),(x+103,t)],GUIDE,1.1,(1,),dash=(3.,4.))
        labels.append(text(x-126,t+offset+5,key,17,NOTE,'end'))
    def xy(key):
        x,_,z=a[key]
        return arm(x,z)
    rows=[(47,y+14,0),(61,y+10,13),(69,y-13,19),(75,y-41,20),
          (a['elbow'][0],a['elbow'][2],19),(94,484,20),(100,456,22),(102,449,19),(104,445,13),(104,431,12)]
    fill(p,[arm(x-w,z) for x,z,w in rows],[arm(x+w,z) for x,z,w in rows],CLOTH)
    for limb in ['shoulder','elbow','wrist']:
        x,t=xy(limb)
        labels.extend([line(x+10,t,1340,t,GUIDE,1.1,'4 5'),
                       text(1360,t+6,{'shoulder':'肩','elbow':'肘','wrist':'腕'}[limb]+f"   {a[limb][2]*.2:.1f}",18,RED)])
        dot(p,x,t)
    stroke(p,[xy(key) for key in ['shoulder','elbow','wrist']],RED)
    stroke(p,[arm(91,445),arm(117,445)],PEN,1.5)
    labels.extend([text(464,827,'下巴至锁骨  %.1f   ·   颈宽  %.1f'%((h['chin']-h['clavicle'])*.2,d['widths']['neck']*.2),19,TEAL,'middle')])
    save(folder,p,'raglan',2,'颈肩与插肩袖',labels,'灰线为原裁片。深线为新肩头，绿色为拼接线。袖口和腕心分开定位。')


def distal(d,folder):
    p=page()
    a=d['anchors']
    hand=hand_form.digit_plan()
    joints=np.concatenate([hand.joints,hand.thumb[None,:,:]],axis=0)
    # Solve relative finger stations in the palm plane, then mount the palm
    # to Qinghe's wrist. The longest fingertip, not the cuff, sets the scale.
    wrist=hand_form.WRIST[4]
    hand_span=a['wrist'][2]-a['fingertip'][2]
    scale=hand_span/(wrist[0]-joints[:,:,2].min())
    def handxy(row):
        return 384+(row[1]-wrist[2])*scale*9.35,224+(wrist[0]-row[2])*scale*9.35
    for i,j in enumerate(joints):
        line_pts=np.array([handxy(t) for t in j])
        base=np.array((384,224))
        stroke(p,[base,line_pts[0]],GUIDE,1.35)
        width=np.array([[31 if i==4 else 23,0],[24 if i==4 else 20,0],[19,0],[9,0]])
        fill(p,line_pts-width,line_pts+width,UNDER)
        stroke(p,line_pts,RED,1.5)
        for x,y in line_pts[:-1]:dot(p,x,y,4,RED)
    dot(p,384,224,5.5)
    length=a['heel'][1]-a['toe'][1]
    assert length==d['widths']['shoeLength']
    def foot(v,z):
        return 1370-v*length*4.48,750-z*4.48
    sole=[(0,12),(.04,3),(.22,0),(.48,3),(.74,0),(.92,1),(1,9)]
    toe=[(0,12),(.03,47),(.22,58),(.42,52),(.61,35),(.9,27),(1,9)]
    fill(p,[foot(*x) for x in sole],[foot(*x) for x in toe],CLOTH)
    for i,t in enumerate((float(foot_form.station(0)),(a['heel'][1]-a['ankle'][1])/length)):
        x,z=foot(t,11 if not i else a['ankle'][2])
        dot(p,x,z,6,TEAL)
        stroke(p,[(x,z-12),(x,z-103)],TEAL)
    labels=[text(390,162,'掌弓与指节',22,PRINT,'middle',serif=True),
            text(1085,162,'鞋楦与支点',22,PRINT,'middle',serif=True),
            text(1085,826,f'鞋底长度   {length*.2:.1f}',19,TEAL,'middle'),
            text(1085,311,'外踝与内踝分开取点',18,NOTE,'middle'),
            text(1085,348,'脚掌沿长轴定位，鞋底与地面相切',18,NOTE,'middle'),
            line(726,214,726,850),line(765,750,1420,750,PEN,1.3)]
    save(folder,p,'distal',3,'掌指与足部',labels,'指节借用 Atelier 的中性手势作结构参照。鞋楦按晴禾的跟趾间距定标，禁止将斜视长度代入骨长。')


def lay_out(plan,destination):
    d=plan['standing']
    assert d['unit']==plan['unit'] and d['key']==plan['key']
    assert d['levels']['shoulder']==d['anchors']['shoulder'][2]
    folder=destination/'paper'
    folder.mkdir(exist_ok=True)
    from cast import SERVICE
    if d['key'] in SERVICE or d['key'] in ('jiangxu','xiacheng','chenzhou','taotao'):
        from fit_chart import plate
        (folder/'standing.svg').write_text(plate(d))
        return
    body(d,folder)
    sleeves(d,folder)
    distal(d,folder)
