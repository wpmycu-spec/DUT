"""Xiyu's own landmark drawing, using the two Midolan Atelier utilities as tools."""
import json
import os
import sys
from math import sin, cos, radians, sqrt, pi
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(os.environ['ATELIER_HOME'])
sys.path.insert(0, str(ROOT/'anime-character-drawing'/'scripts'))
from anatomy import aperture
from ring import Band
from form import turn

# Drawing units are 2 mm, with +Y pointing towards the back.
SKULL = [
    (644.5, 2.5, -49.2, -45.7), (645.2, 9.2, -53.8, -38.5),
    (647.4, 16.1, -57.6, -27), (650, 22.7, -60.7, -17.6),
    (654, 30.7, -62.3, -5.0), (658, 37.1, -63.1, 7.5),
    (663, 43.6, -64.1, 23.8), (669, 49.65, -65.2, 37.4),
    (675, 54.7, -65.4, 48.6), (680, 57.97, -65.2, 54.2),
    (686, 60.65, -64.5, 59), (692, 62.54, -63.8, 63.9),
    (700, 63.98, -64.15, 68.7), (715, 65, -63.1, 72.5),
    (734, 64, -59, 72), (750, 59, -50, 67), (768, 47, -37, 55),
    (782, 29, -20, 37), (789, 12, -5, 22), (790, 2.2, 6, 11)]
FEATURES = [(644.5,0,8),(655,0,8),(658.25,.92,7),(659.4,.45,7.5),
            (661,1.05,6.9),(665,0,6),(667,.15,5.8),(669.4,2.55,4.9),
            (671.7,4.05,5.12),(673.5,4.76,4.96),(677,3.91,4.63),
            (683,2.0,4.1),(690,.72,5.1),(700,0,6)]
ANCHORS = dict(hips=[0,0,421.5], head=[0,0,669], tail=[52,42,758], waist=[0,0,483],
               shoulder=[77,0,624], elbow=[77,0,516], wrist=[77,0,387],
               thigh=[43.5,0,421.5], calf=[43.5,0,234.5], ankle=[43.5,0,45.5])

def drafting():
    # Independent eye meridians retain pupil clearance in true profile.
    band = Band(70.5, 22.5)
    eye_y = 688.8
    theta = radians(20)
    radius, iris = 24.9, 10.87
    chord = sqrt(radius*radius-iris*iris)
    centre = 24.4 - chord*sin(theta)
    lid, line = aperture(24.95,30.3,3.65,-1.65,8.47,17.15,27)
    def arc(points):
        # Reproject each meridian instead of widening the far eye for a view.
        x,y,z=band.project(points).T
        X=points[:,0]*.75+x*.25
        Z=eye_y-points[:,1]
        Y = -38.2-np.sqrt((radius+.22)**2-(X-centre)**2-(Z-eye_y)**2)
        return np.stack([X,Y,Z],axis=-1).round(6).tolist()
    return dict(unit=.002, skull=SKULL,features=FEATURES,anchors=ANCHORS,
                eyes=dict(centre=[centre,-38.2,eye_y],radius=radius,iris=iris,
                          chord=chord,cant=20,upper=arc(lid),lower=arc(line)))

def rgb(hexcode):
    return np.array(list(bytes.fromhex(hexcode)),dtype=float)
def clamp(v):
    return np.clip(v,0.,1.)
def ease(v):
    t=clamp(v)
    return t*t*(3-2*t)

def swatch(w,h,color):
    return np.broadcast_to(rgb(color),(h,w,3)).copy()
def tint(a,c,w):
    target=rgb(c) if isinstance(c,str) else c
    a+=(target-a)*clamp(w)[...,None]
def spot(x,y,a,b,sx,sy):
    return np.exp(-(((x-a)/sx)**2+((y-b)/sy)**2))
def disk(x,y,a,b,r,ratio=1.,s=.008):
    return 1-ease((np.hypot(x-a,(y-b)/ratio)-r+s)/(2*s))

