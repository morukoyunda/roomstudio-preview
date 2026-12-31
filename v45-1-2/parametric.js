// Room coordinates in cm. The inner boundary is counterclockwise.
const featureNames={door:'Kapı',window:'Pencere',partition:'Bölme duvarı'};
const newId=()=>crypto.randomUUID();
const wallGraph=poly=>({walls:poly.map(()=>({id:newId()})),elements:[]});
const dotRoom=(a,b)=>a[0]*b[0]+a[1]*b[1];
function wallFrame(poly,i){
  const a=poly[i], d=sub2(poly[(i+1)%poly.length],a), u=norm2(d), n=[-u[1],u[0]];
  return {a,u,n,L:len2(d),at:(x,y=0)=>add2(a,add2(scale2(u,x),scale2(n,y)))};
}
function wallSizes(spec,w){
  return {T:w.thickness??spec.T,H:w.height??spec.H};
}
function hosts(g,kind){
  return kind==='partition'?g.walls:[...g.walls,...g.elements.filter(x=>x.kind==='partition')];
}
function hostFrame(poly,g,i){
  if(i<g.walls.length)return wallFrame(poly,i);
  const part=hosts(g,'door')[i],f=featureFrame(poly,g,part);
  return wallFrame([f.at(f.l),f.at(f.l,part.length)],0);
}
function featureFrame(poly,g,e){
  const i=hosts(g,e.kind).findIndex(w=>w.id===e.wall);
  if(i<0) throw Error('Bağlı duvar bulunamadı.');
  const f=hostFrame(poly,g,i), half=(e.width??e.thickness)/2;
  return {...f,i,l:e.offset-half,r:e.offset+half};
}
function newFeature(kind,wall,offset,H){
  const shared={kind,id:newId(),wall,offset};
  if(kind==='partition')return {...shared,length:150,thickness:10,height:H};
  return kind==='door'?{...shared,width:90,height:210,sill:0,hinge:'left',swing:'in'}
    :{...shared,width:120,height:120,sill:90};
}
function featureZone(f,e,T){
  const {at,l,r}=f;
  if(e.kind==='partition')return [at(l),at(r),at(r,e.length),at(l,e.length)];
  if(e.kind==='window')return [];
  const side=e.hinge==='left'?1:-1, dir=e.swing==='in'?1:-1;
  const x=side===1?l:r,y=dir===1?0:-T;
  const arc=[at(x,y)];
  for(let k=0;k<=36;k++){
    const t=k*Math.PI/72;
    arc.push(at(x+side*e.width*Math.cos(t),y+dir*e.width*Math.sin(t)));
  }
  return arc;
}
function touchesZone(a,b){
  return a.some((p,i)=>b.some((q,j)=>segmentsMeet(p,a[(i+1)%a.length],q,b[(j+1)%b.length])))||
    insideRoom(...a[0],b)||insideRoom(...b[0],a);
}
function checkGraph(spec,poly,g){
  const ids=new Set(), zones=[],slots=[];
  const fail=msg=>{throw Error(msg)};
  const positive=v=>Number.isFinite(v)&&v>=1&&v<=10000;
  function unique(x,keys){
    if(!x||typeof x.id!=='string'||!/^[-a-zA-Z0-9]{1,64}$/.test(x.id)||ids.has(x.id)||
      Object.keys(x).some(k=>!keys.includes(k)))fail('Geçersiz kimlik veya özellik.');
    ids.add(x.id);
  }
  if(!g||Object.keys(g).length!==2||!Array.isArray(g.walls)||g.walls.length!==poly.length||
     !Array.isArray(g.elements)||g.elements.length>100)fail('Duvar bağlantılarını kontrol edin.');
  for(const w of g.walls){
    unique(w,['id','height','thickness']);
    if(('height' in w&&!positive(w.height))||('thickness' in w&&(!positive(w.thickness)||w.thickness>1000)))
      fail('Duvar ölçüsünü kontrol edin.');
  }
  for(const e of g.elements){
    if(typeof e.kind!=='string'||!Object.hasOwn(featureNames,e.kind))fail('Bilinmeyen eleman.');
    const part=e.kind==='partition',door=e.kind==='door';
    unique(e,['kind','wall','id','offset','height',...(part?['length','thickness']:['width','sill']),...(door?['hinge','swing']:[])]);
    const f=featureFrame(poly,g,e), {H,T}=wallSizes(spec,hosts(g,e.kind)[f.i]);
    if(!positive(e.height)||!Number.isFinite(e.offset)||(part?(!positive(e.length)||!positive(e.thickness)||e.height>spec.H):
      (!positive(e.width)||e.width<=6||e.height<=6||!Number.isFinite(e.sill)||e.sill<0||e.sill+e.height>H))||
      (door&&(e.sill!==0||!['left','right'].includes(e.hinge)||!['in','out'].includes(e.swing))))
      fail(featureNames[e.kind]+' ölçülerini ve duvar yüksekliğini kontrol edin.');
    if(f.l<0||f.r>f.L+1e-8)fail(featureNames[e.kind]+' duvara sığmıyor. Konumu veya genişliği değiştirin.');
    if(slots.some(s=>s.i===f.i&&s.r>=f.l&&s.l<=f.r))fail('Elemanlar çakışıyor. Başka bir konum seçin.');
    slots.push(f);
    const zone=featureZone(f,e,T);
    if(!zone.length)continue;
    const outside=e.swing==='out'&&f.i<poly.length;
    if(zone.slice(2).some(p=>insideRoom(...p,poly)===outside)||
      poly.some((p,i)=>i!==f.i&&zone.some((q,j)=>segmentsMeet(p,poly[(i+1)%poly.length],q,zone[(j+1)%zone.length])))||
      zones.some(z=>z.e.id!==e.wall&&z.e.wall!==e.id&&touchesZone(z.zone,zone)))fail('Sınır veya açılma alanı çakışıyor. Konumu, yönü ya da uzunluğu değiştirin.');
    zones.push({zone,e});
  }
}
function graphModel(spec,poly,g){
  validatePoly(poly);
  checkGraph(spec,poly,g);
  return editedRoomModel({...spec,poly,graph:g});
}
// Preserve exact surviving edges on topology edits. Never guess at a removed attachment.
function remapGraph(old,poly,g){
  if(!g||old.length===poly.length)return g;
  const next=wallGraph(poly), used=new Set();
  next.elements=structuredClone(g.elements);
  for(const [i,w] of g.walls.entries()){
    const f=wallFrame(old,i);
    const pieces=[];
    for(let j=0;j<poly.length;j++){
      const b=wallFrame(poly,j),delta=sub2(b.a,f.a),start=dotRoom(delta,f.u);
      if(Math.abs(cross2(delta,f.u))<1e-6&&dotRoom(b.u,f.u)>1-1e-10&&start<f.L-1e-6&&start+b.L>1e-6)
        pieces.push({j,start,end:start+b.L});
    }
    if(!pieces.length&&Object.keys(w).length>1)throw Error('Özel ölçülü duvarı önce düzenleyin.');
    for(const [k,p] of pieces.entries()){
      if(used.has(p.j))throw Error('Duvarları birleştirmeden önce bağlı elemanları taşıyın.');
      used.add(p.j);
      next.walls[p.j]={...w,id:k?next.walls[p.j].id:w.id};
    }
    for(const e of next.elements.filter(e=>e.wall===w.id)){
      const p=pieces.find(p=>p.start<=e.offset&&p.end>=e.offset);
      if(!p)throw Error('Bağlı elemanı başka bir duvara taşıyın.');
      e.wall=next.walls[p.j].id;
      e.offset-=p.start;
    }
  }
  return next;
}

