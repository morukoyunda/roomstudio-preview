let swallowFeatureClick=false,snapEnabled=true;
let editGraph=null, featureTool=null, featureDrag=null, featurePreview=null;
const extendedSketch=()=>!!editGraph||[...editHistory,...editRedoStack].some(h=>h.graph);
const snapshotRoom=(poly=editPoly,graph=editGraph)=>graph?{poly:cloneSketch(poly),graph:structuredClone(graph)}:cloneSketch(poly);
function restoreRoom(source,target){
  if(!source.length||featureDrag||editDrag)return;
  target.push(snapshotRoom());
  const h=source.pop();
  editGraph=h.graph??null;
  editPoly=h.poly??h;
  featureTool=editMode=editPick=editPreview=featurePreview=null;
  sketchDrawerOpen=false;
  updateSketchChanged();
  renderWizard();
}
function applyGraph(g,poly,pick){
  graphModel(readBaseSpec(),poly,g);
  editHistory.push(snapshotRoom());
  if(editHistory.length>60)editHistory.shift();
  editRedoStack=[];
  editGraph=g;
  editPoly=poly;
  editPick=pick;
  sketchDrawerOpen=false;
  editPreview=editMode=featureTool=featurePreview=null;
  updateSketchChanged();
  renderWizard();
}
function removeFeature(){
  if(editGraph.elements.some(e=>e.wall===editPick.id)){
    $('wizardError').textContent='Önce bağlı kapı veya pencereyi taşıyın ya da silin.';return;
  }
  const g=structuredClone(editGraph);
  g.elements=g.elements.filter(e=>e.id!==editPick.id);
  applyGraph(g,editPoly,null);
}
function featurePointerDown(ev){
  if(wizardPage!==3||editDrag||featureDrag||repairChoices.length)return;
  const hit=ev.target.closest?.('[data-feature]'),kind=featureTool;
  if(!kind&&!hit)return;
  ev.preventDefault();ev.stopImmediatePropagation();
  const screen=editScreen,p=sketchClient(ev,screen),g=structuredClone(editGraph)||wallGraph(editPoly);
  let e;
  if(kind){
    const best=hosts(g,kind).map((_,i)=>{
      const {a,u,n,L}=hostFrame(editPoly,g,i),v=sub2(p,a),x=dotRoom(v,u);
      return {i,x,d:Math.hypot(dotRoom(v,n),Math.max(0,-x,x-L))};
    }).sort((a,b)=>a.d-b.d)[0];
    if(best.d*screen.k>23){$('wizardError').textContent='Bir duvar çizgisine dokunun.';return}
    e=newFeature(kind,hosts(g,kind)[best.i].id,Math.round(best.x*2)/2,readBaseSpec().H);
    g.elements.push(e);
  }else e=g.elements.find(x=>x.id===hit.dataset.feature);
  if(!e)return;
  const f=featureFrame(editPoly,g,e);
  featureDrag={pointer:ev.pointerId,g,e,p,screen,f,start:e.offset,length:e.length,create:!!kind,
    tip:e.kind==='partition'&&(kind||ev.target.dataset.tip),moved:false};
  sketchSvg.setPointerCapture(ev.pointerId);
  featureMove(ev);
}
function featureMove(ev){
  const d=featureDrag;
  if(!d||d.pointer!==ev.pointerId)return;
  ev.preventDefault();
  const p=sketchClient(ev,d.screen),delta=sub2(p,d.p),{f,e}=d;
  if(len2(delta)*d.screen.k>3)d.moved=true;
  const half=v=>Math.round(v*2)/2;
  if(d.moved){
    if(d.tip){
      let len=d.create?dotRoom(sub2(p,f.a),f.n):d.length+dotRoom(delta,f.n);
      const stops=editPoly.map(q=>dotRoom(sub2(q,f.a),f.n)).filter(v=>v>0);
      for(const other of d.g.elements){
        if(other.id===e.id||other.kind!=='partition')continue;
        const ref=featureFrame(editPoly,d.g,other);
        stops.push(dotRoom(sub2(ref.at(other.offset,other.length),f.a),f.n));
      }
      const snap=stops.filter(v=>v>0).sort((a,b)=>Math.abs(a-len)-Math.abs(b-len))[0];
      if(snapEnabled && Math.abs(snap-len)*d.screen.k<=10){
        const copy=structuredClone(d.g);
        copy.elements.find(x=>x.id===e.id).length=half(snap);
        try{checkGraph(readBaseSpec(),editPoly,copy);len=snap}catch{/* Don't snap outside. */}
      }
      e.length=half(len);
    }else if(!d.create)e.offset=half(d.start+dotRoom(delta,f.u));
  }
  featurePreview=d.g;
  previewRoom(readRoomSpec());
  $('editSelection').textContent=featureNames[e.kind]+' · '+(d.tip?'Uzunluk '+e.length:'Merkez '+e.offset)+' cm';
  try{graphModel(readBaseSpec(),editPoly,d.g);$('wizardError').textContent=''}
  catch(err){$('wizardError').textContent=err.message}
}
function featureEnd(ev){
  const d=featureDrag;
  if(!d||d.pointer!==ev.pointerId)return;
  if(ev.type==='pointerup'){
    swallowFeatureClick=ev.pointerType==='touch';
    featureMove(ev);
  }
  featureDrag=featurePreview=null;
  if(ev.type!=='pointerup'){renderWizard();return}
  const pick={kind:'feature',id:d.e.id};
  try{
    if(d.create||d.moved)applyGraph(d.g,editPoly,pick);
    else{editPick=pick;sketchDrawerOpen=true;renderWizard()}
  }catch(err){renderWizard();$('wizardError').textContent=err.message}
}
function bindFeatures(){
  $('snapToggle').onclick=()=>{
    snapEnabled=!snapEnabled;
    $('snapToggle').setAttribute('aria-pressed',String(snapEnabled));
    $('snapToggle').textContent=snapEnabled?'Snap ✓':'Snap';
  };
  // Prevent a compatibility tap from activating the drawer opened beneath the finger.
  document.addEventListener('pointerdown',()=>{swallowFeatureClick=false},true);
  document.addEventListener('click',ev=>{
    if(!swallowFeatureClick||!ev.detail)return;
    swallowFeatureClick=false;
    ev.preventDefault();ev.stopImmediatePropagation();
  },true);
  sketchSvg.addEventListener('pointerdown',featurePointerDown,true);
  sketchSvg.addEventListener('pointermove',featureMove);
  for(const type of ['pointerup','pointercancel','lostpointercapture'])sketchSvg.addEventListener(type,featureEnd);
  for(const b of document.querySelectorAll('[data-tool]'))b.onclick=()=>{
    if(editDrag||featureDrag)return;
    featureTool=featureTool===b.dataset.tool?null:b.dataset.tool;
    editPick=editMode=editPreview=null;
    sketchDrawerOpen=false;
    renderWizard();
  };
  $('paramApply').onclick=()=>readFeatures(true);
  $('paramInputs').oninput=()=>readFeatures(false);
}
function renderFeatures(){
  const sel=editPick?.kind,feature=sel==='feature',edge=sel==='edge',panel=$('paramPanel');
  featurePreview=null;
  for(const b of document.querySelectorAll('[data-tool]'))b.setAttribute('aria-pressed',String(b.dataset.tool===featureTool));
  if(featureTool)$('editSelection').textContent=featureTool==='partition'?'Duvara dokunup içeri doğru sürükleyin.':(featureTool==='door'?'Kapının':'Pencerenin')+' yerleşeceği duvara dokunun.';
  const e=feature&&editGraph.elements.find(x=>x.id===editPick.id);
  if(e){
    $('sketchDelete').disabled=false;
    $('editSelection').textContent=featureNames[e.kind]+' · '+(e.width??e.length)+' × '+e.height+' cm · Düzenlemek için dokunun.';
  }
  $('sketchTools').textContent=feature||edge?'Düzenle':'Araçlar';
  $('editSelection').setAttribute('aria-live','polite');
  panel.hidden=!sketchDrawerOpen||!!editMode||(!feature&&!edge);
  $('sketchDrawer').querySelector('.edit-tools').hidden=feature;
  if(panel.hidden)return;
  const spec=readBaseSpec(),i=editPick.i,inputs=$('paramInputs');
  $('paramTitle').textContent=(feature?featureNames[e.kind]:'Duvar '+(i+1))+' · cm';
  inputs.replaceChildren();
  function field(name,label,value,options){
    const el=document.createElement(options?'select':'input'),l=document.createElement('label');
    el.id='measure-'+name;
    if(options)for(const [v,title] of options)el.add(new Option(title,v));
    else{el.type='number';el.step='any';el.inputMode='decimal'}
    el.value=value;l.append(label,el);inputs.append(l);
  }
  if(feature){
    field('wall','Referans duvar',e.wall,hosts(editGraph,e.kind).map((w,j)=>[w.id,w.kind?'Bölme '+(j+1-editPoly.length):'Duvar '+(j+1)]));
    field('offset','Başlangıç → merkez',e.offset);
    if(e.kind==='partition'){
      field('length','Uzunluk',e.length);
      field('thickness','Kalınlık',e.thickness);
    }else field('width','Genişlik',e.width);
    field('height','Yükseklik',e.height);
    if(e.kind==='window')field('sill','Zeminden',e.sill);
    if(e.kind==='door'){
      field('hinge','Menteşe',e.hinge,[['left','Sol'],['right','Sağ']]);
      field('swing','Açılma',e.swing,[['in','İçeri'],['out','Dışarı']]);
    }
  }else{
    const {T,H}=wallSizes(spec,editGraph?.walls[i]||{});
    field('length','Uzunluk',+wallFrame(editPoly,i).L.toFixed(6));
    field('height','Yükseklik',H);
    field('thickness','Kalınlık',T);
  }
  drawParamMini(editPoly,editGraph);
  $('paramApply').disabled=false;
  $('paramError').textContent='';
}
function readFeatures(commit){
  const g=structuredClone(editGraph)||wallGraph(editPoly),poly=cloneSketch(),i=editPick.i;
  const values=Object.fromEntries([...$('paramInputs').querySelectorAll('input,select')].map(el=>[el.id.slice(8),el.tagName==='SELECT'?el.value:el.valueAsNumber]));
  try{
    if(editPick.kind==='feature')Object.assign(g.elements.find(x=>x.id===editPick.id),values);
    else{
      const f=wallFrame(poly,i);
      if(!Number.isFinite(values.length)||values.length<1)throw Error('Geçerli bir uzunluk girin.');
      if(Math.abs(values.length-f.L)>1e-6)poly[(i+1)%poly.length]=f.at(values.length);
      Object.assign(g.walls[i],{height:values.height,thickness:values.thickness});
    }
    graphModel(readBaseSpec(),poly,g);
    drawParamMini(poly,g);
    if(commit)return applyGraph(g,poly,editPick);
    featurePreview=g;editPreview=poly;
    $('paramError').textContent='';$('paramApply').disabled=false;
  }catch(err){
    featurePreview=editPreview=null;drawParamMini(editPoly,editGraph);
    $('paramApply').disabled=true;$('paramError').textContent=err.message;
  }
  previewRoom(readRoomSpec());
}

function drawParamMini(q,g){
  const xs=q.map(p=>p[0]),ys=q.map(p=>p[1]),left=Math.min(...xs),bottom=Math.min(...ys);
  const w=Math.max(...xs)-left,h=Math.max(...ys)-bottom,k=Math.min(236/w,75/h);
  const X=x=>135+(x-left-w/2)*k,Y=y=>50-(y-bottom-h/2)*k;
  const path=q.map(p=>X(p[0])+','+Y(p[1])).join(' ');
  const a=q[editPick.i],b=q[(editPick.i+1)%q.length];
  const line=a?'<path stroke="#e99a42" stroke-width="4" d="M'+X(a[0])+' '+Y(a[1])+'L'+X(b[0])+' '+Y(b[1])+'"/>':'';
  $('paramMini').innerHTML='<polygon points="'+path+'" fill="#f3d5b5" stroke="#294843"/>'+line+
    featureSymbols(q,g,readBaseSpec(),X,Y,k,editPick.id,true);
}
