"""Fit the standing cut once, in the editable Blender scene.

The source ranges below are measurements of the neutral campus pattern, in
the 2 mm grid. The standing drawing, the rig and the archive share a single
destination tape. Use (left, up, forward) for the transport math and convert
to and from the Atelier (left, back, up) basis only at the boundaries.
"""
import numpy as np


def smooth(x,a,b):
    t=np.clip((x-a)/(b-a),0.,1.)
    return t*t*(3.-2.*t)


def mapping(ticket,origins):
    a=ticket['anchors']
    h=ticket['levels']
    dimensions=ticket['widths']
    # Local +X is the character's left. glTF +Z is forward.
    cut={name:front(p) for name,p in a.items()}
    start=np.stack([origins[x+'L'] for x in ['Upper','Lower','Hand']])
    goal=np.stack([cut[x] for x in ['shoulder','elbow','wrist']])
    ds=goal-start
    assert dimensions['shoulderAxis']==2*a['shoulder'][0]
    r=ticket['raglan']
    k=(h['crown']-h['chin'])/(820.5665-675.454)
    torso=[0.,46.84953,135.4,241.45527,365.1,434.00169,523.1,637.86842,650.48933,669.,706.88]
    levels=[0.,cut['ankle'][1],h['sock'],cut['knee'][1],h['hem'],h['hip'],h['waist'],
            h['shoulder'],h['clavicle'],h['neck'],h['chin']+29.]
    def body(v,part):
        x,y,z=v.T
        sign=np.sign(x)
        if part in ('head','tail','eye'):
            result=v*k
            result[:,1]=h['chin']+(y-675.454)*k
            if part=='tail':
                w=smooth(y,690.,481.)
                result[:,1]-=w*23.
            return result
        up=np.interp(y,torso,levels)
        if part=='leg':
            # Preserve left and right leg volume relative to their own axes.
            offset=np.interp(y,torso[:6],[cut['ankle'][0]-36.758]*2+
                             [-7.,cut['knee'][0]-36.758,-3.,cut['hip'][0]-36.758])
            x=x+sign*offset*smooth(abs(x),1.,22.)
            shoe=smooth(y,105.,55.)
            z=z-np.interp(y,torso[:6],[12,12,2,-6,0,2])
            z+=shoe*(z+12)*(dimensions['shoeLength']/104.7-1)
            return np.column_stack((x,up,z))
        ax=smooth(abs(x),21.,55.)
        lift=smooth(y,521.,641.)
        # Carry the extra breadth out of the collar in a flat clavicular
        # arc. Both lapels and the star stay on their original panels.
        moved=x+sign*ds[0,0]*ax*lift
        if part in ('arm','joint'):
            # Trace the curved sleeve, allowing for the panels sewn to its
            # inside. Corrections meet smoothly at the elbow and the wrist.
            loose=smooth(y,621.,544.)
            sleeve=1-(1-loose)*(1-smooth(abs(x),54.,79.))
            sleeve*=np.maximum(smooth(y,502.,567.),smooth(abs(x),67.,87.))
            low=smooth(y,start[1,1],start[2,1])
            high=smooth(y,start[0,1],start[1,1])
            def delta(axis):
                return ds[0,axis]+high*(ds[1,axis]-ds[0,axis])+low*(ds[2,axis]-ds[1,axis])
            moved+=sleeve*(x+sign*delta(0)-moved)
            up+=sleeve*(y+delta(1)+smooth(y,start[2,1],340.)*(cut['fingertip'][1]-340.1-ds[2,1])-up)
            z=z+delta(2)*sleeve
            if part=='arm':
                # Shape the visible crown of the windbreaker, fading to zero
                # at the collar, the inside gusset and the elbow. The centres
                # of rotation are set separately by the joint specification.
                side=abs(moved)
                gx,xx,gy,yy=r['gusset']
                outside=1-(1-smooth(side,gx,xx))*(1-smooth(up,gy,yy))
                up+=r['raise']*smooth(side,*r['across'])*smooth(up,*r['falloff'])*outside
        return np.column_stack((moved,up,z))
    return body,k


def front(points):
    return np.asarray(points,dtype=float)[...,[0,2,1]]*[1,1,-1]


def atelier(points):
    return np.asarray(points,dtype=float)[...,[0,2,1]]*[1,-1,1]


