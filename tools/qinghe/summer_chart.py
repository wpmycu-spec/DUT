"""Construct the summer cuts before binding. Coordinates are from a single tape."""
import numpy as np
from board import PEN, NOTE, spline
from fit_chart import BASE


def construction(t,index,ox):
    side,back=index==1,index==2
    paper=[]
    def path(points,fill=None,colour=PEN,width=1.3,round=True):
        coords=np.asarray([(ox+x,BASE-z) for x,z in points],float)
        if round and len(points)>2:coords=spline(coords,70)
        d='M'+' L'.join('%.2f %.2f'%tuple(p) for p in coords)+(' Z' if fill else '')
        paper.append(f'<path d="{d}" fill="{fill or "none"}" stroke="{colour}" stroke-width="{width}" stroke-linejoin="round"/>')
    def envelope(key,colour,s=0):
        rows=t[key]
        if s:
            span=[(b if side else x*s,f if side else w,z) for z,x,b,w,f in rows]
        else:
            span=[((b+f)*.5,(b-f)*.5,z) if side else (0,w,z) for z,w,f,b in rows]
        path([(x-r,z) for x,r,z in span]+[(x+r,z) for x,r,z in span[::-1]],colour,round=False)
    skin='#fbe8db'
    butter='#fff0bc'
    signs=(1,) if side else (-1,1)
    if t['key']=='taotao':
        return letterman(t,side,back,paper,signs,path,envelope,skin)
    for s in signs:
        envelope('legs',skin,s)
        if side:
            path([(-11,118),(27,118),(25,45),(-7,45)],'#fffefe',round=False)
            path([(-12,63),(-42,41),(-79,22),(-85,5),(-66,0),(34,0),(40,9),(34,55),(23,59),(-12,63)],'#fffdf3')
            path([(-84,15),(-65,10),(-15,10),(37,15)],None,'#d8a648',2)
        else:
            path([(s*13,118),(s*45,118),(s*42,46),(s*16,46)],'#fffefe',round=False)
            path([(s*11,55),(s*4,21),(s*6,1),(s*52,1),(s*55,15),(s*44,48),(s*38,54),(s*11,55)],'#fffae8')
            path([(s*5,11),(s*30,13),(s*54,11)],None,'#d8a648',2.3)
    envelope('shorts','#abc4e4')
    if side:path([(-50,414),(-25,415),(8,417),(43,420)])
    else:
        for s in signs:
            path([(s*2,417),(s*31,418),(s*77,423),(s*78,405),(s*3,399)],'#dbe6f3',round=False)
            if back:path([(s*16,488),(s*19,459),(s*39,445),(s*59,453),(s*58,482),(s*16,488)])
            else:path([(s*37,509),(s*49,480),(s*67,470)])
        path([(0,502),(0,401)])
    envelope('throat',skin)
    envelope('jacket',butter)
    if side or back:envelope('hood','#fbe1a1')
    if not side and not back:
        path([(-18,519),(-19,603),(-26,649),(0,645),(26,649),(19,603),(18,519)],'#fffefb')
        for s in signs:
            path([(s*22,608),(s*42,640),(s*58,647),(s*32,663)],butter)
            path([(s*31,623),(s*40,570)],None,NOTE,2.)
    for s in signs:
        envelope('arms',skin,s)
        envelope('sleeves',butter,s)
    if side:
        path([(-43,683),(-64,714),(-71,735),(-47,784),(26,781),(30,731),(-9,701),(-43,683)],skin)
        path([(-65,733),(-70,779),(-8,824),(48,802),(81,738),(69,695),(18,674),(-5,683),
              (-2,735),(-23,719),(-47,765),(-65,733)],'#92695b')
        path([(-60,747),(-49,746)])
    else:
        envelope('hair','#956e60')
        if not back:
            path([(0,685),(-46,709),(-52,742),(-28,766),(8,755),(31,786),(54,748),(42,702),(0,685)],skin)
            for s in signs:
                path([(s*9,736),(s*20,742),(s*34,736)],None,'#482b24',2.4)
                paper.append(f'<circle cx="{ox+s*23}" cy="{BASE-734}" r="5.5" fill="#9e542d"/>')
            path([(-9,709),(0,705),(9,709)],None,'#bf5241',1.8)
            for z in [761,772]:path([(-62,z),(-39,z-4)],None,'#ffd05a',5)
    return ''.join(paper)


