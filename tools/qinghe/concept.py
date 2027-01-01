"""Atelier drawing stage. Project each aperture onto its own cornea.
The three-view construction, colour map and Blender use the same eye centres.
"""
import json
import os
import sys
from math import radians, sin, sqrt
from pathlib import Path
import numpy as np
from PIL import Image

from cast import CAST, SERVICE, TAILS, headpoint
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'xiyu'))
from plan import (SKULL, FEATURES, ANCHORS, swatch, rgb, clamp, ease, spot, disk,
                  tint, aperture, Band, guide)


sys.path.insert(0,str(Path(os.environ['ATELIER_HOME'])/'anime-character-drawing/scripts/atelier'))
import master, ruler
from master import M


def sheet(info,key):
    # Use Atelier's sockets, profile and measured iris chord as a single unit.
    skull=[[M.sheet_eye_z-(y-M.eye_y)*M.k, w*M.k, M.sheet_origin_y-f*M.k,
            M.sheet_origin_y-b*M.k] for y,w,f,b in master.PROFILE[::-1]]
    upper,lower,_=master.eyes(M.band(),1,np.linspace(0,1,27))
    cx,cy,zeye=M.sheet(M.centre(1))
    iris=M.iris_radius*M.k
    radius=M.eye_radius*M.k
    chord=M.arm*M.k
    cant=np.degrees(M.rest_angle)
    anchors=dict(ANCHORS)
    anchors['tail']=headpoint(info,TAILS.get(key,TAILS['qinghe'])[0])
    anchors['head']=headpoint(info,[0,0,669])
    pattern=ruler.draft(info)
    anchors=ruler.Fit(pattern).anchors(anchors)
    return dict(key=key,unit=.002,skull=skull,features=FEATURES,anchors=anchors,cut=pattern,
        eyes=dict(centre=[cx,cy,zeye],radius=radius,iris=iris,chord=chord,cant=cant,
                  upper=M.sheet(upper).tolist(),lower=M.sheet(lower).tolist()))


def complexion(info):
    z,x=np.mgrid[0:1024,0:512]
    x=abs((x+.5-256)/3.34)
    z=718-(z+.5-512)/5.4
    a=swatch(512,1024,info.skin)
    warm='D28377' if info.male else 'FF929F'
    if not info.male:tint(a,'FFF5F3',.55)
    tint(a,'FFF9ED',.16*spot(x,z,0,680,42,54))
    tint(a,warm,.17*ease((z-694)/34)+.19*ease((662-z)/33)+.15*ease((x-36)/25))
    tint(a,'AB605E',.24*spot(x,z,25,698,19,4.7))
    tint(a,warm,(.162 if info.male else .295)*spot(x,z,31,676,14,5))
    tint(a,'F47C70',(.07 if info.male else .117)*spot(x,z,32,675,10,3))
    tint(a,warm,.18*spot(x,z,0,676,3.76,2.45))
    tint(a,'C57F72',.49*spot(x-.15*(z-675),z,.21,675,.43,1.09))
    tint(a,'FFFAEB',.76*spot(x,z,.45,676.6,1.26,.88))
    tint(a,'F9958B',.29*spot(x,z,23,681,13,2.7))
    tint(a,'D56A6B',.19*spot(x,z,0,659,6.2,1.08))
    tint(a,'C88D7E',.114*spot(x,z,1,655.8,4.92,.82))
    tint(a,'FFF9F5',.67*spot(x,z,1.4,658,1.43,.36))
    if not info.male:
        for i in range(-3,4):
            u=x-33.-1.45*i
            v=z-675.73-abs(i)*.21
            tint(a,'E97070',.29*spot(u-.45*v,v,0,0,.117,1.28-abs(i)*.1))
    return a


# Body colour, shadow under the lash, lower arc, side light, iris fibres,
# limbal ring and the soft reflection under the pupil. The iris keeps the
# same curvature as the drawing regardless of the wearer's lid aperture.
EYES={
    'alumna':  ('76506C','321E32','AC8CDC','F4B6AC','FCE4CB','4C3355','C885B2'),
    'yuning':  ('486C5C','1B262D','79C99F','F8DA92','FFF0AC','284440','71B798'),
    'linyue':  ('7F5437','241C24','D39A49','DEB878','F2DE93','4F352A','C37550'),
    'jiangxu': ('414473','201E36','779CEA','C6ABEE','D5EBFF','353651','A290CE'),
    'xiacheng':('B34922','341825','FFAD2F','FFC687','FFEE9E','5A2326','CA6351'),
    'zhixia':  ('9B3E34','371F2C','FF955C','FFA584','FFDBA1','592736','C96755'),
    'taotao':  ('952A48','301C30','FA7B81','FEB170','FFD89E','591F34','D45A69'),
    'chenzhou':('334F67','182030','83C2D7','CEDBEB','CBF8FF','273849','779CC3'),
    'wenyu':   ('873C23','2D1924','F49149','FFC398','FFDBA6','542620','A75945'),
    'barista': ('456352','222527','B6C664','EDD996','FBE9AC','323D34','B1A865'),
    'baker':   ('98442C','361B2E','EEA745','F7AE7B','FFEDB5','552B31','B6664B'),
    'bride':   ('804554','321E31','D38887','E3ACA2','FFD899','4B2841','C87788'),
    'shirt':   ('564034','211B2A','BD8644','E0A886','FFD9B7','39232B','C58969'),
    'chef':    ('66362C','261D28','D98545','DA9160','FFD395','472630','A76354'),
    'coach':   ('593C34','261F29','C08149','C99160','FADBAE','3B2A30','A46B58'),
}