class Standing:
    """Prepare the skeleton before binding. Fit the rest vertices before export."""
    def __init__(self,tape,bones):
        self.tape=tape
        self.unit=tape['unit']
        origins={k:front(v[1]) for k,v in bones.items()}
        self.project,self.scale=mapping(tape,origins)
        self.bones=self._joints(bones)

    def _joints(self,bones):
        a=self.tape['anchors']
        joints={'Upper':'shoulder','Cap':'shoulder','Lower':'elbow','Hand':'wrist',
                'Thigh':'hip','Calf':'knee','Shoe':'ankle','Front':'hip','Back':'hip'}
        links={'Torso':'Skull','Tail':'Lengths','Lengths':'Tips','Upper':'Lower',
               'Lower':'Hand','Hand':'Knuckles','Knuckles':'Digits','Thigh':'Calf','Calf':'Shoe'}
        heads={}
        ends={}
        for name,(_,p,q) in bones.items():
            part=('head' if name in ('Skull','Tail') else 'tail' if name in ('Lengths','Tips') else
                  'trunk' if name=='Torso' else 'leg' if name[:-1] in ('Thigh','Calf','Shoe','Front','Back')
                  else 'joint')
            head,end=atelier(self.project(front([p,q]),part))
            if name[:-1] in joints:
                x,y,z=a[joints[name[:-1]]]
                head=np.array([x if name[-1]=='L' else -x,y,z])
            if name=='Torso':
                head=np.array([0,a['hip'][1],a['hip'][2]])
            if name=='Skull':
                head=np.array(a['head'])
            heads[name]=head
            ends[name]=end
        out={}
        for name,(parent,_,_) in bones.items():
            target=links.get(name)
            if name[:-1] in links:
                target=links[name[:-1]]+name[-1]
            end=heads[target] if target else ends[name]
            if name.startswith('Cap'):
                end=heads[name]+.095*(heads['Lower'+name[-1]]-heads[name])
            out[name]=(parent,tuple(heads[name]),tuple(end))
        return out

    def prepare_eyes(self,items,neck_lift):
        # Preserve the iris chord and the rigid local eye frame. The binding
        # code adds neck_lift at parenting time, so remove it here exactly once.
        for ob in items:
            if ob['part']!='eye':
                continue
            p=front(ob.location)/self.unit
            p[1]+=neck_lift
            centre=self.project(p[None,:],'head')[0]
            centre[1]-=neck_lift
            ob.location=atelier(centre)*self.unit
            for tag in ('eye_radius_m','iris_radius','iris_distance'):
                ob[tag]*=self.scale
            for v in ob.data.vertices:
                v.co*=self.scale
            ob.data.update()

    def finish(self,items):
        for ob in items:
            part=ob['part']
            if part=='eye':
                continue
            mesh=ob.data
            vertices=np.empty((len(mesh.vertices),3),'f')
            mesh.vertices.foreach_get('co',vertices.ravel())
            if part=='arm' and not mesh.attributes.get('Raglan'):
                part='joint'
            points=self.project(front(vertices)/self.unit,part)
            if part=='arm':
                self._crown(ob,points)
            vertices[:]=atelier(points)*self.unit
            mesh.vertices.foreach_set('co',vertices.ravel())
            mesh.update()

    def _crown(self,ob,pts):
        """Apply the painted sleeve grid to the two fitted armholes.

        Each entry holds the cap, upper arm and yoke shares. The chest
        receives the remainder. A zero triplet leaves the sleeve's ordinary
        arm/forearm blend untouched outside the sewing lines.
        """
        field=ob.data.attributes.get('Sleeve weights')
        if field is None:
            return
        groups=ob.vertex_groups
        for side in ('L','R'):
            for name in ('Cap','Upper','Yoke'):
                if groups.get(name+side) is None:
                    groups.new(name=name+side)
        for i,entry in enumerate(field.data):
            values=entry.vector
            if not any(values):
                continue
            side='L' if pts[i,0]>0 else 'R'
            names=('Cap'+side,'Upper'+side,'Yoke'+side,'Torso')
            for name,value in zip(names,(*values,max(0.,1.-sum(values)))):
                if value>1.e-6:
                    groups[name].add([i],value,'REPLACE')
                else:
                    groups[name].remove([i])
