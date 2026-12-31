const preferred={
  bedroom:['bed','wardrobe','table','chair'],living:['sofa','table','bookcase'],lounge:['sofa','bookcase','table'],
  dining:['table','chair'],kitchen:Kitchen.keys,study:['table','chair','bookcase'],bathroom:['bookcase']
};
let chosenPiece=null,planMap=null;
const pieces=()=>state.interior?.pieces||[];
const roomSketch=()=>state.sketch||legacySketch(state);
const itemTitle=item=>Furniture.families.get(item.family).title;
const icons=new Map();
let kitchenSnapEnabled=true,moveCabinetGroup=true,series=false,autoJoin=true;
function serialMode(on){
  series=on;
  $('serialAdd').setAttribute('aria-pressed',String(on));
  $('serialAdd').textContent=on?'Seri ekleme açık':'Seri ekle';
  $('closeItems').textContent=on?'Bitti':'×';
  $('seriesMount').hidden=true;
  $('catalogNote').textContent=on?'Her dokunuş bir parça ekler. Bitirmek için Bitti’ye dokunun.':'Mobilyaya dokunarak odaya ekleyin.';
}
function placedButtons(){
  $('placedList').replaceChildren();
  pieces().forEach((item,i)=>{
    const b=document.createElement('button');
    b.textContent=itemTitle(item)+' '+(i+1)+' · Düzenle';
    b.onclick=()=>{
      const advanced=series&&Kitchen.is(item);
      $('itemsPanel').close();selectPiece(item.id);
      if(advanced)$('pieceDetails').open=true;
    };
    $('placedList').append(b);
  });
}
function placementNotice(message){
  $($('itemsPanel').open?'catalogNote':'pieceAlert').textContent=message;
}
function placed(item,note){
  const multi=series&&$('itemsPanel').open;
  if(!multi&&$('itemsPanel').open)$('itemsPanel').close();
  selectPiece(item.id);
  if(multi){
    placedButtons();
    $('seriesMount').hidden=item.family!=='upperUnit';
    $('seriesZ').value=item.z;
  }
  placementNotice(itemTitle(item)+' · '+note+(multi?' · '+pieces().length+' parça':''));
}
function renderCatalog(all,onlyKitchen=false){
  $('kitchenFilter').onclick=()=>renderCatalog(false,true);
  const kitchen=onlyKitchen||(!all&&state.roomType==='kitchen');
  $('kitchenFilter').setAttribute('aria-pressed',String(kitchen));
  const list=$('furnishList');
  list.replaceChildren();
  $('autoJoin').hidden=!kitchen;
  placedButtons();
  for(const key of kitchen?Kitchen.keys:(!all&&preferred[state.roomType])||[...Furniture.families.keys()].filter(k=>!Kitchen.keys.includes(k))){
    const item=Furniture.create(key);
    if(!icons.has(key))icons.set(key,FurnishView.icon(item));
    const b=document.createElement('button');
    b.dataset.add=key;
    b.innerHTML=icons.get(key)+'<span>'+itemTitle(item)+'</span>';
    if(Kitchen.is(item)){
      const {width,depth,height}=item.params;
      b.innerHTML+='<small>'+width+' × '+depth+' × '+height+' cm</small>';
    }
    b.onclick=()=>addPiece(Furniture.create(key));
    list.append(b);
  }
  $('catalogNote').textContent=roomSketch()?'Mobilyaya dokunarak odaya ekleyin.':'Bu eski planın sınırı belirlenemedi. Liste kullanılabilir.';
}
function addPiece(item,copy=false){
  const sketch=roomSketch();
  if(!sketch){$('catalogNote').textContent='Oda sınırı belirlenemedi. Liste kullanılabilir.';return}
  if(Kitchen.is(item)){
    item={...item,links:[],group:null};
    const opt=Joinery.snap(item,sketch,pieces(),true,{active:chosenPiece,connect:autoJoin,extend:!copy});
    const found=opt?.item||(!['corner','upperUnit'].includes(item.family)&&floorLayout(sketch,pieces()).locate(item));
    if(!found){
      placementNotice(item.family==='corner'?'Boş bir 90° köşe gerekli.':'Uygun yer yok. Önce boşluk açın.');
      return;
    }
    try{
      changeKitchen(null,found,{join:opt?.id});
      placed(found,opt?.note||'Eklendi');
    }catch(err){placementNotice(err.message)}
    return;
  }
  const layout=floorLayout(sketch,pieces()),found=layout.locate(item);
  if(!found&&(series||copy)){placementNotice('Boş alan bulunamadı. Önce yer açın.');return}
  if(!found){
    item.x=Furniture.half(sketch.poly.reduce((a,p)=>a+p[0],0)/sketch.poly.length);
    item.y=Furniture.half(sketch.poly.reduce((a,p)=>a+p[1],0)/sketch.poly.length);
  }
  changePiece(null,found||item);
  placed(found||item,'Eklendi');
  if(!found)$('pieceAlert').textContent='Yer bulunamadı. Sürükleyin veya konum girin.';
}
function changeKitchen(before,after,options={}){
  const layer=state.interior||{pieces:[],undo:[],redo:[]};
  const next=Joinery.update(layer.pieces,before,after,roomSketch(),{group:moveCabinetGroup,...options});
  commitUnits(next);
}
function commitUnits(next){
  const layer=state.interior||{pieces:[],undo:[],redo:[]};
  if(JSON.stringify(layer.pieces)===JSON.stringify(next))return;
  const op={before:layer.pieces,after:next};
  state={...state,sketch:roomSketch(),roomType:state.roomType??null,items:state.items||[],schemaVersion:6,
    interior:{pieces:next,undo:[...layer.undo,op].slice(-60),redo:[]}};
  draw();
}
let editGroup=null;
function changePiece(before,after,field=null){
  const layer=state.interior||{pieces:[],undo:[],redo:[]};
  if(Kitchen.is(before)||Kitchen.is(after))return changeKitchen(before,after);
  const next=layer.pieces.filter(p=>p.id!==before?.id);
  if(after){Furniture.parts(after);next.push(after)}
  const history=layer.undo.slice();
  if(field&&editGroup===field&&history.at(-1)?.after?.id===before.id)before=history.pop().before;
  editGroup=field;
  state={...state,sketch:roomSketch(),roomType:state.roomType??null,items:state.items||[],schemaVersion:state.schemaVersion===6?6:5,
    interior:{pieces:next,undo:[...history,{before,after}].slice(-60),redo:[]}};
  draw();
}
let cachedLayer=null,cachedMeshes,slotIds=[];
function furnitureScene(){
  const items=pieces();
  // Editing replaces the array, cameras retain it.
  if(items===cachedLayer)return cachedMeshes;
  FurnishView.release(items);
  // Editing promotes the active item to the end of the project list. GPU
  // slots must not follow that UI ordering or a single edit shifts every mesh.
  const pending=new Map(items.map(i=>[i.id,i]));
  const stable=[];
  for(const id of slotIds)if(pending.has(id)){stable.push(pending.get(id));pending.delete(id)}
  stable.push(...pending.values());
  slotIds=stable.map(i=>i.id);
  const meshes=stable.map(i=>FurnishView.triangles(i));
  cachedLayer=items;
  return cachedMeshes=meshes;
}
const labels={plinth:'Baza',drawers:'Çekmece',shelves:'Raf',right:'Sağ 1 / Sol 0',front:'Ön taşma',side:'Yan taşma',rear:'Arka taşma',extra:'Ek derinlik',bowlW:'Evye eni',bowlD:'Evye boyu',bowlH:'Hazne derinliği',bowlX:'Evye X',bowlY:'Evye Y',width:'Genişlik',depth:'Derinlik',height:'Yükseklik',top:'Tabla kalınlığı',leg:'Ayak kalınlığı',base:'Taban yüksekliği',head:'Başlık yüksekliği',headDepth:'Başlık kalınlığı',mattress:'Yatak kalınlığı',seat:'Oturma yüksekliği',seatDepth:'Oturma derinliği',arm:'Kolçak genişliği',back:'Sırt yüksekliği',seats:'Oturma sayısı',doors:'Kapak sayısı',panel:'Panel kalınlığı',plinth:'Baza yüksekliği',shelves:'Raf sayısı',shelf:'Raf kalınlığı',side:'Yan kalınlığı',x:'X',y:'Y',z:'Z',angle:'Açı (°)'};
const currentPiece=()=>pieces().find(i=>i.id===chosenPiece);
let activeMove=null;
function selectPiece(id){
  chosenPiece=id;
  if(!id)$('pieceDetails').open=false;
  const item=currentPiece(),panel=$('piecePanel');
  panel.hidden=!item;
  UnitTools.render(item);
  if(item){
    const unit=Kitchen.is(item);
    $('unitControls').hidden=!unit;
    $('unitGroup').hidden=$('unitDetach').hidden=!item.group;
    $('unitTop').hidden=!item.group||!item.params.top;
    $('pieceName').textContent=itemTitle(item)+(item.group?' · Bağlı':' · cm');
    $('pieceBasic').replaceChildren();$('pieceMore').replaceChildren();
    const types={table:{standard:'Çalışma masası',coffee:'Sehpa',dining:'Yemek masası'},sofa:{standard:'Üçlü',double:'İkili',single:'Tekli'}}[item.family];
    if(types){
      const select=document.createElement('select'),label=document.createElement('label');
      for(const [key,title] of Object.entries(types))select.add(new Option(title,key));
      select.value=item.model;select.id='piece-variant';
      select.onchange=()=>{
        const before=currentPiece(),variant=Furniture.create(before.family,select.value);
        changePiece(before,{...before,model:variant.model,params:variant.params});
        selectPiece(before.id);
      };
      label.append('Model',select);$('pieceMore').append(label);
    }
    for(const [name,v] of Object.entries({...item.params,x:item.x,y:item.y,z:item.z,angle:item.angle})){
      const l=document.createElement('label'),input=document.createElement('input');
      input.id='piece-'+name;input.type='number';input.step='any';input.inputMode='decimal';input.value=v;
      input.oninput=()=>editPiece(input);
      input.onblur=()=>{editGroup=null};
      input.onchange=()=>{if(input.getAttribute('aria-invalid')==='true')input.value=currentPiece().params[name]??currentPiece()[name]};
      const unitLabel={arm:'Kol derinliği',top:'Tezgâh',z:'Montaj',...(item.family==='corner'?{width:'1. kol',depth:'2. kol'}:{})};
      l.append(unit&&unitLabel[name]?unitLabel[name]:name==='depth'&&item.family==='bed'?'Uzunluk':labels[name],input);
      $(['width','depth','height'].includes(name)||item.family==='upperUnit'&&name==='z'?'pieceBasic':'pieceMore').append(l);
    }
  }
  paintPieces();
}
function editPiece(input){
  const before=currentPiece(),item=structuredClone(before);
  try{
    for(const el of $('piecePanel').querySelectorAll('input')){
      const name=el.id.slice(6),value=el.valueAsNumber;
      if(!Number.isFinite(value)||Math.abs(value)>100000)throw Error('Geçerli bir ölçü girin.');
      if(Object.hasOwn(item.params,name))item.params[name]=value;else item[name]=value;
    }
    Furniture.parts(item);
    input.removeAttribute('aria-invalid');
    if(JSON.stringify(before)!==JSON.stringify(item)){
      changePiece(before,item,input);
      if(Kitchen.is(item))for(const axis of ['x','y'])if(input.id!=='piece-'+axis)$('piece-'+axis).value=currentPiece()[axis];
    }
  }catch(err){input.setAttribute('aria-invalid','true');$('pieceAlert').textContent=err.message}
}
function pieceHistory(undo){
  const layer=state.interior,src=undo?'undo':'redo',dst=undo?'redo':'undo',op=layer?.[src].at(-1);
  if(!op)return;
  const target=undo?op.before:op.after;
  if(Array.isArray(target)){
    state={...state,interior:{pieces:target,[src]:layer[src].slice(0,-1),[dst]:[...layer[dst],op]}};
    draw();selectPiece(null);return;
  }
  const next=pieces().filter(p=>p.id!==(op.before||op.after).id);
  if(target)next.push(target);
  state={...state,interior:{pieces:next,[src]:layer[src].slice(0,-1),[dst]:[...layer[dst],op]}};
  draw();selectPiece(target?.id);
}
function refreshPieceTools(){
  const layer=state.interior;
  $('pieceHistory').hidden=!layer;
  $('pieceUndo').disabled=!layer?.undo.length;
  $('pieceRedo').disabled=!layer?.redo.length;
  if(!currentPiece())$('piecePanel').hidden=true;
  else if(currentPiece().group&&$('runInfo').open)UnitTools.render(currentPiece());
  if(!pieces().length){$('pieceAlert').textContent='';releaseFurniture();return}
  const layout=floorLayout(roomSketch(),pieces());
  const conflict=pieces().find(p=>Joinery.wallIssue(p,roomSketch())||layout.issue(p));
  $('pieceAlert').textContent=conflict?itemTitle(conflict)+' · '+(Joinery.wallIssue(conflict,roomSketch())||layout.issue(conflict)):'';
}
function paintPieces(){
  refreshPieceTools();
  if(currentView==='plan')drawTopPlan(boxes());else redraw();
}
function planPieces(X,Y,k){
  const selectedIds=new Set(UnitTools.selected(currentPiece()).map(a=>a.id));
  let s='';
  for(const item of [...pieces()].sort((a,b)=>a.z-b.z)){
    const selected=selectedIds.has(item.id);
    s+='<g data-piece="'+item.id+'" transform="translate('+X(item.x)+' '+Y(item.y)+') rotate('+(-item.angle)+') scale('+k+')">';
    const upper=item.family==='upperUnit';
    if(upper)s+='<g opacity=".4">';
    for(const p of [...Furniture.parts(item)].sort((a,b)=>a.z+a.h-b.z-b.h)){
      s+='<rect x="'+p.x+'" y="'+(-p.y-p.d)+'" width="'+p.w+'" height="'+p.d+'" rx="'+p.r+'" fill="'+FurnishView.paint(item,p)+'" stroke="#735644" stroke-width=".7"/>';
    }
    if(upper)s+='</g><rect x="'+(-item.params.width/2)+'" y="'+(-item.params.depth/2)+'" width="'+item.params.width+'" height="'+item.params.depth+'" fill="none" stroke="#294843" stroke-width="2" stroke-dasharray="5 3"/>';
    if(selected)s+='<rect x="'+(-item.params.width/2)+'" y="'+(-item.params.depth/2)+'" width="'+item.params.width+'" height="'+item.params.depth+'" fill="none" stroke="#be5a12" stroke-width="4"/>';
    s+='</g>';
  }
  return s;
}
function planPoint(ev){
  const r=$('planImage').getBoundingClientRect(),m=planMap,k=Math.min(r.width/m.w,r.height/m.h);
  return [((ev.clientX-r.left-r.width/2)/k+m.w/2-m.x)/m.k,
          -((ev.clientY-r.top-r.height/2)/k+m.h/2-m.y)/m.k,0];
}
function pieceHit(ev,plan){
  let best=null,nearest=Infinity;
  const cameraRay=plan?null:screenRay(ev.clientX-camera.rect.left,ev.clientY-camera.rect.top,camera);
  const eye=plan?planPoint(ev):camera.eye;
  for(const item of pieces()){
    const a=item.angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
    const local=([x,y,z])=>[x*c+y*s,y*c-x*s,z];
    const o=local(sub(eye,[item.x,item.y,item.z]));
    if(plan){
      if(item.family==='corner'&&!Furniture.parts(item).some(p=>o[0]>=p.x&&o[0]<=p.x+p.w&&o[1]>=p.y&&o[1]<=p.y+p.d))continue;
      if(Math.abs(o[0])<=item.params.width/2&&Math.abs(o[1])<=item.params.depth/2&&(!best||item.z>=best.z))best=item;
      continue;
    }
    const d=local(cameraRay);
    for(const p of Furniture.parts(item)){
      const lo=[p.x,p.y,p.z],hi=[p.x+p.w,p.y+p.d,p.z+p.h];
      let near=0,far=nearest;
      for(let j=0;j<3;j++){
        if(Math.abs(d[j])<1e-9){if(o[j]<lo[j]||o[j]>hi[j])far=-1;continue}
        const u=(lo[j]-o[j])/d[j],v=(hi[j]-o[j])/d[j];
        near=Math.max(near,Math.min(u,v));far=Math.min(far,Math.max(u,v));
      }
      if(far>=near&&near<nearest){best=item;nearest=near}
    }
  }
  return best;
}
function groundPoint(ev,d){
  if(d.plan)return planPoint(ev);
  const c=d.camera,ray=screenRay(ev.clientX-c.rect.left,ev.clientY-c.rect.top,c);
  if(Math.abs(ray[2])<.01)return null;
  return add(c.eye,mul(ray,(d.before.z-c.eye[2])/ray[2]));
}
function bindInterior(){
  UnitTools.bind();
  const attempt=fn=>{try{fn()}catch(err){$('pieceAlert').textContent=err.message}};
  $('unitSnap').onclick=()=>{kitchenSnapEnabled=!kitchenSnapEnabled;$('unitSnap').setAttribute('aria-pressed',String(kitchenSnapEnabled))};
  $('unitGroup').onclick=()=>{moveCabinetGroup=!moveCabinetGroup;$('unitGroup').setAttribute('aria-pressed',String(moveCabinetGroup))};
  for(const [id,option] of [['unitDetach','unlink'],['unitTop','unify']])
    $(id).onclick=()=>attempt(()=>{const a=currentPiece();changeKitchen(a,a,{[option]:true});selectPiece(a.id)});
  $('pieceClose').onclick=()=>selectPiece(null);
  $('pieceRotate').onclick=()=>attempt(()=>{
    const before=currentPiece();changePiece(before,{...before,angle:(before.angle+90)%360});selectPiece(before.id);
  });
  $('pieceCopy').onclick=()=>addPiece({...structuredClone(currentPiece()),id:crypto.randomUUID()},true);
  $('serialAdd').onclick=()=>serialMode(!series);
  $('autoJoin').onclick=()=>{
    autoJoin=!autoJoin;
    $('autoJoin').setAttribute('aria-pressed',String(autoJoin));
    placementNotice(autoJoin?'Uygun uçlara bağlanır.':'Dolaplar bağımsız eklenir.');
  };
  $('itemsPanel').addEventListener('close',()=>serialMode(false));
  $('seriesZ').onchange=()=>{
    const a=currentPiece(),z=$('seriesZ').valueAsNumber;
    if(a?.family!=='upperUnit')return;
    try{
      if(!Number.isFinite(z))throw Error('Montaj yüksekliği girin.');
      changeKitchen(a,{...a,z});selectPiece(a.id);placementNotice('Montaj · '+z+' cm');
    }catch(err){$('seriesZ').value=a.z;placementNotice(err.message)}
  };
  $('pieceRemove').onclick=()=>{changePiece(currentPiece(),null);selectPiece(null)};
  $('pieceUndo').onclick=()=>pieceHistory(true);
  $('pieceRedo').onclick=()=>pieceHistory(false);
  // Chromium can suppress the next click after a quick drag (B09).
  for(const id of ['pieceRotate','pieceRemove','pieceCopy','pieceUndo','pieceRedo','pieceClose'])
    bindHistoryButton($(id),$(id).onclick);
  for(const node of [$('iso'),$('planImage')]){
    node.addEventListener('pointerdown',e=>{
      if(activeMove){e.stopImmediatePropagation();return}
      if(!pieces().length||pointers.size)return;
      const plan=node.id==='planImage',item=pieceHit(e,plan);
      if(!item)return;
      e.preventDefault();e.stopImmediatePropagation();node.setPointerCapture(e.pointerId);
      const d={before:item,plan,camera,pointer:e.pointerId,layer:state.interior,start:[e.clientX,e.clientY]};
      d.origin=groundPoint(e,d);activeMove=d;
    },true);
    function move(e){
      const d=activeMove;
      if(!d||d.pointer!==e.pointerId)return;
      e.stopImmediatePropagation();
      if(!d.next&&Math.hypot(e.clientX-d.start[0],e.clientY-d.start[1])<4)return;
      const p=groundPoint(e,d);if(!p||!d.origin)return;
      const a=d.before;
      d.next={...a,x:Furniture.half(a.x+p[0]-d.origin[0]),y:Furniture.half(a.y+p[1]-d.origin[1])};
      chosenPiece=a.id;
      if(Kitchen.is(a)){
        const opt=kitchenSnapEnabled&&!a.group&&Joinery.snap(d.next,roomSketch(),d.layer.pieces,false,{connect:autoJoin,radius:Number($('snapDistance').value)});
        if(opt)d.next=opt.item;
        d.opts={join:opt?.id,group:moveCabinetGroup};d.error=null;
        try{
          const next=Joinery.update(d.layer.pieces,a,d.next,roomSketch(),d.opts);
          state={...state,interior:{...d.layer,pieces:next}};paintPieces();
          $('pieceAlert').classList.toggle('valid',!!opt);
          if(opt)$('pieceAlert').textContent=opt.id?opt.note+' · Bağlamak için bırakın':'Duvara hizalandı';
        }catch(err){$('pieceAlert').classList.remove('valid');d.error=err.message;$('pieceAlert').textContent=d.error}
        return;
      }
      state={...state,interior:{...d.layer,pieces:d.layer.pieces.map(i=>i.id===a.id?d.next:i)}};
      paintPieces();
    }
    node.addEventListener('pointermove',move,true);
    for(const type of ['pointerup','pointercancel','lostpointercapture'])node.addEventListener(type,e=>{
      const d=activeMove;
      if(!d||d.pointer!==e.pointerId)return;
      e.stopImmediatePropagation();
      if(type==='pointerup'){swallowFeatureClick=e.pointerType==='touch';move(e)}
      $('pieceAlert').classList.remove('valid');
      activeMove=null;
      state={...state,interior:d.layer};
      if(type==='pointerup'&&d.next&&!d.error){
        if(Kitchen.is(d.before))changeKitchen(d.before,d.next,d.opts);
        else changePiece(d.before,d.next);
      }
      selectPiece(d.before.id);if(d.error)$('pieceAlert').textContent=d.error;
    },true);
  }
}