def paint_iris(info,eye,side,key=None):
    y,x=np.mgrid[0:512,0:512]
    x,y=x-255.5,255.5-y
    d=np.maximum(np.hypot(x,y),.00001)
    phi=np.where(d<191,d/191*1.03,1.03+(d-191)/53*(np.pi-1.03))
    k=np.sin(phi)*eye['radius']/eye['iris']/d
    x,y=x*k,(y*k-.018)*.977
    x+=M.reflection*side*M.rest_ratio*(M.eye_radius*np.cos(phi)-M.arm)/M.iris_radius
    # Keep the pupil round when the orbit is made shallower or narrower.
    x*=info.eye_width/28.1/(.862 if info.male else 1.)
    y*=info.opening/16.6/(.862 if info.male else 1.)
    r=np.hypot(x,y)
    white=swatch(512,512,'FFFDFB')
    tint(white,'D5ACB9',.53*ease((y+.17)/.95)+.14*ease(r-1))
    base,shadow,arc,rim,fibres,edge,glow=EYES.get(key,
        (info.iris,'2B1925','F6AB50','F5C991','FFEDB5','502A31','9C6264'))
    iris=swatch(512,512,shadow)
    tint(iris,base,ease((.53-y)/1.17))
    tint(iris,arc,.63*spot(x,y,.08,-.69,.68,.31))
    tint(iris,rim,.49*spot(x,y,-.55,-.44,.34,.16))
    theta=np.arctan2(y,x)
    rays=.38+.22*np.cos(27*theta+3*r)+.18*np.sin(51*theta-4*r)+.23*np.cos(19*theta+2*r)
    tint(iris,fibres,.52*rays*ease((r-.38)/.28)*ease((.98-r)/.18)*ease((.41-y)/.83))
    tint(iris,edge,.75*ease((r-.74)/.2))
    tint(iris,'2E1B25',ease((r-.89)/.058))
    pupil=np.hypot(x/.87,(y-.055)/1.11)
    tint(iris,'2F151A',1-ease((pupil-.47)/.086))
    tint(iris,'160E17',1-ease((pupil-.375)/.1))
    tint(iris,glow,.61*spot(x,y,.06,-.34,.28,.166))
    tint(iris,'EBC9A2',.39*spot(pupil,y,.55,-.5,.043,.21))
    if key in EYES:
        # Pool reflected light on the lower meniscus. Leave the pupil centre
        # and the upper third in shade so the gaze reads even in a small card.
        tint(iris,arc,.48*spot(r,y,.715,-.644,.14,.26))
        tint(iris,fibres,.39*spot(r,y,.81,-.74,.043,.14))
        tint(iris,shadow,.33*ease((y-.04)/.52))
        if key in ('yuning','chenzhou','jiangxu','taotao'):
            tint(iris,fibres,.51*spot(pupil,y,.565,-.407,.042,.22))
            tint(iris,arc,.53*spot(x,y,.04,-.38,.232,.14))
    tint(iris,'7674A0',.29*disk(x,y,.06,.59,.58,.49,s=.04))
    shine=-.39-side*.038
    tint(iris,'FFD9BF',.73*spot(x,y,shine,.32,.24,.24))
    tint(iris,'FFFDF8',disk(x,y,shine,.32,.138,1.21))
    tint(iris,'FFFFFF',disk(x,y,shine+.22,.43,.052))
    # A skylight in two strokes, curved onto the cornea in the neutral chart.
    reflection=np.exp(-np.abs((x-shine)/.024)**1.63-np.abs((y-.32)/.32)**1.53)
    reflection+=np.exp(-np.abs((x-shine)/.35)**1.67-np.abs((y-.32)/.014)**1.4)
    tint(iris,'FFFDFA',.77*reflection)
    tint(iris,'FFF4DB',.72*disk(x,y,.57,-.56,.038))
    tint(iris,'FFEBE2',.58*disk(x,y,-.43,-.56,.045))
    tint(iris,'FFF2CA',.91*disk(x,y,.54,-.42,.072))
    tint(iris,'FFF6EB',.78*disk(x,y,.15,-.62,.038))
    tint(white,iris,(1-ease((r-.984)/.029))*(phi<1.35))
    return white


