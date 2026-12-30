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
  const obstacles=items.map(item=>({...Furniture.bounds(item),id:item.id}));
  for(const e of g?.elements||[])if(e.kind==='partition')
    obstacles.push({outline:featureZone(featureFrame(poly,g,e),e),bottom:0,top:e.height,partition:true});
  function fits(p){
    return insideRoom(...p,poly)||poly.some((a,i)=>{
      const {u,L}=wallFrame(poly,i),d=sub2(p,a);
      return Math.abs(cross2(d,u))<1e-7&&dotRoom(d,u)>=-1e-7&&dotRoom(d,u)<=L+1e-7;
    });
  }
  function issue(item){
    const {outline:q,bottom,top}=Furniture.bounds(item);
    if(bottom<0||top>sketch.dimensions[2])return 'Zemin veya tavan sınırı aşıldı.';
    if(!q.every(fits)||!fits([item.x,item.y])||poly.some((a,i)=>{
      const b=poly[(i+1)%poly.length];
      return q.some((p,j)=>{
        const r=q[(j+1)%q.length],u=sub2(b,a),v=sub2(r,p);
        return cross2(u,sub2(p,a))*cross2(u,sub2(r,a)) < -1e-7 &&
          cross2(v,sub2(a,p))*cross2(v,sub2(b,p)) < -1e-7;
      });
    }))return 'Dış duvar sınırı aşıldı.';
    for(const other of obstacles)if(other.id!==item.id&&other.bottom<top&&other.top>bottom&&footprintsOverlap(q,other.outline))
      return other.partition?'Bölme duvarıyla çakışıyor.':'Başka bir mobilyayla çakışıyor.';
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
