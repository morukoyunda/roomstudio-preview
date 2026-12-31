// Local origin is the floor centre. Part coordinates start at the front left.
const Furniture=(()=>{
  const families=new Map(),cache=new Map();
  const paint={wood:'#b67b4b',oak:'#e0b786',linen:'#f6e6ce',fabric:'#66968a',clay:'#d68b68',metal:'#4b5653'};
  const assert=(ok,msg='Bu ölçüler birlikte kullanılamıyor.')=>{if(!ok)throw Error(msg)};
  const finite=Number.isFinite;
  const half=n=>Math.round(n*2)/2;
  function register(key,title,defaults,build,variants={},options={}){
    assert(!families.has(key));
    families.set(key,{title,defaults,build,variants,...options});
  }
  function create(family,model='standard'){
    const def=families.get(family);
    assert(def && (model==='standard'||Object.hasOwn(def.variants,model)));
    return {id:crypto.randomUUID(),family,model,params:{...def.defaults,...def.variants[model]},
      x:0,y:0,z:def.mount??0,angle:0,anchor:{type:def.mount?'wall':'floor',target:null},links:[],materials:{...paint},catalog:'local/'+family,...(def.kitchen?{group:null}:{})};
  }
  function keyOf(item){return JSON.stringify([item.family,item.model,item.params])}
  function parts(item){
    const key=keyOf(item),def=families.get(item.family),p=item.params;
    assert(def&&(item.model==='standard'||Object.hasOwn(def.variants,item.model)),'Model desteklenmiyor.');
    assert(Object.keys(p).length===Object.keys(def.defaults).length&&Object.keys(def.defaults).every(k=>finite(p[k])&&p[k]>=(def.zero?.includes(k)?0:.5)&&p[k]<=2000),'Ölçüler 0,5–2000 cm arasında olmalı.');
    if(cache.has(key))return cache.get(key);
    const list=[];
    function add(name,material,x,y,z,w,d,h,r=0){
      assert([x,y,z,w,d,h,r].every(finite)&&Math.min(w,d,h)>0&&(def.kitchen||Math.min(x,y,z)>=-1e-7&&
        x+w<=p.width+1e-7&&y+d<=p.depth+1e-7&&z+h<=p.height+1e-7));
      list.push({name,material,x:x-p.width/2,y:y-p.depth/2,z,w,d,h,r:Math.min(r,w/2,d/2,h/2)});
    }
    def.build(p,add,assert);
    assert(list.length>0);
    if(cache.size>=128)cache.delete(cache.keys().next().value);
    cache.set(key,list);
    return list;
  }
  function pose(item){
    const a=item.angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
    return (x,y,z=0)=>[item.x+x*c-y*s,item.y+x*s+y*c,item.z+z];
  }
  function bounds(item){
    const point=pose(item),{width:w,depth:d,height:h}=item.params;
    return {outline:[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>point(x*w/2,y*d/2).slice(0,2)),bottom:item.z,top:item.z+(families.get(item.family)?.extent?.(item.params)??h)};
  }
  function release(items){
    const live=new Set(items.map(keyOf));
    for(const k of cache.keys())if(!live.has(k))cache.delete(k);
  }
  return {register,families,create,parts,pose,bounds,release,cache,half,keyOf};
})();
if(typeof module!=='undefined')module.exports=Furniture;