def paint_face():
    z,x=np.mgrid[0:1024,0:512]
    x=abs((x+.5-256)/3.34)
    z=718-(z+.5-512)/5.4
    face=swatch(512,1024,'ffede7')
    tint(face,'ffd9d9',.28*ease((681-z)/38)+.12*ease((x-25)/33))
    tint(face,'e8a4b7',.48*ease((z-695)/29))
    tint(face,'ffb4b9',.45*spot(x,z,32,675,15,6.1))
    tint(face,'fc858f',.24*spot(x,z,33,676.2,10,3.2)+.27*spot(x,z,0,672,5.7,4))
    tint(face,'df8990',.27*spot(x,z,0,670,2.35,1.35))
    tint(face,'fffdf4',.92*spot(x,z,0,673.7,1.5,1.35))
    tint(face,'c97679',.45*spot(x,z,24,697,19,4)+.25*spot(x,z,25,685,16,5))
    tint(face,'ffadad',.26*spot(x,z,26,679,14,3))
    tint(face,'cd8485',.43*spot(x,z,1.7,671.2,.85,.43))
    tint(face,'dc8f92',.34*spot(x,z,0,657,4,.59))
    tint(face,'ee7d8c',.49*spot(x,z,0,659.9,7.35,1.52))
    tint(face,'fffafb',.85*spot(x,z,1.2,658.83,1.43,.28))
    for dx in np.arange(-3,4):
        u=x-33.-1.8*dx
        v=z-675.35-abs(dx)*.12
        tint(face,'e77585',.53*spot(u-v*.48,v,0,0,.14,1.44-abs(dx)*.11))
    return face

def paint_eye(plan,side):
    # Polar UV with generous resolution reserved for the forward cap.
    radius=plan['radius']
    y,x=np.mgrid[0:512,0:512]
    x,y=x-255.5,255.5-y
    dist=np.maximum(np.hypot(x,y),1.e-5)
    phi=np.where(dist<191,dist/191*1.03,1.03+(dist-191)/53*(pi-1.03))
    k=np.sin(phi)*radius/plan['iris']/dist
    x=x*k;y=y*k
    r=np.hypot(x,y)
    t=np.arctan2(y,x)
    sclera=swatch(512,512,'fff9f9')
    tint(sclera,'cc9fb8',.57*ease((y+.17)/.98)+.2*ease(r-1))
    iris=swatch(512,512,'232746')
    # Navy root, turquoise lower caustic and a warm fine ring.
    tint(iris,'195975',ease((.57-y)/1.24))
    tint(iris,'26bdc1',ease((.13-y)/.93))
    tint(iris,'bcffe4',.91*spot(x,y,.06,-.72,.69,.32))
    tint(iris,'506abb',.47*spot(x,y,-.73,-.05,.27,.63))
    rays=clamp(.4+.19*np.cos(t*35+r*4)+.18*np.cos(63*t-3.1*r)+.25*np.sin(19*t+r*4))
    tint(iris,'fdf9c3',.4*rays*ease((r-.42)/.23)*ease((.99-r)/.20)*ease((.45-y)/.97))
    tint(iris,'18314f',.76*ease((r-.71)/.23))
    tint(iris,'161d35',ease((r-.91)/.046))
    tint(iris,'78e4de',.83*spot(r,y,.82,-.55,.014,.39))
    tint(iris,'363350',.63*spot(x,y,0,.25,.59,.61))
    inner=np.hypot(x/.90,(y-.067)/1.18)
    tint(iris,'b0f9e3',.49*spot(inner,y,.475,-.42,.047,.37))
    tint(iris,'141c39',1-ease((inner-.398)/.072))
    tint(iris,'43598b',.75*spot(x,y,.01,-.347,.297,.17))
    tint(iris,'146581',.37*disk(x,y,.03,-.23,.28,.69))
    tint(iris,'fff1b3',.9*spot(x,y,.35,-.57,.12,.074))
    tint(iris,'a3f4f4',.88*disk(x,y,.55,-.45,.061))
    tint(iris,'fffce5',.92*disk(x,y,-.28,-.63,.041))
    tint(iris,'aaeee5',.9*disk(x,y,-.49,-.34,.065))
    tint(iris,'718ed5',.54*disk(x,y,.02,.40,.48,.61))
    # Same window illuminates both eyes, it is not mirrored with the socket.
    shine = -.395-side*.025
    tint(iris,'c4f6fb',.65*spot(x,y,shine,.34,.27,.29))
    tint(iris,'fffdfa',disk(x,y,shine,.34,.166,1.09))
    tint(iris,'fffffd',disk(x,y,shine+.25,.43,.061))
    tint(iris,'edffff',.95*disk(x,y,.64,.26,.081))
    star = (abs(x-.304)/.111)**.62+(abs(y+.55)/.148)**.62
    tint(iris,'fffcde',.98*(1-ease((star-.81)/.28)))
    tint(iris,'fffef8',.95*disk(x,y,-.558,.04,.029))
    tint(sclera,iris,(1-ease((r-.99)/.018))*(phi<1.35))
    return sclera

