// Inner-face measurements. No rounding before presentation.
function roomMetrics(sketch,count=0){
  if(!sketch)return null;
  const {poly,graph:g,dimensions:[,,H,T]}=sketch;
  const spec={H,T},gross=polyArea(poly),elements=g?.elements||[];
  let floor=gross,ceiling=gross,volume=gross*H,perimeter=0,walls=0;
  const heights=[];
  poly.forEach((_,i)=>{
    const {L}=wallFrame(poly,i),h=wallSizes(spec,g?.walls[i]||{}).H;
    perimeter+=L;walls+=L*h;heights.push(h);
  });
  // Validated partitions have disjoint footprints and one flush end.
  for(const p of elements.filter(e=>e.kind==='partition')){
    const footprint=p.length*p.thickness;
    floor-=footprint;volume-=footprint*p.height;
    if(p.height===H)ceiling-=footprint;
    const parent=wallSizes(spec,g.walls.find(w=>w.id===p.wall));
    walls+=(2*p.length+p.thickness)*p.height-p.thickness*Math.min(parent.H,p.height);
  }
  for(const e of elements.filter(e=>e.kind!=='partition')){
    const part=elements.find(p=>p.id===e.wall&&p.kind==='partition');
    const opening=e.width*e.height;
    walls-=opening*(part?2:1);
    if(part){
      volume+=opening*part.thickness;
      if(e.sill===0)floor+=e.width*part.thickness;
      if(e.sill+e.height===H)ceiling+=e.width*part.thickness;
    }
  }
  const number=kind=>elements.filter(e=>e.kind===kind).length;
  return {gross:gross/1e4,floor:floor/1e4,height:H,perimeter:perimeter/100,volume:volume/1e6,
    walls:walls/1e4,ceiling:ceiling/1e4,doors:number('door'),windows:number('window'),
    partitions:number('partition'),furniture:count,minH:Math.min(...heights),maxH:Math.max(...heights)};
}
const decimal=new Intl.NumberFormat('tr-TR',{maximumFractionDigits:2});
const fmtMeasure=x=>decimal.format(x);
let lastInfo='',planReport=null;
function renderInfo(sketch,m){
  const key=JSON.stringify([sketch.poly,sketch.graph,sketch.dimensions,m.furniture,presentation.dimensions]);
  $('roomInfo').hidden=false;
  if(key===lastInfo)return;
  lastInfo=key;
  const fmt=fmtMeasure;
  $('infoToggle').innerHTML='<strong>Oda Bilgileri</strong><span>Net '+fmt(m.floor)+' m² · '+fmt(m.height)+' cm</span>';
  const rows=[['Brüt iç sınır',fmt(m.gross)+' m²'],['İç çevre',fmt(m.perimeter)+' m'],
    ['İç hacim',fmt(m.volume)+' m³'],['Net iç duvar',fmt(m.walls)+' m²'],
    ['Tavan',fmt(m.ceiling)+' m²'],['Dış duvar yüksekliği',fmt(m.minH)+(m.minH===m.maxH?'':'–'+fmt(m.maxH))+' cm'],
    ['Kapı',m.doors],['Pencere',m.windows],['Bölme duvarı',m.partitions],['Mobilya',m.furniture]];
  const g=sketch.graph;
  if(presentation.dimensions==='detail'){
    sketch.poly.forEach((_,i)=>{
      const w=g?.walls[i];
      rows.push(['D'+(i+1)+' · boy × kalınlık',fmt(wallFrame(sketch.poly,i).L)+' × '+fmt(w?.thickness??sketch.dimensions[3])+' cm']);
    });
    for(const e of g?.elements||[]){
      const f=featureFrame(sketch.poly,g,e);
      const host=f.i<sketch.poly.length?'D'+(f.i+1):'B'+(f.i-sketch.poly.length+1);
      rows.push([host+' · '+featureNames[e.kind],fmt(e.width??e.length)+' cm · merkez '+fmt(e.offset)+' cm']);
    }
  }
  $('infoRows').innerHTML=rows.map(([name,value])=>'<div><span>'+name+'</span><b>'+value+'</b></div>').join('')+
    '<small>İç yüzlerden hesaplanır. Bölme ayak izi net alandan düşülür. Ölçüler cm, merkezler duvar başlangıcına göredir.</small>';
}
function bindPresentation(){
  $('wallMode').onchange=e=>{presentation.walls=e.target.value;redraw()};
  $('dimensionMode').onchange=e=>{presentation.dimensions=e.target.value;drawTopPlan(boxes())};
  $('infoToggle').onclick=()=>{
    const el=$('infoRows');el.hidden=!el.hidden;
    $('infoToggle').setAttribute('aria-expanded',String(!el.hidden));
    if(!el.hidden)el.scrollTop=0;
  };
  $('planZoom').onclick=()=>setPlanZoom(presentation.zoom===1?1.5:presentation.zoom===1.5?2:1);
  let scroll;
  const img=$('planImage'),plan=$('plan');
  img.addEventListener('pointerdown',e=>{
    if(presentation.zoom===1||activeMove||e.defaultPrevented)return;
    img.setPointerCapture(e.pointerId);
    scroll={id:e.pointerId,x:e.clientX+plan.scrollLeft,y:e.clientY+plan.scrollTop};
  });
  img.addEventListener('pointermove',e=>{
    if(e.pointerId===scroll?.id)plan.scrollTo(scroll.x-e.clientX,scroll.y-e.clientY);
  });
  img.addEventListener('lostpointercapture',()=>scroll=null);
  new ResizeObserver(()=>{
    if(currentView==='plan'&&!$('appWorkspace').hidden&&plan.clientWidth)drawTopPlan(boxes());
  }).observe(plan);
}
function setPlanZoom(z){
  presentation.zoom=z;$('planZoom').textContent=fmtMeasure(z)+'×';
  drawTopPlan(boxes());
  const el=$('plan');
  el.scrollTo((el.scrollWidth-el.clientWidth)/2,(el.scrollHeight-el.clientHeight)/2);
}
function technicalPlan(shell,sketch){
  const {poly,graph:g,dimensions:[,,H,T]}=sketch;
  const m=roomMetrics(sketch,pieces().length);
  renderInfo(sketch,m);
  const mode=presentation.dimensions,zoom=presentation.zoom,show=mode!=='none',detail=mode==='detail';
  const plan=$('plan'),img=$('planImage');
  const W=Math.max(220,plan.clientWidth)*zoom,h=Math.max(140,plan.clientHeight)*zoom;
  const compact=h<300,fs=compact?10:12,fmt=fmtMeasure;
  const field=shell.flatMap(o=>o.v.slice(0,4));
  for(const e of g?.elements||[])if(e.kind==='door')field.push(...featureZone(featureFrame(poly,g,e),e,T));
  function range(q,i){const values=q.map(p=>p[i]);return [Math.min(...values),Math.max(...values)]}
  const [xl,xr]=range(field,0),[yb,yt]=range(field,1);
  const [left,right]=range(poly,0),[bottom,top]=range(poly,1);
  const topSpace=compact&&W>475?22:54,footSpace=compact&&W>670?26:58;
  const mx=show?(compact?39:55):12,my=show?(compact?29:54):10;
  const k=Math.min((W-2*mx)/(xr-xl),Math.max(40,h-topSpace-footSpace-2*my)/(yt-yb));
  const X=x=>W/2+(x-(xl+xr)/2)*k,Y=y=>(h+topSpace-footSpace)/2-(y-(yt+yb)/2)*k;
  planMap={x:X(0),y:Y(0),w:W,h,k};
  const pt=([x,y])=>[X(x),Y(y)];
  const coords=q=>q.map(p=>pt(p).join(',')).join(' ');
  const ink='#294843',dim='#416f68';
  const path=(d,c=dim,width=1)=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+width+'"/>';
  let drawing='<rect width="100%" height="100%" fill="white"/>';
  drawing+='<polygon fill="#f4f7f1" points="'+coords(poly)+'"/>';
  for(const o of shell)if(o.p!=='XY')drawing+='<polygon fill="'+ink+'" stroke="'+ink+'" stroke-width=".5" points="'+coords(o.v.slice(0,4))+'"/>';
  if(g)drawing+=featureSymbols(poly,g,{T,H},X,Y,k,null,true);
  drawing+=planPieces(X,Y,k);
  const labels=[],used=new Set(),blocked=[];
  let text='',lines='';
  const overlap=(a,b)=>a.x<b.x+b.w+2&&b.x<a.x+a.w+2&&a.y<b.y+b.h+2&&b.y<a.y+a.h+2;
  function block(q){
    const pts=q.map(pt),[x,x1]=range(pts,0),[y,y1]=range(pts,1);
    blocked.push({x,y,w:x1-x,h:y1-y});
  }
  for(const p of pieces())block(Furniture.bounds(p).outline);
  for(const e of g?.elements||[]){
    const f=featureFrame(poly,g,e),zone=featureZone(f,e,T);
    if(zone.length)block(zone);
    else block([f.at(f.l,-T),f.at(f.r,T)]);
  }
  function label(id,value,x,y,{rotate=false,main=false,inside=false}={}){
    if(used.has(id))return false;
    const size=fs+(main?1:0),w=value.length*size*.62+8,bh=size+6;
    const rect={x:x-(rotate?bh:w)/2,y:y-(rotate?w:bh)/2,w:rotate?bh:w,h:rotate?w:bh};
    if(rect.x<2||rect.y<topSpace-3||rect.x+rect.w>W-2||rect.y+rect.h>h-footSpace+2||
       labels.some(b=>overlap(rect,b))||blocked.some(b=>overlap(rect,b)))return false;
    if(inside){
      const pts=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[(x+u*(w/2+5)-X(0))/k,(Y(0)-y-v*(bh/2+5))/k]);
      if(!pts.every(p=>insideRoom(...p,poly))||touchesBoundary(pts))return false;
    }
    labels.push({...rect,id,value});used.add(id);
    text+='<g data-measure="'+id+'" transform="translate('+x+' '+y+') rotate('+(rotate?-90:0)+')"><rect x="'+(-w/2)+'" y="'+(-bh/2)+'" width="'+w+'" height="'+bh+'" rx="4" fill="'+(inside?'#e0ebdf':'white')+'"/><text y="'+size*.34+'" font-size="'+size+'" font-family="Arial,sans-serif" font-weight="'+(main?700:500)+'" fill="'+ink+'" text-anchor="middle">'+value+'</text></g>';
    return true;
  }
  function touchesBoundary(q){
    return poly.some((p,i)=>q.some((a,j)=>segmentsMeet(p,poly[(i+1)%poly.length],a,q[(j+1)%4])));
  }
  function dimension(axis,a,b,baseline,offset,main=false){
    if(Math.abs(a-b)<1e-8)return;
    const id=axis+'-'+Math.min(a,b)+'-'+Math.max(a,b);
    const v=axis?Y:X,p=v(a),q=v(b),x=(p+q)/2,y=baseline+offset;
    const val=fmt(Math.abs(a-b));
    if(!main&&Math.abs(q-p)<val.length*fs*.62+10)return;
    if(!label(id,val,axis?y:x,axis?x:y,{main,rotate:!!axis}))return;
    const xy=(u,v)=>axis?v+' '+u:u+' '+v;
    const tick=u=>'M'+xy(u-3,y+3)+'L'+xy(u+3,y-3);
    lines+=path('M'+xy(p,y)+'L'+xy(q,y)+tick(p)+tick(q),main?ink:dim,main?1.25:.9);
    for(const u of [p,q])lines+=path('M'+xy(u,baseline)+'L'+xy(u,y+Math.sign(offset)*4),'#95afa6',.7);
  }
  const B=Y(yb),A=Y(yt),L=X(xl),R=X(xr);
  function note(id,value,p,dir){
    // Allocate a lane beyond the envelope. If full, try the opposite margin.
    const horizontal=Math.abs(dir[0])>Math.abs(dir[1]),[a,b]=pt(p);
    for(const side of [1,-1])for(const lane of [14,33,51]){
      const x=horizontal?a:(dir[1]*side>0?R+lane:L-lane);
      const y=horizontal?(dir[0]*side>0?B+lane:A-lane):b;
      if(label(id,value,x,y,{rotate:!horizontal}))return;
    }
  }
  if(show){
    dimension(0,left,right,A,-my+12,true);dimension(1,bottom,top,L,-mx+12,true);
    for(const [i,p] of poly.entries()){
      const f=wallFrame(poly,i);
      if(Math.abs(f.u[0]*f.u[1])>1e-7)note('angle'+i,'∠ '+fmt(f.L),f.at(f.L/2),f.u);
    }
    for(const [i,e] of (g?.elements||[]).entries()){
      const f=featureFrame(poly,g,e);
      if(e.kind==='partition')note('partition'+i,'B '+fmt(e.length),f.at(e.offset,e.length/2),f.n);
    }
    for(let axis=0;axis<2;axis++){
      const values=[...new Set(poly.map(p=>p[axis]))].sort((a,b)=>a-b);
      if(values.length<=2)continue;
      for(let i=1;i<values.length;i++)dimension(axis,values[i-1],values[i],axis?L:A,compact?-10:-16);
    }
    if(detail){
      const thickness=new Set(poly.map((_,i)=>g?.walls[i].thickness??T));
      for(const t of thickness)note('thick'+t,'t '+fmt(t),[left+(right-left)*.2,bottom],[1,0]);
      for(const e of g?.elements||[]){
        const f=featureFrame(poly,g,e);
        const prefix=e.kind==='door'?'K':e.kind==='window'?'P':'B';
        note('detail'+e.id,prefix+' '+fmt(e.width??e.thickness)+' · ↦ '+fmt(e.offset),f.at(e.offset),f.u);
      }
    }
    const item=currentPiece();
    if(item){
      const d=item.params;
      note('selection',fmt(d.width)+' × '+fmt(d.depth)+' × '+fmt(d.height),[item.x,item.y],[1,0]);
      if(detail)note('position','X '+fmt(item.x)+' · Y '+fmt(item.y),[item.x,item.y],[0,1]);
    }
  }
  const area=fmt(m.floor)+' m²';
  const centers=[];
  for(let j=1;j<12;j++)for(let i=1;i<12;i++)centers.push([i,j]);
  centers.sort(([a,b],[c,d])=>Math.hypot(a-6,b-6)-Math.hypot(c-6,d-6));
  for(const [i,j] of centers)if(label('net',area,L+(R-L)*i/12,A+(B-A)*j/12,{main:true,inside:true}))break;
  planReport={mode,labels,blocked,k};
  const source='<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+h+'" viewBox="0 0 '+W+' '+h+'">'+drawing+lines+text+'</svg>';
  img.style.setProperty('width',W+'px','important');img.style.setProperty('height',h+'px','important');
  img.style.maxWidth='none';img.style.display='block';
  $('planError').style.display='none';
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(source);
}