def letterman(t,side,back,paper,signs,path,envelope,skin):
    red,ivory,hair='#b1344a','#fff2e1','#523238'
    for s in signs:
        envelope('legs',skin,s)
        if side:
            path([(-8,138),(30,138),(24,62),(-5,62)],'#fffefa',round=False)
            path([(-15,83),(-37,49),(-77,28),(-85,12),(-72,0),(36,0),(42,11),(35,77),(-15,83)],ivory)
            path([(-83,12),(-44,11),(23,10),(39,13)],None,red,4)
            path([(31,63),(-12,42),(-20,26)],None,red,8)
        else:
            path([(s*10,138),(s*46,138),(s*40,58),(s*16,58)],'#fffefa',round=False)
            path([(s*8,75),(s*2,23),(s*7,1),(s*51,1),(s*55,14),(s*47,68),(s*8,75)],ivory)
            path([(s*6,12),(s*28,15),(s*51,12)],None,red,5)
        for z in [121,128]:
            path([(-8 if side else s*11,z),(29 if side else s*46,z)],None,red,3)
    envelope('shorts','#474350')
    if side:path([(-48,404),(-17,411),(1,425),(13,410),(44,408)],None,ivory,4)
    else:
        for s in signs:
            path([(s*3,401),(s*39,399),(s*68,406),(s*74,428),(s*65,472)],None,ivory,4)
        path([(0,481),(0,405)])
    envelope('throat',skin)
    envelope('jacket',red)
    if not side:
        if not back:
            path([(-30,538),(-24,648),(-27,667),(0,652),(27,667),(24,648),(30,538)],'#fffefb')
            for s in signs:
                path([(s*50,552),(s*64,516)],None,ivory,6)
                path([(s*14,680),(s*33,670),(s*20,645)],None,ivory,3)
            for x,z in [(42,621),(55,616)]:
                path([(x,z+4),(49,636)],None,'#aec97b',2)
                path([(x-6,z),(x,z+6),(x+6,z),(x,z-6),(x-6,z)],'#ec4250',ivory)
        for s in signs:
            path([(s*42 if not back else 0,488),(s*70,489)],None,ivory,5)
    for s in signs:
        envelope('arms',skin,s)
        envelope('sleeves',ivory,s)
        path([(-19 if side else s*87,454),(17 if side else s*117,454),
              (15 if side else s*119,433),(-20 if side else s*89,433)],red,round=False)
        path([(-19 if side else s*88,443),(16 if side else s*118,443)],None,ivory,5)
    envelope('bun',hair)
    if side:
        path([(-45,698),(-57,718),(-65,731),(-60,745),(-46,793),(20,783),(29,739),(4,710),(-45,698)],skin)
        path([(-48,749),(-59,784),(-4,823),(52,810),(71,769),(45,711),(14,706),(-4,740),(-35,769),(-48,749)],hair)
        path([(-57,752),(-47,753)],None,'#482b24',2.5)
        path([(-39,773),(-18,746),(-11,715),(-21,696)],None,hair,3)
        path([(20,822),(53,795)],None,red,8)
    else:
        envelope('hair',hair)
        if not back:
            path([(0,698),(-40,719),(-48,749),(-23,765),(0,785),(24,766),(49,749),(42,720),(0,698)],skin)
            for s in signs:
                path([(s*12,751),(s*22,758),(s*38,754)],None,'#482b24',3.4)
                path([(s*24,751),(s*24,742)],None,'#874234',8.)
                path([(s*42,771),(s*55,740),(s*49,717),(s*42,695)],None,hair,3)
            path([(-10,721),(0,716),(10,721)],None,'#bf5241',2)
        path([(-30,815),(0,807 if back else 823),(30,815)],None,red,7)
    return ''.join(paper)
