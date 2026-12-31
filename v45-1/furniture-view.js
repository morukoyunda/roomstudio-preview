// Shared low-poly surfaces for the catalogue, room and picking.
const FurnishView=((F)=>{
  const shapes=new WeakMap(),world=new Map();
  const rgb=hex=>hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255);
  function surfaces(item){
    const parts=F.parts(item);
    if(shapes.has(parts))return shapes.get(parts);
    const faces=[];
    for(const {x,y,z,w,d,h,r,material} of parts){
      const ring=(inset,height)=>{
        const a=x+inset,b=x+w-inset,c=y+inset,f=y+d-inset,t=Math.max(0,Math.min(r-inset*.5,(b-a)/2,(f-c)/2));
        const points=r?[[a+t,c],[b-t,c],[b,c+t],[b,f-t],[b-t,f],[a+t,f],[a,f-t],[a,c+t]]:[[a,c],[b,c],[b,f],[a,f]];
        return points.map(([u,v])=>[u,v,z+height]);
      };
      const bevel=Math.min(r*.48,h*.24),base=ring(0,0),rim=ring(0,h-bevel),top=ring(bevel,h);
      const face=(points,shade)=>faces.push({points,shade,material});
      face([...base].reverse(),.57);
      for(let i=0;i<base.length;i++){
        const j=(i+1)%base.length,dx=base[j][0]-base[i][0],dy=base[j][1]-base[i][1];
        const shade=.8+(.1*dx-.13*dy)/(Math.hypot(dx,dy)||1);
        face([base[i],base[j],rim[j],rim[i]],shade);
        if(bevel)face([rim[i],rim[j],top[j],top[i]],shade+.13);
      }
      face(top,1.05);
    }
    shapes.set(parts,faces);return faces;
  }
  function icon(item){
    const faces=surfaces(item).map(f=>({...f,depth:f.points.reduce((s,[x,y,z])=>s+x-y+z*.85,0)/f.points.length,
      pts:f.points.map(([x,y,z])=>[.78*x+.62*y,.36*x-.45*y-.82*z])})).sort((a,b)=>a.depth-b.depth);
    const all=faces.flatMap(f=>f.pts),xs=all.map(p=>p[0]),ys=all.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys);
    const paths=faces.map(f=>{
      const color='rgb('+rgb(item.materials[f.material]).map(v=>Math.min(255,Math.round(v*f.shade*255))).join(',')+')';
      return '<polygon fill="'+color+'" stroke="'+color+'" stroke-width=".45" points="'+f.pts.map(p=>p.map(v=>v.toFixed(2)).join(',')).join(' ')+'"/>';
    });
    return '<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="'+[x-6,y-6,Math.max(...xs)-x+12,Math.max(...ys)-y+12].join(' ')+'">'+paths.join('')+'</svg>';
  }
  function triangles(item){
    const key=JSON.stringify(item),last=world.get(item.id);
    if(last?.key===key)return last.mesh;
    const transform=F.pose(item),data=[];
    for(const face of surfaces(item)){
      const color=rgb(item.materials[face.material]).map(v=>v*face.shade);
      const pts=face.points.map(p=>transform(...p));
      for(let i=1;i<pts.length-1;i++)for(const p of [pts[0],pts[i],pts[i+1]])data.push(...p,...color);
    }
    const mesh=new Float32Array(data);
    world.set(item.id,{key,mesh});return mesh;
  }
  function release(items){
    const live=new Set(items.map(i=>i.id));
    for(const id of world.keys())if(!live.has(id))world.delete(id);
    F.release(items);
  }
  return {triangles,surfaces,release,icon,world};
})(typeof module==='undefined'?Furniture:require('./furniture.js'));
if(typeof module!=='undefined')module.exports=FurnishView;
