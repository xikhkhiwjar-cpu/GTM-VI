const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws');
const page=fs.readFileSync(path.join(__dirname,'index.html'));
const srv=http.createServer((q,r)=>{r.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});r.end(page)});
const wss=new WebSocketServer({server:srv}),rooms={},MAX=40,TOTAL=10,LIM=15000;
const ri=(a,b)=>Math.floor(Math.random()*(b-a+1))+a,pm=()=>ri(0,1)?1:-1;
const tx=(w,o)=>w.readyState===1&&w.send(JSON.stringify(o));
const ts=(a,b)=>`(${a==1?'':a}x ${b<0?'-':'+'} ${Math.abs(b)})`;
const key=g=>[ts(g[0],g[1]),ts(g[2],g[3])].sort().join('');
const ex=g=>[g[0]*g[2],g[0]*g[3]+g[2]*g[1],g[1]*g[3]];
function poly(a,b,c){const t=(v,s)=>v?` ${v<0?'-':'+'} ${Math.abs(v)==1&&s?'':Math.abs(v)}${s}`:'';return(a==1?'':a)+'x²'+t(b,'x')+t(c,'')}
function makeQ(i){
 const nz=m=>{let v=0;while(!v)v=ri(-m,m);return v};
 let f;
 if(i<5)f=[1,nz(9),1,nz(9)];
 else if(i<7){const k=ri(2,9);f=[1,k,1,-k]}
 else f=[2,nz(5),1,nz(5)];
 const seen=new Set([key(f)]),opts=[f];
 for(let n=0;opts.length<4&&n<300;n++){
  const g=f.slice(),r=ri(0,3);
  if(r==0)g[1]=-g[1];else if(r==1)g[3]=-g[3];else if(r==2)g[1]+=pm()*ri(1,3);else g[3]+=pm()*ri(1,3);
  if(!g[1]||!g[3]||ex(g).join()==ex(f).join()||seen.has(key(g)))continue;
  seen.add(key(g));opts.push(g)}
 const ch=opts.map((g,j)=>({s:key(g),c:!j})).sort(()=>Math.random()-.5);
 return{text:poly(...ex(f)),ch:ch.map(x=>x.s),ans:ch.findIndex(x=>x.c)}}
const all=R=>[...R.ps.values(),...R.sp];
const bc=(R,o)=>{for(const p of all(R))tx(p.ws,o)};
const board=R=>[...R.ps.values()].sort((a,b)=>a.dm&&b.dm?a.dm-b.dm:(b.dm?1:0)-(a.dm?1:0)||b.s-a.s).map(p=>[p.n,p.s,p.d?1:0,p.dm?1:0]);
const push=R=>{const b=board(R);for(const p of all(R))if(p.spec||p.d)tx(p.ws,{t:'bd',b})};
const fd=(R,m)=>{for(const p of all(R))if(p.spec||p.d)tx(p.ws,{t:'ev',m})};
const lobby=R=>{const names=[...R.ps.values()].map(x=>x.n);for(const p of all(R))tx(p.ws,{t:'lobby',room:R.id,names,host:p===R.host,you:p.n,spec:p.spec?1:0,sc:R.sp.size})};
const sendQ=(R,w)=>tx(w,{t:'q',n:R.i+1,total:TOTAL,text:R.q.text,ch:R.q.ch,now:R.t0,at:Date.now()});
const drop=R=>{if(rooms[R.id]===R)delete rooms[R.id]};
function next(R){
 if(++R.i>=TOTAL||[...R.ps.values()].every(p=>p.d)){R.on=false;bc(R,{t:'end',b:board(R)});drop(R);return}
 R.q=R.qs[R.i];R.t0=Date.now();R.open=true;
 for(const p of R.ps.values()){p.a=p.d?-1:null;p.cl=p.gn=p.ex=0}
 for(const p of all(R))sendQ(R,p.ws);
 R.tm=setTimeout(()=>tick(R),LIM+700)}
function tick(R){if(!R.open)return;const end=R.t0+LIM+5700;if([...R.ps.values()].some(p=>p.a===null&&p.ex)&&Date.now()<end)R.tm=setTimeout(()=>tick(R),end-Date.now());else close(R)}
function close(R){
 if(!R.open)return;R.open=false;clearTimeout(R.tm);
 for(const p of R.ps.values())if(p.a===null){p.sk=0;
  if(p.cl)tx(p.ws,{t:'res',ok:false,to:true,gain:0,total:p.s,k:p.k,dead:0,sv:1,sk:0});
  else{p.k++;if(p.k>=3)p.d=1;tx(p.ws,{t:'res',ok:false,to:true,gain:0,total:p.s,k:p.k,dead:p.d,sk:0});
   fd(R,p.n+(p.d?' หมดเวลา ถูกจับครบ 3 ครั้ง ตกรอบ':' หมดเวลา ถูกจับครั้งที่ '+p.k+' / 3'))}}
 bc(R,{t:'rev',c:R.q.ans,b:board(R)});
 setTimeout(()=>next(R),5500)}
