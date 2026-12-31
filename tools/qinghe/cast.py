"""One set of physical measurements for the atelier, the exporter and the studio.
All measurements are in the 2 mm drawing grid, before the 9-unit neck lift.
"""
from dataclasses import dataclass


@dataclass(frozen=True)
class Student:
    name: str
    club: str
    height: int
    male: bool
    skin: str
    hair: str
    iris: str
    opening: float
    eye_width: float
    tilt: float
    smile: float
    skull: float
    width: float
    trousers: str
    sock: int = 0
    glasses: str = ''
    wrist: str = ''


CAST = {
    'qinghe': Student('晴禾', '网球社', 165, False, 'FFE8DC', '543135', 'A95D37', 16.6, 28.1, 2.5, .76, .915, .94, 'pleat', 130),
    'xiacheng': Student('夏橙', '羽毛球社', 160, False, 'FFE2CF', '60382C', 'BE7139', 17.9, 28.25, 1.7, .99, .925, .98, 'denim', 113, wrist='orange'),
    'linyue': Student('林越', '篮球社', 185, True, 'F7C49E', '322225', '86462B', 11.5, 25.8, 3.1, 1., .812, .934, 'basket', 122, wrist='digital'),
    'yuning': Student('予宁', '花艺社', 165, False, 'FFE9DE', '39262A', '693932', 14.5, 28.6, 2.6, .46, .9, .915, 'dress', wrist='pearl'),
    'chenzhou': Student('陈舟', '摄影社', 180, True, 'FFE3D0', '39262B', '774332', 11.7, 25.2, 1.75, .18, .812, .927, 'chino', glasses='thin', wrist='watch'),
    'zhixia': Student('知夏', '文学社', 165, False, 'FFE7DA', '784237', 'A86338', 16.4, 28.4, 1.9, .65, .91, .94, 'cream', glasses='gold'),
    'jiangxu': Student('江叙', '音乐社', 180, True, 'FFE4D5', '39303B', '653B37', 11.20, 25.8, 2.42, .58, .827, .91, 'jeans', wrist='leather'),
    'taotao': Student('桃桃', '街舞社', 165, False, 'FFD8C4', '4F292A', 'A4452A', 16.23, 28.4, 2.8, .91, .897, .925, 'track', 128),
    'wenyu': Student('文屿', '登山社', 180, True, 'F3BA92', '2E2225', '6A3523', 10.8, 25.8, 2.2, .89, .824, .948, 'cargo'),
}
# Event outfits have their own geometry, not extra user-selectable students.
STAFF = {'bride':'yuning', 'groom':'chenzhou', 'guard':'wenyu', 'guardF':'xiacheng', 'coach':'linyue',
         'graduate':'chenzhou','alumna':'qinghe', 'shirt':'jiangxu', 'chef':'linyue', 'barista':'xiacheng','baker':'taotao'}
SERVICE = {
    'guard': Student('程砚','校园护卫队',182,True,'F6CBA9','29252E','664132',10.38,25.63,2.73,.16,.822,.949,'guard'),
    'guardF': Student('苏岚','校园护卫队',172,False,'FFE7D6','3E2D36','683F42',14.93,27.9,2.95,.54,.889,.933,'guard'),
    'baker': Student('麦芮','烘焙师',165,False,'FFDFCA','733734','914727',16.02,28.05,1.26,.918,.919,.961,'black'),
    'barista': Student('秋苒','咖啡店员',168,False,'FFE3D0','532F2B','634635',14.6,27.2,2.93,.68,.904,.958,'black'),
    'chef': Student('何师傅','风味厨房',177,True,'EFB68F','302A32','704031',11.32,25.3,1.72,.95,.858,.982,'black'),
    'shirt': Student('顾然','书店店员',179,True,'F9D8BD','553537','69443A',11.6,25.3,1.2,.71,.843,.953,'black',glasses='tortoise'),
    'coach': Student('陆骁','田径教练',182,True,'E8AD87','282536','5A4134',10.6,24.7,2.55,.56,.825,.964,'guard'),
}
TAILS = {
    'qinghe': [(0,55,787),(7,111,695),(3,118,555),(17,114,446)],
    'yuning': [(0,53,714),(0,70,616),(0,96,525),(0,82,450)],
    'zhixia': [(0,45,660),(1,68,590),(-2,76,518),(0,68,448)]
}


def origin(key):
    return STAFF.get(key,key)


def headpoint(info,p):
    x,y,z=p
    # The length below the nape is retained so a plait still reaches the waist.
    fade=min(1.,max(0.,(z-488)/154))
    k=1+(info.skull-1)*fade
    return [x*(1+(info.skull*info.width-1)*fade),y*k,648+(z-648)*k+25.2*min(1.,max(0.,(z-390)/250))]


def facepoint(info,point):
    """One deformation field for the eye socket, iris, lid and adjacent cheek.

    Position the two canthi in model space. Keep the bridge, lips and side hair
    outside the falloff. A broader mandibular arc distinguishes the men's faces.
    """
    from ruler import rise
    x,y,z=point
    a=abs(x)
    k=rise(a,3.,13.)*rise(a,57.,47.)*rise(z,663.,676.)*rise(z,714.,696.)*rise(y,-12.,-27.)
    if k:
        w=info.eye_width/28.1
        h=info.opening/16.6
        x+=(1. if x>0 else -1.)*(a-29.)*(w-1.)*k
        z+=k*((z-686.4)*(h-1.)+(a-28.)*(info.tilt-2.5)*.071)
    if info.male:
        jaw=rise(z,639.,651.)*rise(z,686.,661.)
        x*=1.+.134*jaw
        y-=rise(z,651.,667.)*rise(z,688.,676.)*rise(y,-40.,-54.)*rise(a,9.,3.)*2.13
        z-=2.76*rise(z,673.,641.)
    return headpoint(info,(x,y,z))
