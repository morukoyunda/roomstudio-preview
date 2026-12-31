// Model 01 presentation state stays outside the saved project.
const presentation={walls:'full',dimensions:'basic',zoom:1};
let sceneReport={};
function wallIndexMap(sketch){
  const ids=new Map();
  if(!sketch)return ids;
  const {poly,graph,shape,dimensions}=sketch;
  if(graph||!sameSketch(poly,roomSpec(shape,...dimensions).poly)){
    const q=graph?poly:simplifyPoly(poly);
    q.forEach((_,i)=>ids.set('XZ:'+i,wallFrame(q,i)));
  }else{
    // Template surfaces have separate horizontal and vertical indices.
    const counters={XZ:0,YZ:0};
    poly.forEach((_,i)=>{
      const f=wallFrame(poly,i),p=f.u[0]?'XZ':'YZ';
      ids.set(p+':'+counters[p]++,f);
    });
  }
  return ids;
}
function wallOpacity(o,f,eye){
  if(o.p==='XY'||presentation.walls==='full')return 1;
  if(presentation.walls==='glass')return .27;
  if(!f)return 1; // internal partitions stay intact in cutaway
  const middle=f.at(f.L/2),v=sub2(eye,middle);
  const distance=dotRoom(f.n,v)/Math.max(1,len2(v));
  // Gradual transition over a signed interval instead of a binary edge test.
  const t=Math.min(1,Math.max(0,(distance+.15)/.18));
  return t*t*(3-2*t);
}
function selectionStrip(item,c){
  if(!item)return [];
  const {width,depth}=item.params,pose=Furniture.pose(item);
  const thickness=Math.max(.7,Math.min(5,c.dist*c.tan*3.6/c.rect.height));
  const z=item.z>1?-.15:.28;
  const ring=delta=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>
    pose(x*(width/2+delta),y*(depth/2+delta),z));
  const inner=ring(0),outer=ring(thickness),out=[];
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    out.push(inner[i],outer[i],outer[j],inner[i],outer[j],inner[j]);
  }
  return out;
}
function facing(quad,eye){
  const u=sub(quad[1],quad[0]),v=sub(quad[3],quad[0]);
  const normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  return dot(normal,sub(eye,quad[0]))>0;
}
// Three bounded slots for static geometry. Selection and transparency
// still use the streaming buffer. Compare values, not mutable state identity.
const fixedBatches=new Map();
function bindBatch(key,data,stream){
  if(!key){
    gl.bindBuffer(gl.ARRAY_BUFFER,stream);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW);
    return;
  }
  let slot=fixedBatches.get(key);
  if(!slot){
    slot={buffer:gl.createBuffer(),values:[]};
    fixedBatches.set(key,slot);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,slot.buffer);
  const last=slot.values;
  if(last.length===data.length){
    let i=0;while(i<data.length&&data[i]===last[i])i++;
    if(i===data.length)return;
  }
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
  slot.values=data;
}
function releaseBatches(){
  for(const slot of fixedBatches.values())gl.deleteBuffer(slot.buffer);
  fixedBatches.clear();
}
window.addEventListener('pagehide',releaseBatches);
function renderShell(objs,out,camera,lines,tri,edges,batch){
  const {eye,forward}=camera;
  const faces=[[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]];
  const shades=[.64,1,.91,.78,.95,.85],indices=[0,1,2,0,2,3];
  const sides=[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
  const map=presentation.walls==='cut'?wallIndexMap(roomSketch()):null;
  const translucent=[],faintEdges=[],groups=[],strip=UnitTools.selected(currentPiece()).flatMap(a=>selectionStrip(a,camera));
  for(const o of objs){
    const id=o.p+':'+o.i,opacity=wallOpacity(o,map?.get(id),eye);
    const entry={id,role:o.role||'body',opacity,faces:0,edges:0};
    groups.push(entry);
    if(!opacity)continue;
    const v=o.v,sel=o.p===active&&o.i===selected;
    const base=sel?sceneColors.selection:sceneColors[o.role]||(o.p==='XY'?sceneColors.floor:sceneColors.wall);
    const alpha=o.role==='glass'?opacity*.46:opacity;
    faces.forEach((face,i)=>{
      const color=mul(base,shades[i]),q=face.map(j=>v[j]);
      if(alpha<1){
        if(!facing(q,eye))return;
        const depth=q.reduce((s,p)=>s+dot(sub(p,eye),forward),0)/4;
        translucent.push({q,depth,color,alpha});
      }else for(const j of indices)tri.push(...q[j],...color);
      entry.faces++;
    });
    for(const [i,j] of sides){
      const color=sel?[1,.85,.60]:sceneColors.edge;
      if(opacity<1)faintEdges.push(...v[i],...color,opacity,...v[j],...color,opacity);
      else edges.push(...v[i],...color,...v[j],...color);
      entry.edges++;
    }
  }
  batch(lines,gl.LINES,false,'grid');
  gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1,1);
  batch(tri,gl.TRIANGLES,false,'shell');
  drawFurniture();
  gl.disable(gl.POLYGON_OFFSET_FILL);
  batch(edges,gl.LINES,false,'edges');
  if(strip.length){
    const data=[];
    for(const point of strip)data.push(...point,...sceneColors.selection);
    batch(data,gl.TRIANGLES);
  }
  translucent.sort((a,b)=>b.depth-a.depth);
  if(translucent.length){
    const data=[];
    for(const {q,color,alpha} of translucent)for(const j of indices)data.push(...q[j],...color,alpha);
    gl.depthMask(false);gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    try{batch(data,gl.TRIANGLES,true);batch(faintEdges,gl.LINES,true)}
    finally{gl.disableVertexAttribArray(loc.alpha);gl.vertexAttrib1f(loc.alpha,1);gl.depthMask(true);gl.disable(gl.BLEND)}
  }
  sceneReport={groups,strip,depths:translucent.map(t=>t.depth)};
}
