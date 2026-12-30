const preferred={
  bedroom:['bed','wardrobe','table','chair'],living:['sofa','table','bookcase'],lounge:['sofa','bookcase','table'],
  dining:['table','chair'],kitchen:['table','chair'],study:['table','chair','bookcase'],bathroom:['bookcase']
};
let chosenPiece=null,planMap=null;
const pieces=()=>state.interior?.pieces||[];
const roomSketch=()=>state.sketch||legacySketch(state);
const itemTitle=item=>Furniture.families.get(item.family).title;
const icons=new Map();
function renderCatalog(all){
  const list=$('furnishList');
  list.replaceChildren();
  $("placedList").replaceChildren();
  pieces().forEach((item,i)=>{
    const b=document.createElement("button");
    b.textContent=itemTitle(item)+" "+(i+1)+" · Düzenle";
    b.onclick=()=>{$("itemsPanel").close();selectPiece(item.id)};
    $("placedList").append(b);
  });
  for(const key of (!all&&preferred[state.roomType])||Furniture.families.keys()){
    const item=Furniture.create(key);
    if(!icons.has(key))icons.set(key,FurnishView.icon(item));
    const b=document.createElement('button');
    b.dataset.add=key;
    b.innerHTML=icons.get(key)+'<span>'+itemTitle(item)+'</span>';
    b.onclick=()=>addPiece(item);
    list.append(b);
  }
  $('catalogNote').textContent=roomSketch()?'Mobilyaya dokunarak odaya ekleyin.':'Bu eski planın sınırı belirlenemedi. Liste kullanılabilir.';
}
function addPiece(item){
  const sketch=roomSketch();
  if(!sketch){$('catalogNote').textContent='Oda sınırı belirlenemedi. Liste kullanılabilir.';return}
  const layout=floorLayout(sketch,pieces()),found=layout.locate(item);
  if(!found){
    item.x=Furniture.half(sketch.poly.reduce((a,p)=>a+p[0],0)/sketch.poly.length);
    item.y=Furniture.half(sketch.poly.reduce((a,p)=>a+p[1],0)/sketch.poly.length);
  }
  if($('itemsPanel').open)$('itemsPanel').close();
  changePiece(null,found||item);
  selectPiece(item.id);
  if(!found)$('pieceAlert').textContent='Yer bulunamadı. Sürükleyin veya konum girin.';
}
let editGroup=null;
function changePiece(before,after,field=null){
  const layer=state.interior||{pieces:[],undo:[],redo:[]};
  const next=layer.pieces.filter(p=>p.id!==before?.id);
  if(after){Furniture.parts(after);next.push(after)}
  const history=layer.undo.slice();
  if(field&&editGroup===field&&history.at(-1)?.after?.id===before.id)before=history.pop().before;
  editGroup=field;
  state={...state,sketch:roomSketch(),roomType:state.roomType??null,items:state.items||[],schemaVersion:5,
    interior:{pieces:next,undo:[...history,{before,after}].slice(-60),redo:[]}};
  draw();
}
function furnitureScene(){
  const items=pieces();
  FurnishView.release(items);
  return items.map(i=>FurnishView.triangles(i));
}
const labels={width:'Genişlik',depth:'Derinlik',height:'Yükseklik',top:'Tabla kalınlığı',leg:'Ayak kalınlığı',base:'Taban yüksekliği',head:'Başlık yüksekliği',headDepth:'Başlık kalınlığı',mattress:'Yatak kalınlığı',seat:'Oturma yüksekliği',seatDepth:'Oturma derinliği',arm:'Kolçak genişliği',back:'Sırt yüksekliği',seats:'Oturma sayısı',doors:'Kapak sayısı',panel:'Panel kalınlığı',plinth:'Baza yüksekliği',shelves:'Raf sayısı',shelf:'Raf kalınlığı',side:'Yan kalınlığı',x:'X',y:'Y',z:'Z',angle:'Açı (°)'};
const currentPiece=()=>pieces().find(i=>i.id===chosenPiece);
let activeMove=null;
function selectPiece(id){
  chosenPiece=id;
  if(!id)$('pieceDetails').open=false;
  const item=currentPiece(),panel=$('piecePanel');
  panel.hidden=!item;
  if(item){
    $('pieceName').textContent=itemTitle(item)+' · cm';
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
      l.append(name==='depth'&&item.family==='bed'?'Uzunluk':labels[name],input);
      $(['width','depth','height'].includes(name)?'pieceBasic':'pieceMore').append(l);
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
    if(JSON.stringify(before)!==JSON.stringify(item))changePiece(before,item,input);
  }catch(err){input.setAttribute('aria-invalid','true');$('pieceAlert').textContent=err.message}
}
function pieceHistory(undo){
  const layer=state.interior,src=undo?'undo':'redo',dst=undo?'redo':'undo',op=layer?.[src].at(-1);
  if(!op)return;
  const target=undo?op.before:op.after;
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
  if(!pieces().length){$('pieceAlert').textContent='';releaseFurniture();return}
  const layout=floorLayout(roomSketch(),pieces());
  const conflict=pieces().find(p=>layout.issue(p));
  $('pieceAlert').textContent=conflict?itemTitle(conflict)+' · '+layout.issue(conflict):'';
}
function paintPieces(){
  refreshPieceTools();
  if(currentView==='plan')drawTopPlan(boxes());else redraw();
}
function planPieces(X,Y,k){
  let s='';
  for(const item of [...pieces()].sort((a,b)=>a.z-b.z)){
    const selected=item.id===chosenPiece;
    s+='<g data-piece="'+item.id+'" transform="translate('+X(item.x)+' '+Y(item.y)+') rotate('+(-item.angle)+') scale('+k+')">';
    for(const p of [...Furniture.parts(item)].sort((a,b)=>a.z+a.h-b.z-b.h)){
      s+='<rect x="'+p.x+'" y="'+(-p.y-p.d)+'" width="'+p.w+'" height="'+p.d+'" rx="'+p.r+'" fill="'+item.materials[p.material]+'" stroke="#735644" stroke-width=".7"/>';
    }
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
  $('pieceClose').onclick=()=>selectPiece(null);
  $('pieceRotate').onclick=()=>{
    const before=currentPiece();changePiece(before,{...before,angle:(before.angle+90)%360});selectPiece(before.id);
  };
  $('pieceCopy').onclick=()=>addPiece({...structuredClone(currentPiece()),id:crypto.randomUUID()});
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
      state={...state,interior:{...d.layer,pieces:d.layer.pieces.map(i=>i.id===a.id?d.next:i)}};
      paintPieces();
    }
    node.addEventListener('pointermove',move,true);
    for(const type of ['pointerup','pointercancel','lostpointercapture'])node.addEventListener(type,e=>{
      const d=activeMove;
      if(!d||d.pointer!==e.pointerId)return;
      e.stopImmediatePropagation();
      if(type==='pointerup'){swallowFeatureClick=e.pointerType==='touch';move(e)}
      activeMove=null;
      state={...state,interior:d.layer};
      if(type==='pointerup'&&d.next)changePiece(d.before,d.next);
      selectPiece(d.before.id);
    },true);
  }
}

// Reuse a single GPU buffer across camera frames. CPU meshes are shared
// by parameter key and transformed once per changed instance.
let sceneBuffer=null,uploaded=[];
function releaseFurniture(){
  if(sceneBuffer){gl.deleteBuffer(sceneBuffer);sceneBuffer=null}
  uploaded=[];FurnishView.release([]);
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
  gl.drawArrays(gl.TRIANGLES,0,size/6);
}