def draft(key,dest,*,formal=False):
    dest.mkdir(parents=True,exist_ok=True)
    if key=='alumna':
        from alumna_pattern import subject
        info=subject(CAST['qinghe'])
    else:
        info=SERVICE[key] if key in SERVICE else CAST[key]
    if key=='qinghe':
        draft('alumna',dest/'academic')
    if key=='yuning' and not formal:
        # The wedding gown was fitted to the original shoulder and eye chart.
        draft(key,dest/'formal',formal=True)
        from yuning_pattern import subject
        info=subject(info)
    if formal:
        from camellia_pattern import subject
        info=subject(info)
    if key=='zhixia':
        from zhixia_pattern import subject
        info=subject(info)
    data=sheet(info,key)
    tape=Path(__file__).with_name('measurements')/(key+'.json')
    if formal:
        from camellia_pattern import lay_out
        data['standing']=json.loads(tape.with_name('bride.json').read_text())
        lay_out(data,dest)
    elif tape.is_file():
        if key=='alumna':
            from alumna_pattern import lay_out
        elif key=='zhixia':
            from zhixia_pattern import lay_out
        elif key=='yuning':
            from yuning_pattern import lay_out
        elif key=='linyue':
            from linyue_sheet import lay_out
        elif key=='wenyu':
            from wenyu_sheet import lay_out
        else:
            from pattern import lay_out
        data['standing']=json.loads(tape.read_text())
        lay_out(data,dest)
    (dest/'plan.json').write_text(json.dumps(data,indent=1,allow_nan=False))
    guide(data,dest)
    tex=swatch(1024,1024,'FFFFFF')
    tex[:,:512]=complexion(info)
    for j,s in enumerate((-1,1)):
        tex[j*512:(j+1)*512,512:]=paint_iris(info,data['eyes'],s,'bride' if formal else key)
    if key=='alumna':
        from alumna_pattern import complexion_detail
        complexion_detail(tex)
    elif key=='zhixia':
        from zhixia_pattern import weave
        weave(tex)
    elif key=='linyue':
        from linyue_sheet import weave
        weave(tex)
    elif key=='wenyu':
        from wenyu_sheet import weave
        weave(tex)
    elif key=='jiangxu':
        import jiangxu_fabric
        jiangxu_fabric.weave(tex)
    elif key=='taotao':
        z,x=np.mgrid[:1024,:512]
        x=np.abs((x+.5-256.)/3.34)
        z=718.-(z+.5-512.)/5.4
        face=tex[:,:512]
        tint(face,'E9584F',.107*spot(x,z,33.,675.3,12.,6.2))
        tint(face,'C34433',.177*spot(x,z,0.,674.8,4.,3.85))
        tint(face,'903338',.193*spot(x,z,32.,697.8,14.,3.8))
        tint(face,'D6554F',.208*spot(x,z,1.,657.,9.,2.14))
    elif key=='xiacheng':
        import jiangxu_fabric
        jiangxu_fabric.swatch(tex)
        z,x=np.mgrid[:1024,:512]
        x=np.abs((x+.5-256.)/3.34)
        z=718.-(z+.5-512.)/5.4
        face=tex[:,:512]
        tint(face,'DB6145',.165*spot(x,z,33.,675.,12.,6.21))
        tint(face,'BE563F',.152*spot(x,z,0.,674.7,5.,4.23))
        tint(face,'995033',.137*spot(x,z,25.,697.,11.,3.))
        tint(face,'D25546',.172*spot(x,z,2.,657.,9.,2.26))
    if key in ('xiacheng','baker'):
        # Asymmetrical freckles across the cheeks. Coordinates are the
        # unfolded face UVs, deliberately clear of the neighbouring swatches.
        h,u=np.mgrid[:1024,:512]
        u=(u+.5-256.)/3.34
        h=718.-(h+.5-512.)/5.4
        places=((-37,676),(-33,674),(-30,676),(-26,675),(-20,676),(23,676),(30,675),(34,677),(39,675))
        for i,(x,z) in enumerate(places):
            r=.26+.18*(i%3==0)
            tint(tex[:,:512],'9A492C',(.52 if key=='baker' else .34)*spot(u,h,x,z,r,r*.88))
    tex[0:54,488:543]=255
    Image.fromarray(np.clip(np.round(tex),0,255).astype('uint8')).save(dest/'Lagoon.png')


if __name__=='__main__':
    for key in sys.argv[2:] or (*CAST,*SERVICE):
        draft(key,Path(sys.argv[1])/key)
        print('Atelier draft',key,flush=True)
