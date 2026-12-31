// Convex separation for footprints, with open intervals so touching is allowed.
function footprintsOverlap(a,b){
  for(const poly of [a,b])for(let i=0;i<poly.length;i++){
    const u=sub2(poly[(i+1)%poly.length],poly[i]),n=norm2([-u[1],u[0]]);
    const x=a.map(p=>dotRoom(n,p)),y=b.map(p=>dotRoom(n,p));
    if(Math.max(...x)<=Math.min(...y)+1e-7||Math.max(...y)<=Math.min(...x)+1e-7)return false;
  }
  return true;
}
function floorLayout(sketch,items){
  const poly=sketch.poly,g=sketch.graph;
  const kitchen=a=>typeof Kitchen!=='undefined'&&Kitchen.is(a);
  const volumes=a=>kitchen(a)?Kitchen.volumes(a):[Furniture.bounds(a)];
  const obstacles=items.flatMap(item=>volumes(item).map(v=>({...v,id:item.id})));
  if(g)for(const e of g.elements)if(e.kind!=='partition'){
    const f=featureFrame(poly,g,e),depth=f.i<poly.length?.5:5;
    obstacles.push({opening:true,bottom:e.sill,top:e.sill+e.height,
      outline:[f.at(f.l,-depth),f.at(f.r,-depth),f.at(f.r,depth),f.at(f.l,depth)]});
  }
  for(const e of g?.elements||[])if(e.kind==='partition')
    obstacles.push({outline:featureZone(featureFrame(poly,g,e),e),bottom:0,top:e.height,partition:true});
  // Cheap world-axis rejection before oriented separating axes.
  function limits(outline){
    let left=Infinity,right=-Infinity,low=Infinity,high=-Infinity;
    for(const [x,y] of outline){
      left=Math.min(left,x);right=Math.max(right,x);low=Math.min(low,y);high=Math.max(high,y);
    }
    return {left,right,low,high};
  }
  for(const other of obstacles)Object.assign(other,limits(other.outline));
  function fits(p){
    return insideRoom(...p,poly)||poly.some((a,i)=>{
      const {u,L}=wallFrame(poly,i),d=sub2(p,a);
      return Math.abs(cross2(d,u))<1e-7&&dotRoom(d,u)>=-1e-7&&dotRoom(d,u)<=L+1e-7;
    });
  }
  function issue(item){
    for(const volume of volumes(item)){
      const error=volumeIssue(item,volume);
      if(error)return error;
    }
    return '';
  }
  function volumeIssue(item,{outline:q,bottom,top}){
    if(bottom<0||top>sketch.dimensions[2])return 'Zemin veya tavan sınırı aşıldı.';
    if(!q.every(fits)||!fits(q.reduce((s,p)=>add2(s,scale2(p,.25)),[0,0]))||poly.some((a,i)=>{
      const b=poly[(i+1)%poly.length];
      return q.some((p,j)=>{
        const r=q[(j+1)%q.length],u=sub2(b,a),v=sub2(r,p);
        return cross2(u,sub2(p,a))*cross2(u,sub2(r,a)) < -1e-7 &&
          cross2(v,sub2(a,p))*cross2(v,sub2(b,p)) < -1e-7;
      });
    }))return 'Dış duvar sınırı aşıldı.';
    const box=limits(q);
    for(const other of obstacles)if((!other.opening||kitchen(item))&&other.id!==item.id&&other.bottom<top&&other.top>bottom&&
      box.left<other.right&&box.right>other.left&&box.low<other.high&&box.high>other.low&&
      footprintsOverlap(q,other.outline))
      return other.opening?'Kapı veya pencereyi kapatıyor.':other.partition?'Bölme duvarıyla çakışıyor.':'Başka bir mobilyayla çakışıyor.';
    return '';
  }
  function locate(item){
    const xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]);
    const x0=Math.min(...xs),y0=Math.min(...ys),x1=Math.max(...xs),y1=Math.max(...ys);
    const step=Math.max(10,Math.ceil((x1-x0+y1-y0)/150));
    for(const angle of [item.angle,(item.angle+90)%360]){
      const test={...item,angle,x:0,y:0},box=Furniture.bounds(test).outline;
      const dx=Math.max(...box.map(p=>p[0])),dy=Math.max(...box.map(p=>p[1]));
      const rear=item.params.height>150;
      for(let y=rear?Math.floor((y1-dy)*2)/2:Math.ceil((y0+dy)*2)/2;rear?y>=y0+dy-1e-7:y<=y1-dy+1e-7;y+=rear?-step:step)
        for(let x=Math.ceil((x0+dx)*2)/2;x<=x1-dx+1e-7;x+=step){
          test.x=x;test.y=y;
          if(!issue(test))return test;
        }
    }
    return null;
  }
  return {issue,locate};
}
