(function(F){
  const count=(n,max)=>Number.isInteger(n)&&n>0&&n<=max;
  function legs(add,w,d,h,t,inset=0){
    for(const x of [inset,w-inset-t])for(const y of [inset,d-inset-t])
      add('Ayak','wood',x,y,0,t,t,h,1);
  }
  F.register('table','Masa',{width:110,depth:60,height:75,top:3,leg:5},(p,add,ok)=>{
    const {width:w,depth:d,height:h,top:t,leg:l}=p;
    ok(Math.min(w,d)>2*l+10&&h>t+5);
    legs(add,w,d,h-t,l,3);
    add('Tabla','oak',0,0,h-t,w,d,t,1.5);
  },{dining:{width:150,depth:85},coffee:{width:85,depth:50,height:42}});
  F.register('chair','Sandalye',{width:44,depth:46,height:88,seat:45,back:34,leg:4},(p,add,ok)=>{
    const {width:w,depth:d,height:h,seat:s,back:b,leg:l}=p;
    ok(Math.min(w,d)>2*l+6&&s>9&&h-s>=b&&b>=5);
    legs(add,w,d,s-6,l,1);
    add('Oturak','clay',0,0,s-6,w,d,6,3);
    for(const x of [1,w-l-1])add('Dikme','wood',x,d-l,s,l,l,h-s,1);
    add('Sırt','oak',0,d-l-1,h-b,w,l,b,2);
  });
  F.register('bed','Yatak',{width:140,depth:200,height:100,base:30,head:80,headDepth:6,mattress:22},(p,add,ok)=>{
    const {width:w,depth:d,height:h,base:b,head:a,headDepth:t,mattress:m}=p;
    ok(w>=55&&d-t>=80&&b>10&&a<=h&&h-a<=b&&h>b+m+8&&m>=5);
    legs(add,w,d,8,6,6);
    add('Karyola','wood',0,0,8,w,d-t,b-8,2);
    add('Başlık','fabric',0,d-t,h-a,w,t,a,3);
    add('Yatak','linen',2,1,b,w-4,d-t-1,m-3,5);
    add('Örtü','fabric',1,0,b+m-3,w-2,(d-t)*.68,4,2);
    add('Şal','clay',1,10,b+m+1,w-2,23,1.5,.7);
    const n=w>=115?2:1;
    for(let i=0;i<n;i++)add('Yastık','linen',i*w/n+6,(d-t)*.73,b+m-3,w/n-12,(d-t)*.23,10,5);
  });
  F.register('sofa','Koltuk',{width:185,depth:85,height:86,seat:44,seatDepth:59,arm:13,back:54,seats:3},(p,add,ok)=>{
    const {width:w,depth:d,height:h,seat:s,seatDepth:t,arm:a,back:b,seats:n}=p;
    ok(count(n,3)&&(w-2*a)/n>=28&&d-t>=6&&t>18&&s>22&&h>s+10&&b<=h-6&&h-b<=s);
    legs(add,w,d,7,5,4);
    add('Gövde','fabric',0,0,7,w,d,s-19,3);
    for(const x of [0,w-a])add('Kol','fabric',x,0,s-12,a,d,12+(h-s)*.45,5);
    const span=(w-2*a)/n;
    for(let i=0;i<n;i++){
      const x=a+i*span+.5;
      add('Minder','fabric',x,0,s-12,span-1,t,12,5);
      add('Sırt','fabric',x,t,h-b,span-1,d-t,b,6);
    }
    add('Kırlent','clay',a+2,t-11,s,22,10,Math.min(26,h-s),5);
  },{single:{width:85,seats:1},double:{width:140,seats:2}});
  F.register('wardrobe','Gardırop',{width:120,depth:60,height:210,doors:3,panel:2,plinth:9},(p,add,ok)=>{
    const {width:w,depth:d,height:h,doors:n,panel:t,plinth:b}=p;
    ok(count(n,12)&&w/n>11&&w>2*t+6&&d>2*t+6&&h>b+2*t+18&&b>1);
    add('Baza','wood',2,4,0,w-4,d-5,b);
    const base=t+3;
    for(const x of [0,w-t])add('Yan','oak',x,base,b,t,d-base,h-b);
    for(const z of [b,h-t])add('Gövde','oak',t,base,z,w-2*t,d-base,t);
    add('Arka','wood',t,d-t,b+t,w-2*t,t,h-b-2*t);
    for(let i=0;i<n;i++){
      add('Kapak',i%2?'oak':'linen',i*w/n+.3,3,b,w/n-.6,t,h-b,1);
      add('Kulp','metal',i*w/n+(i%2?3:w/n-5),0,(h+b)/2-8,2,3,16,1);
    }
  });
  F.register('bookcase','Kitaplık',{width:85,depth:32,height:180,shelves:5,shelf:2,side:3},(p,add,ok)=>{
    const {width:w,depth:d,height:h,shelves:n,shelf:t,side:l}=p;
    ok(count(n,24)&&w>2*l+4&&d>4&&h>(n+2)*t+(n+1)*3);
    for(const x of [0,w-l])add('Yan','wood',x,0,0,l,d,h,1);
    add('Arka','oak',l,d-1,0,w-2*l,1,h);
    for(let i=0;i<=n+1;i++)add('Raf','oak',l,0,i*(h-t)/(n+1),w-2*l,d-1,t,.6);
  });
})(typeof module==='undefined'?Furniture:require('./furniture.js'));
