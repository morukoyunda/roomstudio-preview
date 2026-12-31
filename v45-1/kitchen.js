// Cabinet local coordinates: front at y=0, wall at y=depth. All lengths in cm.
const Kitchen=((F)=>{
 const keys=['baseUnit','upperUnit','tower','corner','sink','island'];
 const is=a=>keys.includes(a?.family);
 const common={panel:1.8,plinth:10,doors:2,drawers:0,shelves:1};
 const slab={top:4,front:2,side:0,rear:0,extra:0};
 const definitions=[
  ['Alt dolap',60,60,86,{...common,...slab}],
  ['Üst dolap',60,35,70,{panel:1.8,doors:2,shelves:2}],
  ['Boy dolabı',60,60,210,{...common,shelves:4}],
  ['Köşe dolabı',90,90,86,{panel:1.8,arm:60,right:0,...slab}],
  ['Evye dolabı',80,60,86,{...common,shelves:0,...slab,bowlW:48,bowlD:36,bowlX:40,bowlY:26,bowlH:18}],
  ['Mutfak adası',120,80,90,{...common,drawers:1,...slab,side:2,rear:2}]
 ];
 const body=(key,p)=>p.height-(key==='island'?p.top:0);
 const extent=(key,p)=>Math.max(p.height,body(key,p)+(p.top||0)+(key==='sink'?27:0));
 function carcass(p,h,add,check){
   const {width:w,depth:d,panel:t,plinth:b=0,doors:n,drawers:m=0,shelves:s}=p;
   check([n,m,s].every(v=>Number.isInteger(v)&&v>=0&&v<=12)&&n+m>0&&w>=20&&d>=18&&
     t>=.5&&t<=5&&w>2*t+6&&d>3*t+5&&h>b+2*t+8&&w/Math.max(n,1)>=10&&
     (h-b-2*t)/(s+1)>t+3&&(h-b)/(m+(n?1:0))>=8);
   if(b)add('Baza','wood',1,5,0,w-2,d-5,b,.3);
   for(const x of [0,w-t])add('Yan panel','oak',x,t,b,t,d-t,h-b,.35);
   add('Arka','wood',t,d-t,b,w-2*t,t,h-b);
   add('Taban','oak',t,t,b,w-2*t,d-2*t,t);
   if(!p.top)add('Üst panel','oak',t,t,h-t,w-2*t,d-2*t,t);
   for(let i=1;i<=s;i++)add('Raf','linen',t,t,b+t+i*(h-b-2*t)/(s+1),w-2*t,d-2*t,t);
   const step=(h-b)/(m+(n?2:0)),dh=h-b-m*step;
   function front(name,x,z,width,height,color){
     add(name,color,x+.18,0,z+.18,width-.36,t,height-.36,.45);
     const grip=Math.min(width*.5,14);
     add('Kulp','metal',x+(width-grip)/2,-1.5,z+height-4,grip,1.5,1.4,.55);
   }
   for(let i=0;i<n;i++)front('Kapak',i*w/n,b,w/n,dh,p.bowlW?'fabric':'linen');
   for(let i=0;i<m;i++)front('Çekmece',0,b+dh+i*step,w,step,i?'oak':'clay');
 }
 function corner(p,h,add,check){
   const {width:w,depth:d,arm:a,panel:t,right:r}=p;
   check([0,1].includes(r)&&t<=5&&a>=25&&w>=a+12&&d>=a+12&&h>=30);
   const put=(name,c,x,y,z,b,l,k)=>add(name,c,r?w-x-b:x,y,z,b,l,k,.3);
   for(const [x,y,b,l] of [[0,d-a,w,a],[0,0,a,d-a]]){
     put('Baza','wood',x,y+3,0,b,l-3,9);
     put('Taban','oak',x,y,9,b,l,t);
     put('Arka','oak',x,y+l-t,9+t,b,t,h-9-t);
   }
   put('Yan','oak',0,0,9+t,t,d-t,h-9-t);
   put('Yan','oak',w-t,d-a,9+t,t,a-t,h-9-t);
   put('Kapak','fabric',a,d-a,9+t,w-a-t,t,h-10-t);
   put('Kapak','fabric',a-t,0,9+t,t,d-a,h-10-t);
   put('Kulp','metal',a+3,d-a-1.5,h-6,6,1.5,1.5);
   put('Kulp','metal',a,2,h-6,1.5,6,1.5);
 }
 function basin(p,h,add,check){
   const {bowlW:w,bowlD:d,bowlH:b,bowlX:x,bowlY:y,panel:t}=p;
   const l=x-w/2,f=y-d/2,k=h+p.top;
   check(p.top>=.5&&w>=12&&d>=12&&b>=5&&l>t&&l+w<p.width-t&&f>t&&f+d+7<p.depth-t&&
     h-b>p.plinth+t&&!p.shelves&&!p.drawers,'Hazne ve musluk için dolap içinde boşluk bırakın.');
   const metal=(name,...args)=>add(name,'metal',...args,.22);
   metal('Hazne',l,f,k-b,w,d,.6);
   for(const a of [l,l+w-.6])metal('Hazne kenarı',a,f,k-b+.6,.6,d,b-.6);
   for(const a of [f,f+d-.6])metal('Hazne kenarı',l+.6,a,k-b+.6,w-1.2,.6,b-.6);
   metal('Musluk',x-1.5,f+d+2,k,3,3,25);
   metal('Musluk kolu',x-1.5,f+d-12,k+25,3,17,2);
   metal('Musluk ucu',x-1.5,f+d-12,k+20,3,2,5);
 }
 function counter(p,z,add,check){
   if(!p.top)return;
   const {front,side,rear,width:w,depth:d,extra}=p;
   check(p.top<=15&&Math.max(front,side,rear,extra)<=40);
   const rect=(x,y,b,l)=>add('Tezgâh','oak',x,y,z,b,l,p.top);
   const low=-front-extra,hi=d+rear;
   if(p.arm){
     check(p.arm>front+extra+side&&d-p.arm+low>side);
     rect(p.right?-side:0,d-p.arm+low,w+side,p.arm+rear-low);
     rect(p.right?w-p.arm+low:0,-side,p.arm-low,d-p.arm+low+side);
   }else if(p.bowlW){
     const x=p.bowlX-p.bowlW/2,y=p.bowlY-p.bowlD/2;
     rect(-side,low,x+side,hi-low);rect(x+p.bowlW,low,w+side-x-p.bowlW,hi-low);
     rect(x,low,p.bowlW,y-low);rect(x,y+p.bowlD,p.bowlW,hi-y-p.bowlD);
   }else rect(-side,low,w+2*side,hi-low);
 }
 keys.forEach((key,i)=>{
   const [title,width,depth,height,params]=definitions[i];
   F.register(key,title,{width,depth,height,...params},(p,add,check)=>{
     const h=body(key,p);
     check(h>=20&&p.width<=600&&p.depth<=600&&p.height<=500);
     if(key==='corner')corner(p,h,add,check);else carcass(p,h,add,check);
     if(key==='sink')basin(p,h,add,check);
     counter(p,h,add,check);
   },{},{kitchen:true,mount:key==='upperUnit'?145:0,extent:p=>extent(key,p),
     zero:['doors','drawers','shelves','plinth','right','front','side','rear','extra','top']});
 });
 // Disjoint cabinet legs and individual countertop strips, including the cutout.
 function volumes(a){
   const p=a.params,w=p.width,d=p.depth,point=F.pose(a),h=body(a.family,p);
   const rect=(x,y,b,l,z,t)=>({bottom:a.z+z,top:a.z+z+t,outline:[[x,y],[x+b,y],[x+b,y+l],[x,y+l]].map(([u,v])=>point(u-w/2,v-d/2).slice(0,2))});
   const result=p.arm?[rect(0,d-p.arm,w,p.arm,0,h),rect(p.right?w-p.arm:0,0,p.arm,d-p.arm,0,h)]:[rect(0,0,w,d,0,h)];
   for(const part of F.parts(a))if(part.name==='Tezgâh'||part.name.startsWith('Musluk'))
     result.push(rect(part.x+w/2,part.y+d/2,part.w,part.d,part.z,part.h));
   return result;
 }
 return {keys,is,body,volumes};
})(typeof module==='undefined'?Furniture:require('./furniture.js'));
if(typeof module!=='undefined')module.exports=Kitchen;
