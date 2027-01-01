"""Standing measurements shared by the Atelier drawing and the campus bind.

The source patterns are vertical, unposed cut pieces. The shoulder-to-wrist
curve is *sampled from arm_plan*, never inferred from the cuff or a photo.
The game uses the resulting standing figure as its neutral skin.
"""

# Heights of the shoulder, elbow, wrist and palm on the flat sleeve pattern.
CUT = (624.,516.,387.,356.)
FIRST = 273


def rise(t,a,b):
    t=min(1.,max(0.,(t-a)/(b-a)))
    return t*t*(3.-2.*t)


def draft(info):
    import numpy as np
    import arm_plan
    import pattern15

    # Keep the Atelier elbow fillet, plus room for the tennis jacket or a
    # men's shirt. Set the relaxed palm in front of the side seam.
    rows=np.arange(FIRST-1,716,dtype=float)
    ref=arm_plan.JOINTS[:,2]
    heights=np.interp(rows,CUT[::-1],ref[::-1])
    heights+=np.minimum(rows-CUT[-1],0.)*.96+np.maximum(rows-CUT[0],0.)
    p,_=arm_plan.spine(np.maximum(heights,ref[-1]))
    p[:,0]+=25. if info.male else 11.
    p[:,1]+=np.interp(rows,CUT[::-1],[-14.,-14.,1.45,0.])
    p[:,2]=heights-16.5
    # Align radial cross-sections with the two true arm axes. Below the
    # palm the fingers have their own curvature, so the tangent relaxes.
    tangent=p[:-2]-p[2:]
    tangent/=np.linalg.norm(tangent,axis=1)[:,None]
    path=np.column_stack([p[1:-1],tangent])
    throat=pattern15.throat()
    neck=np.column_stack([throat[:,0,2]-16.5,throat[:,6,0],throat[:,0,1],throat[:,12,1]])
    return {'curve':path.round(6).tolist(),'neck':neck.round(6).tolist(),
            'male':info.male,'source':'arm_plan.spine + pattern15.throat / 15'}


class Fit:
    def __init__(self,pattern):
        self.path=pattern['curve']
        self.neck=pattern['neck']
        self.male=pattern['male']
        self.thigh=.961 if self.male else .845
        self.width=.959 if self.male else .801
        self.depth=.967 if self.male else .843

    def yoke(self,x,z):
        # A shallow collarbone arc leads into the round sleeve. The outer
        # third rises slightly with the seam, leaving the neck base broad.
        k=rise(z,569.,629.)*rise(z,691.,656.)
        return k*(4.2+5.4*rise(abs(x),29.,64.))

    def arm(self,p):
        x,y,z=p
        sign=1 if x>=0 else -1
        u=max(0.,min(len(self.path)-1.0001,z-FIRST))
        i=int(u)
        a,b=self.path[i:i+2]
        cx,cy,cz,dx,dy,dz=(v+(w-v)*(u-i) for v,w in zip(a,b))
        hand=rise(z,429.,381.)
        girth=(.945 if self.male else .824)+.052*hand
        x=(abs(x)-77.)*girth
        y*=girth
        # Parallel-transport the horizontal plane onto the local section.
        # Stable even for a perfectly vertical sleeve.
        dot=dx*x+dy*y
        ax=sign*(cx+x-dx*dot/(1.-dz))
        return (ax,cy+y-dy*dot/(1.-dz),cz+dot+self.yoke(ax,cz+dot)*rise(z,545.,618.))

    def body(self,part,p):
        x,y,z=p
        if part=='leg':
            shoe=rise(z,118.,56.)
            w=self.thigh+(.024 if self.male else .072)*shoe
            return (x*w+(self.thigh-w)*(43.5 if x>0 else -43.5), y*(self.depth+.037+.055*shoe), z*1.02966)
        lift=12.5+1.37*rise(z,477.,624.)
        if part=='skirt':
            return x*(self.thigh+.092*rise(z,473.,332.)), y*(self.depth+.08*rise(z,473.,332.)),z+lift
        waist=rise(z,510.,438.)
        u=self.width+(self.thigh-self.width)*waist
        x*=u
        y*=self.depth
        z+=lift
        z+=self.yoke(x,z)
        # Meet the lower jaw without widening the back of a turned collar.
        # The shoulder seam and shirt front keep a common depth field.
        if z>640. and abs(x)<28. and abs(y)<26.:
            k=rise(z,640.,658.)*rise(z,706.,682.)*rise(abs(x),28.,17.)*rise(abs(y),26.,15.)
            a,b=self.neck[0],self.neck[1]
            for c in self.neck[2:]:
                if z<=b[0]:break
                a,b=b,c
            t=min(1.,max(0.,(z-a[0])/(b[0]-a[0])))
            w=a[1]+(b[1]-a[1])*t
            target=(19.35 if self.male else 15.95)+.345*(w-9.13)
            x*=1.+k*(target/(self.width*16.95)-1.)
            y*=1.+.044*k
        return x,y,z

    def anchors(self,source):
        out={}
        for name,p in source.items():
            if name in ('shoulder','elbow','wrist'):
                out[name]=self.path[int(p[2])-FIRST][:3]
            elif name in ('tail','head'):
                out[name]=p
            else:
                out[name]=self.body('leg' if name in ('hips','thigh','calf','ankle') else 'trunk',p)
        return out
