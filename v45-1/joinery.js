// Front endpoints are the joints. The second leg of a corner turns 90 degrees.
const Joinery=(()=>{
 const is=Kitchen.is;
 const free={type:'floor',target:null};
 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const rotate=a=>(a%360+360)%360;
 const same=(a,b)=>Math.abs(rotate(a-b+180)-180)<1e-6;
 const compatible=(a,b)=>is(a)&&is(b)&&a.z===b.z&&
   (a.family==='upperUnit')===(b.family==='upperUnit')&&
   Kitchen.body(a.family,a.params)===Kitchen.body(b.family,b.params);
 function ports(a){
   const {width:w,depth:d,right:r,arm}=a.params,point=Furniture.pose(a);
   const ends=[[-w/2,-d/2,0],[w/2,-d/2,0]];
   if(arm){
     ends[r?0:1][1]+=d-arm;
     ends[r?1:0]=[r?w/2-arm:arm-w/2,-d/2,r?-90:90];
   }
   return ends.map(([x,y,t])=>({p:point(x,y),angle:a.angle+t}));
 }
 function joint(a,b){
   if(!compatible(a,b))return -1;
   const ends=ports(b);
   return ports(a).findIndex(({p,angle},i)=>same(angle,ends[1-i].angle)&&dist(p,ends[1-i].p)<1e-5);
 }
 function align(a,b,i){
   const end=ports(a)[i];
   const out={...b,angle:rotate(b.angle+end.angle-ports(b)[1-i].angle)};
   const p=ports(out)[1-i].p;
   out.x+=end.p[0]-p[0];out.y+=end.p[1]-p[1];
   for(const axis of ['x','y'])if(Math.abs(out[axis]-Furniture.half(out[axis]))<1e-8)out[axis]=Furniture.half(out[axis]);
   return out;
 }
 function validate(list){
   const seen=new Set(),groups=new Set(),map=new Map(list.filter(is).map(a=>[a.id,a]));
   for(const a of map.values()){
     if(seen.has(a.id))continue;
     if(a.links.length&&(!a.group||groups.has(a.group)))throw Error('Grup bağlantısı geçersiz.');
     if(a.group)groups.add(a.group);
     const queue=[[a,null]];
     while(queue.length){
       const [x,parent]=queue.pop(),used=new Set();
       if(seen.has(x.id)||x.links.length>2||(!x.links.length&&x.group!==null))throw Error('Döngüsel veya eksik bağlantı.');
       seen.add(x.id);
       for(const id of x.links){
         const b=map.get(id),i=joint(x,b);
         if(i<0||!b.links.includes(x.id)||used.has(i)||b.group!==x.group)throw Error('Önce dolap bağlantısını ayırın.');
         used.add(i);if(id!==parent)queue.push([b,x.id]);
       }
     }
   }
 }
 function regroup(list){
   const seen=new Set(),claimed=new Set();
   for(const x of list.filter(is)){
     if(seen.has(x.id))continue;
     const group=x.links.length?(x.group&&!claimed.has(x.group)?x.group:crypto.randomUUID()):null,q=[x];
     if(group)claimed.add(group);
     while(q.length){
       const a=q.pop();if(seen.has(a.id))continue;
       a.group=group;seen.add(a.id);
       for(const id of a.links)q.push(list.find(i=>i.id===id));
     }
   }
 }
 function wall(sketch,i){return sketch.graph?.walls[i].id??'edge-'+i}
 function wallAt(a,s){
   const back=Furniture.pose(a)(0,a.params.depth/2);
   return s.poly.findIndex((p,i)=>{
     const f=wallFrame(s.poly,i),v=sub2(back,p);
     return same(a.angle,180+Math.atan2(f.u[1],f.u[0])*180/Math.PI)&&
       Math.abs(dotRoom(v,f.n))<1e-5&&dotRoom(v,f.u)>=0&&dotRoom(v,f.u)<=f.L;
   });
 }
 function attach(a,s){
   const i=wallAt(a,s);
   return {...a,anchor:i<0?{...free}:{type:'wall',target:wall(s,i)}};
 }
 function wallIssue(a,s){
   if(!is(a))return '';
   const i=wallAt(a,s);
   if(a.anchor.type==='wall'&&(i<0||a.anchor.target!==wall(s,i)))return 'Duvar bağlantısı değişti. Yeniden hizalayın.';
   if(a.family==='upperUnit'&&i<0)return 'Üst dolabı duvara hizalayın.';
   if(i>=0&&a.z+Kitchen.body(a.family,a.params)>(s.graph?.walls[i].height??s.dimensions[2]))return 'Duvar yüksekliği yetersiz.';
   return '';
 }
 function* candidates(a,s,list,initial){
   const options=[],near=(b,id=null)=>{
     const delta=Math.hypot(a.x-b.x,a.y-b.y);
     if(initial||delta<=14)options.push({item:attach(b,s),id,delta});
   };
   for(const b of list)if(b.id!==a.id&&compatible(a,b)&&(!a.group||a.group!==b.group)){
     for(const i of [1,0])near(align(b,a,i),b.id);
   }
   if(!initial)options.sort((a,b)=>a.delta-b.delta);
   yield* options;
   if(a.family==='island')return;
   for(let i=0;i<s.poly.length;i++){
     const f=wallFrame(s.poly,i),{width:w,depth:d,right:r,arm}=a.params;
     if(arm){
       const next=wallFrame(s.poly,(i+(r?-1:1)+s.poly.length)%s.poly.length);
       if(Math.abs(dotRoom(next.u,f.u))>1e-6)continue;
     }
     const angle=rotate(180+Math.atan2(f.u[1],f.u[0])*180/Math.PI);
     const offset=dotRoom(sub2([a.x,a.y],f.a),f.u);
     const start=arm?(r?w/2:f.L-w/2):initial?w/2:Math.max(w/2,Math.min(f.L-w/2,Furniture.half(offset)));
     for(let t=start;t<=f.L-w/2+1e-6;t+=Math.max(5,Math.ceil(f.L/100))){
       const [x,y]=f.at(t,d/2),delta=Math.hypot(a.x-x,a.y-y);
       if(initial||delta<=14)yield {item:attach({...a,x,y,angle},s),id:null,delta};
       if(arm||!initial)break;
     }
   }
 }
 function snap(a,s,list,initial=false){
   const layout=floorLayout(s,list);
   for(const opt of candidates(a,s,list,initial)){
     if(!wallIssue(opt.item,s)&&!layout.issue(opt.item))return opt;
   }
   return null;
 }
 function continuous(list,a){
   if(!a.group||!a.params.top)return;
   for(const b of list)if(b.group===a.group){
     if(!Object.hasOwn(b.params,'top'))throw Error('Bu bağlantıda tezgâh kullanılamaz.');
     // Each module owns a non-overlapping interval up to its front joint.
     b.params={...b.params,top:a.params.top,side:0,front:a.params.front,rear:0,extra:a.params.extra};
     if(b.family==='island')b.params.height=Kitchen.body(a.family,a.params)+a.params.top;
     b.materials={...b.materials,oak:a.materials.oak};
     Furniture.parts(b);
   }
 }
 function update(list,before,after,s,{unlink=false,join=null,group=false,unify=false}={}){
   const next=list.map(i=>is(i)?structuredClone(i):i);
   const find=id=>next.find(i=>i.id===id);
   const old=before&&find(before.id);
   const a=after&&structuredClone(after);
   if(a&&old&&old.anchor.type==='wall'&&a.params.depth!==old.params.depth&&a.x===old.x&&a.y===old.y){
     const [x,y]=Furniture.pose(old)(0,(old.params.depth-a.params.depth)/2);
     a.x=x;a.y=y;
   }
   if(old){
     if(unlink||!a){
       for(const id of old.links)find(id).links=find(id).links.filter(k=>k!==old.id);
       if(a){a.links=[];a.group=null}
     }else if(old.links.length){
       const moved=old.x!==a.x||old.y!==a.y||old.angle!==a.angle;
       if(moved&&!group)throw Error('Grup hareketini açın veya bağlantıyı ayırın.');
       const q=[[before,a]],seen=new Set([a.id]);
       while(q.length){
         const [from,to]=q.shift();
         for(const id of from.links){
           if(seen.has(id))continue;
           const child=list.find(i=>i.id===id),i=joint(from,child);
           if(i<0)throw Error('Bağlantıyı kontrol edin.');
           const b=attach(align(to,{...structuredClone(child),z:to.z},i),s);
           Object.assign(find(id),b);q.push([child,b]);seen.add(id);
         }
       }
     }
     next.splice(next.indexOf(old),1);
   }
   if(a){
     Furniture.parts(a);Object.assign(a,attach(a,s));
     if(join){
       const b=find(join);
       if(!b||a.group&&a.group===b.group)throw Error('Döngüsel bağlantı kurulamaz.');
       a.links.push(b.id);b.links.push(a.id);
     }
     next.push(a);
   }
   if(join||unlink||!a)regroup(next);
   if(unify){
     continuous(next,a);
   }
   validate(next);
   const layout=floorLayout(s,next);
   for(const b of next)if(is(b)&&(b.id===a?.id||a?.group&&a.group===b.group)){
     const reason=wallIssue(b,s)||layout.issue(b);
     if(reason)throw Error(reason+' Konumu veya ölçüyü değiştirin.');
   }
   return next;
 }
 return {validate,update,snap,attach,ports,joint,align,wallIssue};
})();