// Reuse a single GPU buffer across camera frames. CPU meshes are shared
// by parameter key and transformed once per changed instance.
let sceneBuffer=null,uploaded=[];
function releaseFurniture(){
  if(sceneBuffer){gl.deleteBuffer(sceneBuffer);sceneBuffer=null}
  slotIds=[];cachedLayer=cachedMeshes=null;uploaded=[];FurnishView.release([]);
}
function drawFurniture(){
  if(!pieces().length){if(sceneBuffer)releaseFurniture();return}
  const meshes=furnitureScene();
  if(!sceneBuffer)sceneBuffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,sceneBuffer);
  const size=meshes.reduce((n,m)=>n+m.length,0);
  if(uploaded.length!==meshes.length||meshes.some((m,i)=>m.length!==uploaded[i].length)){
    gl.bufferData(gl.ARRAY_BUFFER,size*4,gl.DYNAMIC_DRAW);uploaded=[];
  }
  let offset=0;
  meshes.forEach((m,i)=>{
    if(uploaded[i]!==m)gl.bufferSubData(gl.ARRAY_BUFFER,offset,m);
    offset+=m.byteLength;
  });
  uploaded=meshes;
  gl.vertexAttribPointer(loc.p,3,gl.FLOAT,false,24,0);
  gl.vertexAttribPointer(loc.c,3,gl.FLOAT,false,24,12);
  // Only closed furniture solids have consistent outward winding.
  gl.enable(gl.CULL_FACE);
  try{gl.drawArrays(gl.TRIANGLES,0,size/6)}
  finally{gl.disable(gl.CULL_FACE)}
}