// Build actual jambs, lintels and sills from the same intervals used in plan.
// Keep the mitred ends of the envelope at the two ends of each wall.
function roomSolids(shell,sketch){
  if(!sketch?.graph)return shell;
  const {poly,graph:g,dimensions}=sketch, solids=[];
  for(const box of shell){
    const openings=box.p==='XZ'?g.elements.filter(e=>e.wall===hosts(g,'door')[box.i]?.id&&e.kind!=='partition').sort((a,b)=>a.offset-b.offset):[];
    if(!openings.length){solids.push(box);continue}
    const {at,L}=hostFrame(poly,g,box.i),T=hosts(g,'door')[box.i].thickness??dimensions[3],H=box.w.height;
    function piece(role,x,b,y,t,z,h){
      if(b-x<1e-8||h<1e-8)return;
      const pts=[at(x,y),at(b,y),at(b,t),at(x,t)];
      if(role==='wall'&&x===0)pts[0]=box.v[box.i<poly.length?0:1].slice(0,2);
      if(role==='wall'&&b===L)pts[1]=box.v[box.i<poly.length?1:2].slice(0,2);
      const v=[z,z+h].flatMap(level=>pts.map(p=>[...p,level]));
      solids.push({...box,v,role,lo:[0,1,2].map(i=>Math.min(...v.map(p=>p[i]))),hi:[0,1,2].map(i=>Math.max(...v.map(p=>p[i])))});
    }
    let last=0;
    for(const e of openings){
      const {l,r}=featureFrame(poly,g,e),z=e.sill,top=z+e.height;
      piece('wall',last,l,-T,0,0,H);
      piece('sill',l,r,-T,0,0,z);
      piece('lintel',l,r,-T,0,top,H-top);
      piece('frame',l,l+3,-T,0,z,e.height);
      piece('frame',r-3,r,-T,0,z,e.height);
      piece('frame',l+3,r-3,-T,0,top-3,3);
      if(e.kind==='window'){
        piece('frame',l+3,r-3,-T,0,z,3);
        piece('glass',l+3,r-3,-T*.55,-T*.45,z+3,e.height-6);
      }else{
        const x=e.hinge==='left'?l+3:r-6;
        piece('leaf',x,x+3,e.swing==='in'?0:-T-e.width+6,e.swing==='in'?e.width-6:-T,0,e.height-3);
      }
      last=r;
    }
    piece('wall',last,L,-T,0,0,H);
  }
  return solids;
}
function featureSymbols(poly,g,spec,X,Y,k,selected,plan=false){
  if(!g)return '';
  let svg='';
  for(const e of [...g.elements].sort((a,b)=>Number(b.kind==='partition')-Number(a.kind==='partition'))){
    const {i,at,l,r,u}=featureFrame(poly,g,e),T=wallSizes(spec,hosts(g,e.kind)[i]).T;
    const [x,y]=at(e.offset),w=(r-l)*k,t=T*k,angle=-Math.atan2(u[1],u[0])*180/Math.PI;
    const color=selected===e.id?(plan?'#bb5420':'#ffbf69'):plan?'#294843':'#fff3d9';
    svg+='<g data-feature="'+e.id+'" transform="translate('+X(x)+' '+Y(y)+') rotate('+angle+')" stroke="'+color+'" stroke-width="2" fill="none">';
    if(e.kind==='partition'){
      const h=e.length*k;
      svg+='<rect x="'+(-w/2)+'" y="'+(-h)+'" width="'+w+'" height="'+h+'" fill="'+(plan?color:'#926044')+'"/>';
      if(!plan)svg+='<path d="M0 0V-'+h+'" stroke="transparent" stroke-width="44"/><circle data-tip="1" cy="-'+h+'" r="6" fill="'+color+'"/><circle data-tip="1" cy="-'+h+'" r="22" stroke="none" fill="transparent"/>';
    }else{
      svg+='<rect x="'+(-w/2)+'" y="-1" width="'+w+'" height="'+(t+2)+'" stroke="none" fill="'+(plan?'white':'#263d40')+'"/>';
      if(e.kind==='window')svg+='<rect x="'+(-w/2)+'" width="'+w+'" height="'+t+'" fill="#a6d8db"/><path d="M'+(-w/2)+' '+t/2+'h'+w+'"/>';
      else {
        const dir=e.swing==='in'?1:-1, side=e.hinge==='left'?1:-1;
        svg+='<g transform="translate('+(-side*w/2)+' '+(dir===1?0:t)+') scale('+side+' '+dir+')"><path d="M0 0V-'+w+'" stroke-width="3"/><path d="M0 -'+w+'A'+w+' '+w+' 0 0 1 '+w+' 0" stroke-dasharray="4 2"/></g>';
      }
      if(!plan)svg+='<path d="M'+(-w/2)+' 0h'+w+'" stroke="transparent" stroke-width="44"/>';
    }
    svg+='</g>';
  }
  return svg;
}