wss.on('connection',ws=>{let R,P;
 ws.on('message',d=>{let m;try{m=JSON.parse(d)}catch{return}
  if(P&&P.spec&&!(m.t=='start'&&P===R.host))return;
  if(m.t=='join'&&!R){
   const id=String(m.room||'MAIN').slice(0,12).toUpperCase(),X=rooms[id];
   if(m.spec){
    R=X||(rooms[id]={id,ps:new Map(),sp:new Set(),i:-1,on:false,dmc:0});
    P={ws,n:'',spec:1};R.sp.add(P);R.host=R.host||P;lobby(R);
    if(R.on&&R.q){sendQ(R,ws);tx(ws,{t:'bd',b:board(R)})}
    return}
   const Y=X||(rooms[id]={id,ps:new Map(),sp:new Set(),i:-1,on:false,dmc:0});
   if(Y.on||Y.ps.size>=MAX)return tx(ws,{t:'err',m:Y.on?'เกมในห้องนี้เริ่มไปแล้ว (เข้าได้เฉพาะโหมดผู้ชม)':'ห้องเต็ม (40 คน)'});
   R=Y;const n=String(m.name||'Player').slice(0,14),names=[...R.ps.values()].map(p=>p.n);let k=n,c=1;
   while(names.includes(k))k=n+(++c);
   P={ws,n:k,s:0,a:null,k:0,d:0,dm:0,sk:0,pw:{cl:1,gn:1,hg:1},cl:0,gn:0,ex:0};R.ps.set(ws,P);R.host=R.host||P;lobby(R)}
  else if(m.t=='start'&&R&&P===R.host&&!R.on){if(!R.ps.size)return tx(ws,{t:'msg',m:'ยังไม่มีผู้เล่นในห้อง รอให้ผู้เล่นเข้าก่อน'});R.on=true;R.qs=Array.from({length:TOTAL},(_,i)=>makeQ(i));next(R)}
  else if(m.t=='dm'&&R&&R.on&&P.d&&!P.dm){P.dm=++R.dmc;tx(ws,{t:'dmok'});bc(R,{t:'ev',m:P.n+' ใช้ Dark Magic'});push(R)}
  else if(m.t=='pw'&&R&&R.open&&P.a===null&&!P.d&&['cl','gn','hg'].includes(m.k)&&P.pw[m.k]&&Date.now()-R.t0<=LIM+500+P.ex){
   const f=m.k=='hg'?'ex':m.k;if(P[f])return;P.pw[m.k]=0;P[f]=m.k=='hg'?5000:1;tx(ws,{t:'pwok',k:m.k})}
  else if(m.t=='ans'&&R&&R.open&&P.a===null&&Number.isInteger(m.i)){
   P.a=m.i;const ms=Date.now()-R.t0,ok=m.i==R.q.ans&&ms<=LIM+500+P.ex;
   let gain=ok?1600-100*Math.min(15,Math.max(1,Math.ceil(ms/1000))):0;if(ok&&P.gn)gain*=2;P.s+=gain;
   let sv=0,steal=0,from='';
   if(ok){P.sk++;if(P.sk>=4){const v=[...R.ps.values()].filter(p=>p!==P&&p.s>0&&!p.dm).sort((a,b)=>b.s-a.s)[0];
    if(v){steal=Math.min(500,v.s);v.s-=steal;P.s+=steal;P.sk=0;from=v.n;tx(v.ws,{t:'robbed',from:P.n,amt:steal,total:v.s});fd(R,P.n+' ขโมยเงิน '+from+' $'+steal)}}}
   else{P.sk=0;if(P.cl)sv=1;else{P.k++;if(P.k>=3)P.d=1;fd(R,P.n+(P.d?' ถูกจับครบ 3 ครั้ง ตกรอบ':' ถูกจับครั้งที่ '+P.k+' / 3'))}}
   tx(ws,{t:'res',ok,gain,total:P.s,k:P.k,dead:P.d,sv,sk:P.sk,steal,from,gn:P.gn});push(R);
   if([...R.ps.values()].every(p=>p.a!==null))setTimeout(()=>close(R),1200)}});
 ws.on('close',()=>{if(!R||!P)return;
  const nh=()=>R.ps.values().next().value||R.sp.values().next().value;
  if(P.spec){R.sp.delete(P);if(!R.ps.size&&!R.sp.size){clearTimeout(R.tm);drop(R);return}if(R.host===P)R.host=nh();if(!R.on)lobby(R);return}
  R.ps.delete(ws);
  if(R.host===P)R.host=nh();
  if(!R.ps.size){if(!R.sp.size){clearTimeout(R.tm);drop(R);return}if(R.on&&R.open)close(R);else if(!R.on)lobby(R);return}
  if(!R.on)lobby(R);else if(R.open&&[...R.ps.values()].every(p=>p.a!==null))close(R)})});
srv.listen(process.env.PORT||3000);
