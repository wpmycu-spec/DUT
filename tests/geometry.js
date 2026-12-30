// Inserted only in tests/geometry.py's temporary development bundle.
(()=>{
  const modules=/*GEOMETRY_OFFSETS*/[];
  const trace=new WeakMap();
  function identify(){
    const lines=new Error().stack.split('\n');
    let src='',fn='',line=0;
    for(const raw of lines){
      const match=raw.match(/:(\d+):\d+\)?$/);
      if(!match)continue;
      const pos=Number(match[1]);
      let i=modules.length-1;
      while(i>0&&modules[i][0]>pos)i--;
      const [first,file]=modules[i];
      if(file==='core'||file==='inspect')continue;
      src=file;line=pos-first+1;
      fn=raw.match(/\bat\s+([^\s(]+)\s+\(/)?.[1]||'';
      break;
    }
    const all=lines.join(' ');
    return {src,line,fn,tree:all.includes('dropTree'),bench:all.includes('buildBench')};
  }
  for(const index of [solids,walkable,waters]){
    const add=index.add;
    index.add=function(item,...params){
      trace.set(item,identify());
      return add.call(this,item,...params);
    };
  }

  window.geometryAudit=function({radius,step,climb,ids,points,paths,paint}){
    const round=n=>Math.round(n*100)/100, at=(x,z)=>[round(x),round(z)];
    const footprint=(x,z)=>objects.at(x,z).find(b=>contains2(b,x,z,radius));
    const shelter=it=>trace.get(it)?.src==='cats'&&trace.get(it)?.fn==='shelter';
    const actor=it=>['life','cats','avatar','guards'].includes(trace.get(it)?.src)&&!shelter(it);
    const classify=(it,x,z,isWater=false)=>{
      const {src,line,fn,tree,bench}=trace.get(it)||{};
      const home=footprint(x,z);
      const small=Math.min(it.w,it.d),wide=Math.max(it.w,it.d);
      let kind='固定设施';
      if(isWater)kind='水面';
      else if(it.underpass)kind='天桥桥墩';
      else if(it.clearance)kind='天桥栏杆';
      else if(src==='west'&&fn==='island')kind='交通岛';
      else if(src==='shuyang'&&['fence','planter'].includes(fn))kind='中央隔离设施';
      else if(tree)kind='树干';
      else if(bench)kind='长椅';
      else if(src==='mobility'||fn==='parked')kind='停车或车棚';
      else if(shelter(it))kind='猫屋';
      else if(actor(it))kind='角色模块的固定障碍';
      else if((home&&small>2)||(small>6&&wide>12))kind='楼体';
      else if(/gate|entrance/i.test(fn))kind='门区设施';
      else if(/rail|wall|fence|guard/i.test(fn)||wide>5&&small<.7)kind='栏杆或挡墙';
      const where=(src||'?')+':'+line+(fn?' '+fn:'');
      const building=home?(home.n||home.id):'';
      return {kind,source:where,center:at(it.x,it.z),size:at(it.w,it.d),building};
    };
    // Apply the same two independent vertical filters as core.js, but do not
    // substitute this diagnostic for the game's authoritative passable() result.
    function details(x,z,fromY,probe=radius){
      const hits=[];
      for(const s of solids.at(x,z)){
        if(s.underpass&&fromY>=s.h||s.clearance&&s.h-fromY>2&&s.h-terrain(x,z)>2.5)continue;
        if(contains2(s,x,z,probe))hits.push(classify(s,x,z));
      }
      for(const s of waters.at(x,z))
        if(contains2(s,x,z,probe*.78)&&floorAt(x,z,fromY)<s.h+.015)hits.push(classify(s,x,z,true));
      return hits;
    }
    function segment(x,z,y,X,Z){
      const dx=X-x,dz=Z-z,n=Math.ceil(Math.hypot(dx,dz)/step);
      for(let i=1;i<=n;i++){
        const u=x+dx*i/n,v=z+dz*i/n;
        if(!passable(u,v,radius,y))return null;
        const h=floorAt(u,v,y);
        if(h-y>=climb)return null;
        y=h;
      }
      return y;
    }
    function inspectPoint(name,x,z,id='',extra={}){
      const y=floorAt(x,z),free=passable(x,z,radius,y);
      const [u,v]=findFree(x,z,Math.max(.36,radius));
      let exits=0;
      if(free)for(let i=0;i<12;i++){
        const ang=Math.PI*i/6;
        if(segment(x,z,y,x+Math.cos(ang)*.9,z+Math.sin(ang)*.9)!==null)exits++;
      }
      const hit=free?[]:details(x,z,y);
      return {name,id,p:at(x,z),y:round(y),free,exits,offset:round(Math.hypot(u-x,v-z)),hit,...extra};
    }

    const report={
      scene:{radius,step,climb,walkSearch:paths,paint,solids:solids.items.length,walkable:walkable.items.length,
        water:waters.items.length,trees:treeList.length,
        vehicles:B.traffic?.all.length||0,
        decks:walkable.items.filter(i=>i.clearance).length,
        supports:solids.items.filter(i=>i.underpass).length,
        catHouses:solids.items.filter(shelter).length,actorSolids:solids.items.filter(actor).length},
      destinations:STOPS.map(p=>inspectPoint(p.name,p.x,p.z,p.id)),
      portals:interacts.filter(p=>p.kind==='door').map(p=>inspectPoint(p.label,p.x,p.z,p.id,{r:p.r})),
      cats:catSpots.map(p=>inspectPoint(p.name,p.x,p.z+2.25,p.id)),
      spawns:Object.entries(rooms).map(([k,p])=>inspectPoint(roomNames[k]||k,p.x,p.z,k)),
      points:points.map(([x,z])=>inspectPoint('自选',x,z)),
      paths:[],roads:[],bridgeCrossings:[],traffic:[],missing:[],signIssues:[]
    };
    // Sample the bottom edge of each outdoor sign quad as placed by drawSigns.
    // Include inclined signs and long signs spanning several terrain triangles.
    const upright=signs.filter(s=>s.x<3800&&!s.floor);
    report.scene.outdoorSigns=upright.length;
    for(const s of upright){
      const c=Math.cos(s.a),sn=Math.sin(s.a),dz=-(s.slope||0)*s.h/2;
      const n=Math.max(2,Math.ceil(s.w/.5));
      let gap=Infinity;
      for(let i=0;i<=n;i++){
        const u=(i/n-.5)*s.w;
        gap=Math.min(gap,s.y-s.h/2-terrain(s.x+c*u+sn*dz,s.z-sn*u+c*dz));
      }
      if(!(gap>0))report.signIssues.push({text:s.text,p:at(s.x,s.z),clearance:round(gap)});
    }
    // Names over doors and on the upper storeys must stay on the intended
    // floor even when the building is still partly visible above the slope.
    for(const [text,count,low,high] of [['知 行 楼',1,3,4.5],['C05',2,17,19],['大学生超市',3,3,6]]){
      const heights=upright.filter(s=>s.text===text).map(s=>s.y-floorAt(s.x,s.z));
      if(heights.filter(h=>h>=low&&h<=high).length!==count)
        report.signIssues.push({text,heights:heights.map(round),count,low,high});
    }
    if(typeof arrivalFilm!=='undefined'&&arrivalFilm.landing){
      const p=arrivalFilm.landing;
      report.spawns.push(inspectPoint('下车交接',p.x,p.z,'arrival'));
    }

    const domain=(x,z)=>x>=-1238&&x<=740&&z>=-1168&&z<=612&&
      (inPoly(x,z,world.bound)||x>-147&&x<478&&z>-1116&&z< -770);
    const onFoot=rd=>['path','footway','steps','pedestrian','cycleway'].includes(rd.k);
    const category=rd=>rd.drawn?'paint':rd.id<0?(onFoot(rd)?'addedWalk':'addedStreet'):
      rd.k==='steps'?'steps':onFoot(rd)?'walk':
      ['secondary','secondary_link','tertiary'].includes(rd.k)?'perimeter':rd.n?'main':'street';
    const bridges=new Set([176050692,31305886,759760164]);
    function roadPoint(rd,x,z){
      // Use the upper surface on bridge ways, the lower one on roads underneath.
      const top=floorAt(x,z),base=terrain(x,z);
      const y=bridges.has(rd.id)?top:floorAt(x,z,rd.below?-Infinity:base);
      return {x,z,y,top,free:passable(x,z,radius,y)};
    }
    function scanRoad(rd){
      const group=category(rd);
      const r={id:rd.id,name:rd.n||rd.k,group,type:rd.k,width:rd.w,length:0,blocked:0,full:0,grade:0,
        runs:[],steep:[],jumps:[],above:0,below:0,points:0,maxStep:0,profile:[]};
      const half=Math.max(0,rd.w*.5-radius),nn=Math.ceil(half/.25);
      const offsets=Array.from({length:nn},(_,i)=>half*(i+1)/nn).flatMap(k=>[-k,k]);
      let runs=null,prev=null,slopes=null,travel=0;
      const window=[];
      function endRun(){
        if(!runs)return;
        const mid=runs.hits[Math.floor(runs.hits.length/2)];
        const why=details(mid.x,mid.z,mid.y);
        r.runs.push({len:round(runs.len),full:round(runs.full),p:at(mid.x,mid.z),y:round(mid.y),
          from:at(runs.hits[0].x,runs.hits[0].z),to:at(runs.hits.at(-1).x,runs.hits.at(-1).z),
          lanes:[runs.lanes.find(d=>d<0),runs.lanes.find(d=>d>0)].map(d=>d===undefined?null:round(d)),
          kind:why[0]?.kind||'边界',why});
        runs=null;
      }
      function endSlope(){
        if(!slopes)return;
        r.steep.push({p:slopes.p,max:round(slopes.max),len:round(slopes.len)});
        slopes=null;
      }
      function reset(){
        endRun();endSlope();prev=null;window.length=0;
      }
      for(let i=1;i<rd.p.length;i++){
        const [x0,z0]=rd.p[i-1],[x1,z1]=rd.p[i];
        const l=Math.hypot(x1-x0,z1-z0);
        if(!l)continue;
        const count=Math.ceil(l/step),ds=l/count,dx=(x1-x0)/l,dz=(z1-z0)/l;
        for(let j=0;j<count;j++){
          const x=x0+dx*ds*(j+.5),z=z0+dz*ds*(j+.5);
          travel+=ds;
          if(!domain(x,z)){reset();continue}
          r.length+=ds;r.points++;
          const pt=roadPoint(rd,x,z);
          if(r.length>=r.profile.length*25)r.profile.push([round(r.length),round(x),round(z),round(pt.y)]);
          r.end=pt;
          if(pt.top-pt.y>2)r.below+=ds;
          else if(pt.y-terrain(x,z)>2.5)r.above+=ds;
          if(!pt.free){
            r.blocked+=ds;window.length=0;prev=null;endSlope();
            if(!runs)runs={len:0,full:0,hits:[],lanes:offsets};
            runs.len+=ds;runs.hits.push(pt);
            const open=d=>{
              const u=x+dz*d,v=z-dx*d;
              return passable(u,v,radius,pt.y)&&Math.abs(floorAt(u,v,pt.y)-pt.y)<1.25;
            };
            runs.lanes=runs.lanes.filter(open);
            if(!runs.lanes.length&&!offsets.some(open)){runs.full+=ds;r.full+=ds}
            continue;
          }
          endRun();
          if(prev)r.maxStep=Math.max(r.maxStep,Math.abs(prev.y-pt.y));
          if(prev&&Math.abs(prev.y-pt.y)>=climb){
            const hi=Math.max(prev.y,pt.y);
            const t=walkable.at(x,z).concat(walkable.at(prev.x,prev.z)).find(it=>Math.abs(it.h-hi)<.01&&
              (contains2(it,x,z,.018)||contains2(it,prev.x,prev.z,.018)));
            const ref=t?trace.get(t):null;
            r.jumps.push({p:at(x,z),step:round(pt.y-prev.y),y:round(pt.y),
              source:ref?ref.src+':'+ref.line+' '+ref.fn:'DEM',
              deck:!!t?.clearance});
            window.length=0;endSlope();
          }
          prev=pt;
          window.push({s:travel,y:pt.y,x,z});
          while(window[1]&&travel-window[1].s>=5)window.shift();
          const a=window[0];
          if(travel-a.s>=5){
            const grade=100*Math.abs(pt.y-a.y)/(travel-a.s);
            const position=at((a.x+x)/2,(a.z+z)/2);
            if(grade>r.grade){r.grade=grade;r.maxAt=position}
            const threshold=(group==='main'||group==='perimeter')?14:onFoot(rd)?25:17;
            if(grade>threshold){
              if(!slopes)slopes={max:0,len:0};
              slopes.len+=ds;
              if(grade>slopes.max){slopes.max=grade;slopes.p=position}
            }else endSlope();
          }
        }
      }
      reset();
      for(const k of ['length','blocked','full','grade','above','below','maxStep'])r[k]=round(r[k]);
      if(r.points){
        if(r.length!==r.profile.at(-1)[0])r.profile.push([r.length,round(r.end.x),round(r.end.z),round(r.end.y)]);
        delete r.end;
        report.roads.push(r);
      }
    }
    for(const rd of world.roads)if(!ids.length||ids.includes(rd.id))scanRoad(rd);
    report.missing=ids.filter(id=>!report.roads.some(r=>r.id===id));
    if(paint){
      groundPaint.forEach(({p,type,w},id)=>{
        if(w>=1.5&&['path','paving','gravel'].includes(type))
          scanRoad({p,k:'path',n:type,w,id:'paint-'+id,drawn:true});
      });
    }
    // Moving vehicles are separate from the static collision index. Check the
    // modelled vehicle lanes against that static scene once, without a frame.
    if(!ids.length&&B.traffic)for(const [id,lane] of B.traffic.lanes.entries()){
      const fleet=B.traffic.all.filter(c=>c.id===id);
      const width=Math.max(...fleet.map(c=>c.width),1);
      const n=Math.ceil(lane.length/step),ds=lane.length/n;
      const info={id,vehicles:fleet.length,radius:round(width),length:0,runs:[]};
      let hit=null;
      for(let i=0;i<n;i++){
        const {x,z}=lane.at((i+.5)*ds);
        if(!domain(x,z)){hit=null;continue}
        info.length+=ds;
        const y=floorAt(x,z,terrain(x,z));
        if(passable(x,z,width,y)){hit=null;continue}
        if(!hit){
          hit={p:at(x,z),why:details(x,z,y,width),len:0,center:0};
          info.runs.push(hit);
        }
        hit.len+=ds;
        if(!passable(x,z,radius,y))hit.center+=ds;
      }
      for(const item of info.runs){item.len=round(item.len);item.center=round(item.center)}
      info.length=round(info.length);
      if(info.length)report.traffic.push(info);
    }
    // A* on a local lattice. Every edge is walked with the actual collision
    // and floor functions. Keep separate states for a bridge and the road below.
    function search(origin,target,grid,limit){
      const [x0,z0]=findFree(origin.x,origin.z,Math.max(.36,radius)),y0=floorAt(x0,z0);
      const distance=(x,z)=>Math.hypot(x-target.x,z-target.z);
      const cost=new Map(),heap=[],goal=target.r-.025;
      function push(q){
        let i=heap.length;heap.push(q);
        while(i>0){
          const j=(i-1)>>1;
          if(heap[j].priority<=q.priority)break;
          heap[i]=heap[j];i=j;
        }
        heap[i]=q;
      }
      function pop(){
        const result=heap[0],last=heap.pop();
        if(heap.length){
          let i=0;
          while(2*i+1<heap.length){
            let j=2*i+1;
            if(j+1<heap.length&&heap[j+1].priority<heap[j].priority)j++;
            if(heap[j].priority>=last.priority)break;
            heap[i]=heap[j];i=j;
          }
          heap[i]=last;
        }
        return result;
      }
      function put(x,z,y,u,v,len){
        const key=(u*65536+v)*2+(y-terrain(x,z)>2.5?1:0);
        if((cost.get(key)??Infinity)<=len+1e-6)return;
        cost.set(key,len);
        push({x,z,y,u,v,len,key,priority:len+distance(x,z)*1.12});
      }
      let count=0,close=distance(x0,z0);
      put(x0,z0,y0,0,0,0);
      while(heap.length&&count<limit){
        const cur=pop();
        if(cost.get(cur.key)<cur.len)continue;
        count++;
        const d=distance(cur.x,cur.z);
        close=Math.min(close,d);
        if(d<goal)return {ok:true,len:round(cur.len),at:at(cur.x,cur.z),count,grid};
        for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
          if(!dx&&!dz)continue;
          const u=cur.u+dx,v=cur.v+dz,x=x0+u*grid,z=z0+v*grid;
          const len=cur.len+(dx&&dz?Math.SQRT2:1)*grid;
          const near=floorAt(x,z,cur.y);
          const key=(u*65536+v)*2+(near-terrain(x,z)>2.5?1:0);
          if((cost.get(key)??Infinity)<=len+1e-6)continue;
          const y=segment(cur.x,cur.z,cur.y,x,z);
          if(y!==null)put(x,z,y,u,v,len);
        }
      }
      return {ok:false,count,best:round(close),grid};
    }
    function visit(origin,target){
      const a=search(origin,target,.6,20000);
      const result=a.ok?a:search(origin,target,.28,44000);
      report.paths.push({from:origin.id,start:at(origin.x,origin.z),to:target.id,
        label:target.label,p:at(target.x,target.z),...result});
    }
    const portals=interacts.filter(it=>it.kind==='door');
    const nearest=(list,target,limit)=>list.map(v=>[v,Math.hypot(v.x-target.x,v.z-target.z)])
      .filter(([,d])=>d<limit).sort((a,b)=>a[1]-b[1])[0]?.[0];
    if(paths){
      const used=new Set();
      for(const [id,dest] of Object.entries(doorDest)){
        const source=STOPS.find(p=>p.id===id);
        const door=source&&nearest(portals.filter(it=>it.id===dest),source,130);
        if(!source||!door||!rooms[dest]){
          report.paths.push({from:id,to:dest,ok:false,why:!source?'missing stop':!door?'no nearby matching portal':'missing interior'});
        }else{
          visit(source,door);used.add(door);
        }
      }
      for(const target of portals){
        if(used.has(target))continue;
        if(target.id==='exit'){
          const room=nearest(Object.entries(rooms).map(([id,p])=>({id,...p})),target,35);
          if(room)visit(room,target);
          else report.paths.push({from:'?',to:'exit',p:at(target.x,target.z),ok:false,why:'unmatched exit'});
          continue;
        }
        if(!rooms[target.id]){
          report.paths.push({from:'?',to:target.id,p:at(target.x,target.z),ok:false,why:'missing interior'});continue;
        }
        // A back entrance is approached from its local street. The map pin
        // tested above usually leaves a large building between it and this door.
        let source=null,best=Infinity;
        for(const road of world.roads)for(let j=1;j<road.p.length;j++){
          const [ax,az]=road.p[j-1],[bx,bz]=road.p[j];
          const dx=bx-ax,dz=bz-az,L=Math.hypot(dx,dz);
          if(!L)continue;
          for(let k=0;k<L;k+=4){
            const x=ax+k*dx/L,z=az+k*dz/L,d=Math.hypot(x-target.x,z-target.z);
            if(d>=10&&d<best&&d<=100&&domain(x,z)&&passable(x,z,Math.max(.36,radius))){
              source={x,z,id:'road '+road.id};best=d;
            }
          }
        }
        source??=nearest(STOPS,target,95);
        if(source)visit(source,target);
        else report.paths.push({from:'?',to:target.id,p:at(target.x,target.z),ok:false,why:'no free local approach'});
      }
      for(const [id,room] of Object.entries(rooms))
        if(!nearest(portals.filter(it=>it.id==='exit'),room,35))
          report.paths.push({from:id,to:'exit',ok:false,why:'missing exit'});
    }

    // Walk both directions from ground, retaining the previous elevation over
    // every deck slice. A teleport placed directly on top cannot prove access.
    function traverse(label,points){
      if(points.length<2){report.bridgeCrossings.push({name:label,ok:false,why:'missing path'});return}
      let [x,z]=points[0],y=floorAt(x,z),length=0,peak=0,high=0;
      for(let i=1;i<points.length;i++){
        const [X,Z]=points[i],l=Math.hypot(X-x,Z-z),n=Math.ceil(l/step);
        for(let k=1;k<=n;k++){
          const u=x+(X-x)*k/n,v=z+(Z-z)*k/n;
          const h=floorAt(u,v,y),dy=h-y;
          if(!passable(u,v,radius,y)||dy>=climb||dy< -1){
            report.bridgeCrossings.push({name:label,ok:false,p:at(u,v),y:round(y),step:round(dy),
              hit:details(u,v,y),travel:round(length)});return;
          }
          length+=l/n;peak=Math.max(peak,Math.abs(dy));high=Math.max(high,h-terrain(u,v));y=h;
        }
        x=X;z=Z;
      }
      report.bridgeCrossings.push({name:label,ok:true,length:round(length),maxStep:round(peak),above:round(high)});
    }
    for(const [src,name] of [['streets','大工桥'],['lake','彩虹桥']]){
      const rows=walkable.items.filter(it=>it.clearance&&trace.get(it)?.src===src&&
        it.p.some((a,i)=>{const b=it.p[(i+1)%it.p.length];return Math.hypot(a[0]-b[0],a[1]-b[1])>4.6}));
      const p=rows.map(it=>[it.x,it.z]);
      if(p.length>1){
        const extend=(a,b)=>a.map((q,i)=>q+(q-b[i])/Math.hypot(a[0]-b[0],a[1]-b[1]));
        p.unshift(extend(p[0],p[1]));p.push(extend(p.at(-1),p.at(-2)));
      }
      traverse(name+' · 去程',p);traverse(name+' · 返程',p.reverse());
    }

    return report;
  };
})();