def guide(plan,out):
    data=['<svg xmlns="http://www.w3.org/2000/svg" width="1260" height="460" viewBox="0 0 1260 460">',
          '<rect width="1260" height="460" fill="#fffbf5"/>']
    eye=plan['eyes']
    for j,a in enumerate((0,38,90)):
        mat=turn(a)
        def pen(v,c,w):
            pts=mat@np.array([(p[0],712-p[2],-p[1]) for p in v]).T
            text=' '.join(f'{210+j*420+2.48*x:.2f},{213+2.48*y:.2f}' for x,y in pts[:2].T)
            data.append(f'<polyline fill="none" stroke="{c}" stroke-width="{w}" points="{text}"/>')
        for z,w,f,b in plan['skull']:
            pen([(w*sin(t), (f+b)/2-(b-f)/2*cos(t),z) for t in np.linspace(-pi,pi,68)],'#dccdcb',1)
        for ang in np.linspace(-pi/2,pi/2,11):
            pen([(w*sin(ang), (f+b)/2-(b-f)/2*cos(ang), z) for z,w,f,b in plan['skull']],'#aea3a8',1)
        for s in [1,-1]:
            for name in ['upper','lower']:
                pen([(s*x,y,z) for x,y,z in eye[name]],'#2a314e',3)
            cx,cy,cz=eye['centre'];D=eye['chord'];R=eye['iris'];A=radians(eye['cant'])
            pen([(s*(cx+D*sin(A)+R*cos(t)*cos(A)),cy-D*cos(A)+R*cos(t)*sin(A),cz+R*sin(t)) for t in np.linspace(-pi,pi,80)],'#169589',1.6)
        data.append(f'<text x="{210+j*420}" y="434" fill="#31516a" font-family="serif" font-size="22" text-anchor="middle">{plan.get("key","Xiyu").upper()}　/　{a}°</text>')
    (out/'shape.svg').write_text(''.join(data)+'</svg>')

if __name__=='__main__':
    dest=Path(sys.argv[1]);dest.mkdir(parents=True,exist_ok=True)
    plan=drafting()
    (dest/'plan.json').write_text(json.dumps(plan,indent=2))
    guide(plan,dest)
    atlas=swatch(1024,1024,'ffffff')
    atlas[:,:512]=paint_face()
    for i,s in enumerate([-1,1]):
        atlas[i*512:(i+1)*512,512:]=paint_eye(plan['eyes'],s)
    atlas[0:54,488:543]=255
    Image.fromarray(np.clip(np.round(atlas),0,255).astype('uint8')).save(dest/'Lagoon.png')
    print("Drawing baked", plan['eyes']['centre'])
