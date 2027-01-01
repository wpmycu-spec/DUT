"""Orthographic underdrawing of campus staff patterns, before binding."""
from board import PEN,NOTE
from fit_chart import BASE


def construction(ticket,index,ox):
    side=index==1
    back=index==2
    sports=ticket['key']=='coach'
    coat,slacks=('#2c4051','#293748') if sports else ('#c7b4a0','#35354a')
    trim='#9bdddb' if sports else '#fff2dc'
    kitchen=ticket['key']=='chef'
    if kitchen:coat,slacks,trim='#fffcf3','#263447','#b9433b'
    coffee=ticket['key']=='barista'
    if coffee:coat,slacks,trim='#ffefd8','#50404b','#204d4e'
    baking=ticket['key']=='baker'
    if baking:coat,slacks,trim='#c4674a','#513932','#fff1cf'
    skin='#f3c39e' if sports else '#f3ceb8'
    guard=ticket['key'] in ('guard','guardF')
    if guard:
        coat,slacks,trim='#36496b','#242e43','#bfd1e3'
        skin='#f6cba9' if ticket['key']=='guard' else '#ffe7d6'
    shoe='#1d2439' if guard else '#edecec'
    marks=[]
    def path(points,fill='none',stroke=PEN,w=1.55):
        d='M'+' L'.join(f'{ox+x:.2f} {BASE-h:.2f}' for x,h in points)
        if fill!='none':d+=' Z'
        marks.append(f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-linejoin="round" stroke-width="{w}"/>')
    def shape(rows,color,s=0):
        if s:
            centres=[(y if side else x*s,d if side else w,h)for h,x,y,w,d in rows]
        else:
            centres=[((f+b)*.5,(b-f)*.5,h) if side else (0,w,h)for h,w,f,b in rows]
        path([(c-r,h)for c,r,h in centres]+[(c+r,h)for c,r,h in centres[::-1]],color)
    a=ticket['anchors']
    for s in ((1,)if side else(-1,1)):
        if side:
            path([(-31,52),(-49,32),(-82,24),(-91,16),(-87,5),(-58,0),(35,0),(43,6),(41,43)],shoe)
        else:
            path([(s*18,51),(s*14,12),(s*18,1),(s*68,1),(s*73,9),(s*61,40)],shoe)
        shape(ticket['trousers'],slacks,s)
        if sports:path([((y if side else s*(x+w-2)),h)for h,x,y,w,d in ticket['trousers']],'none',trim,3)
    shape(ticket['throat'],skin)
    shape(ticket['jacket'],coat)
    if guard and not side:
        path([(-82,634),(0,639),(82,634)],'none',trim,3)
        if not back:
            path([(-28,686),(0,653),(28,686),(17,659),(0,664),(-17,659)],slacks)
            path([(0,ticket['levels']['hem']),(0,653)],'none',slacks,4)
            for s in (-1,1):
                path([(s*20,592),(s*57,592),(s*57,556),(s*38,551),(s*20,556)],coat)
                path([(s*27,608),(s*52,608)],'none',trim,8)
    elif not side:
        path([(-85,622),(0,632),(85,622)],'none',trim,2)
        if not back:
            path([(0,429),(0,693)],'none',trim,2)
            if sports:
                path([(-28,689),(-24,621),(0,538),(24,621),(28,689)],'none',NOTE,2)
                path([(-3,538),(-3,522),(8,520),(11,525),(3,528),(3,538)],'#c0cbde',NOTE)
            elif kitchen:
                path([(-20,681),(0,648),(19,681),(0,658)],trim)
                for s in (-1,1):
                    for z in (623,592,561):
                        path([(s*23,z-3),(s*20,z),(s*23,z+3),(s*26,z)],slacks)
            else:
                path([(-39,678),(-18,637),(0,669),(23,640),(38,678)],trim)
    if coffee and not side:
        if back:
            for s in (-1,1):path([(s*33,665),(-s*16,521)],'none',trim,11.)
        else:
            for s in (-1,1):path([(s*33,665),(s*40,594)],'none',trim,11.)
            path([(-43,605),(43,605),(63,532),(-63,532)],trim)
    if baking:
        shape([[539,64,-49,49],[481,68,-51,51],[429,75,-55,58]],trim)
        if not side and not back:
            path([(-15,679),(31,616),(28,540)],'none',trim,3)
            path([(-48,503),(-10,505),(-14,452),(-46,450)],'#f0cd98')
            path([(-33,463),(-28,491)],'none',coat,4)
    if coffee:shape([[539,64,-49,49],[480,67,-50,51],[441,73,-54,54]],trim)
    if kitchen:shape([[536,79,-58,56],[511,81,-59,59],[435,86,-66,63]],slacks)
    for s in ((1,)if side else (-1,1)):
        p=[a[k]for k in ('wrist','palm','fingertip')]
        shape([[h,x,y,w,d]for (x,y,h),w,d in zip(p,[11,12,5],[12,18,7])],skin,s)
        shape(ticket['sleeve'],coat,s)
        if sports and side:path([(y,h)for h,x,y,w,d in ticket['sleeve']],'none',trim,5)
    shape(ticket['hair'],skin)
    shape(ticket['hair'][:4]+([[765,47,-29,52],[737,33,7,39]] if side else
          [[773 if not back else 727,45,-39,42]]),'#393744')
    if baking:
        if side:
            path([(38,741),(75,744),(99,719),(87,689),(50,688),(34,706)],'#602b28')
            path([(-41,801),(-25,817),(10,825),(48,814),(66,781),(63,710),(48,696)],'#e09169')
        else:
            if back:path([(-38,724),(5,742),(26,729),(30,696),(-16,683),(-36,701)],'#602b28')
            path([(-59,778),(-44,810),(0,825),(45,811),(63,780),
                  (35,722 if back else 795),(0,711 if back else 807),(-39,715 if back else 795)],'#e09169')
    if coffee:
        if not back:path([(-58,793),(0,813),(57,793)],'none',trim,12.)
    if kitchen:
        path([(-56,779),(-55,813),(-50,823),(45,825),(57,816),(56,779)],coat)
        path([(-55,788),(56,788)],'none',slacks,3.)
    if guard:
        if side and ticket['key']=='guardF':
            path([(31,759),(61,763),(81,757),(91,733),(82,718),(57,712),(42,733)],'#322836')
        path([(-55,792),(-65,834),(-30,844),(12,843),(58,836),(61,793)],coat)
        path([(-55,793),(58,793)],'none',slacks,9)
        if not back:
            path([(-80 if side else -52,785),(-51,791),(51,791)],'none',slacks,5)
            path([(-60 if side else -45,800),(36,800)],'none',trim,2.5)
        if not side and not back:
            path([(-10,825),(10,825),(7,813),(0,808),(-7,813)],trim)
    return ''.join(marks)
