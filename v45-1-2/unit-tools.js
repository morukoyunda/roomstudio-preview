// Runs follow the back of the carcass. Both legs of a corner count on
// their respective walls. Countertops are a union of actual solid strips.
const UnitTools=(()=>{
  const palette={'Sıcak beyaz':'#fff9ef','Krem':'#f3e5cd','Açık meşe':'#dfb57e','Koyu ahşap':'#724b34',
    'Adaçayı':'#91aa94','Petrol':'#416f68','Terracotta':'#bb7450','Antrasit':'#394346'};
  function length(intervals){
    let total=0,end=-Infinity;
    for(const [l,r] of intervals.sort((a,b)=>a[0]-b[0])){
      total+=Math.max(0,r-Math.max(l,end));end=Math.max(r,end);
    }
    return total;
  }
  function union(rects){
    const xs=[...new Set(rects.flatMap(r=>[r[0],r[1]]))].sort((a,b)=>a-b);
    let area=0;
    for(let i=1;i<xs.length;i++){
      const x=(xs[i]+xs[i-1])/2;
      area+=(xs[i]-xs[i-1])*length(rects.filter(r=>r[0]<x&&r[1]>x).map(r=>r.slice(2)));
    }
    return area;
  }
  function metrics(list,sketch){
    const walls=sketch.poly.map(()=>[]),tops=[],levels=new Set();
    let base=0,upper=0;
    const angle=list[0].angle*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
    for(const a of list){
      const p=a.params,w=p.width,d=p.depth,point=Furniture.pose(a);
      const runs=[[point(-w/2,d/2),point(w/2,d/2)]];
      if(p.arm){
        const x=p.right?w/2:-w/2;
        runs.push([point(x,-d/2),point(x,d/2)]);
      }
      if(a.family==='upperUnit')upper+=w;
      else if(a.family!=='tower')base+=w+(p.arm?d:0);
      for(const [u,v] of runs)walls.forEach((intervals,i)=>{
        const f=wallFrame(sketch.poly,i),deltas=[sub2(u,f.a),sub2(v,f.a)];
        if(deltas.some(q=>Math.abs(dotRoom(q,f.n))>1e-6))return;
        const pair=deltas.map(q=>dotRoom(q,f.u));
        const l=Math.max(0,Math.min(...pair)),r=Math.min(f.L,Math.max(...pair));
        if(l<r)intervals.push([l,r]);
      });
      for(const t of Furniture.parts(a))if(t.name==='Tezgâh'){
        levels.add(a.z+t.z+t.h);
        const points=[point(t.x,t.y),point(t.x+t.w,t.y+t.d)];
        const xs=points.map(([x,y])=>c*x+s*y),ys=points.map(([x,y])=>c*y-s*x);
        tops.push([Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)]);
      }
    }
    return {count:list.length,walls:walls.map(length),base,upper,area:union(tops)/1e4,levels:[...levels]};
  }
  let scope=null;
  const members=a=>a?.group?pieces().filter(b=>b.group===a.group):a?[a]:[];
  const selected=a=>a?.group&&scope===a.group?members(a):a?[a]:[];
  function render(a){
    if(!a?.group||scope!==a.group)scope=null;
    $('scopeGroup').hidden=$('runInfo').hidden=!a?.group;
    $('deleteRun').hidden=!scope;
    $('scopeGroup').setAttribute('aria-pressed',String(!!scope));
    $('scopeGroup').textContent=scope?'Yalnız bu dolap':'Grubu seç';
    $('pieceRemove').hidden=!!scope;
    if(!Kitchen.is(a))return;
    $('colorTarget').options[2].disabled=!a.params.top;
    if(!a.params.top&&$('colorTarget').value==='top')$('colorTarget').value='all';
    $('colorScope').textContent=scope?'Grup rengi':'Dolap rengi';
    if(!a.group)return;
    const m=metrics(members(a),roomSketch());
    const fmt=n=>n.toLocaleString('tr-TR',{maximumFractionDigits:3});
    $('runTitle').textContent=m.count+' modül · Grup bilgileri';
    const rows=[...m.walls.map((v,i)=>v>1e-6?'D'+(i+1)+' · '+fmt(v)+' cm':''),
      'Alt '+fmt(m.base)+' cm','Üst '+fmt(m.upper)+' cm'];
    if(m.levels.length)rows.push('Net tezgâh '+fmt(m.area)+' m²','Kot '+m.levels.map(fmt).join(' / ')+' cm');
    $('runStats').textContent=rows.filter(Boolean).join(' · ');
  }
  function bind(){
    $('scopeGroup').onclick=()=>{
      const a=currentPiece();
      scope=scope?null:a.group;
      if(scope){moveCabinetGroup=true;$('unitGroup').setAttribute('aria-pressed','true')}
      render(a);paintPieces();
    };
    $('deleteRun').onclick=()=>{
      const a=currentPiece();if(!scope||scope!==a?.group)return;
      commitUnits(pieces().filter(b=>b.group!==scope));
      selectPiece(null);
    };
    for(const [name,color] of Object.entries(palette)){
      const b=document.createElement('button');
      b.type='button';b.title=name;b.setAttribute('aria-label',name);b.style.setProperty('--tone',color);
      b.onclick=()=>{
        const a=currentPiece(),target=$('colorTarget').value;
        const ids=new Set(selected(a).map(p=>p.id));
        const next=pieces().map(p=>{
          if(!ids.has(p.id))return p;
          const materials={...p.materials};
          if(target==='top')materials.oak=color;
          else{
            if(target!=='body')materials.linen=materials.fabric=materials.clay=color;
            if(target!=='front')materials.wood=color;
          }
          return {...p,materials};
        });
        commitUnits(next);selectPiece(a.id);
        placementNotice((scope?'Grup':'Dolap')+' · '+name);
      };
      $('unitColors').append(b);
    }
  }
  return {metrics,selected,render,bind,union};
})();
