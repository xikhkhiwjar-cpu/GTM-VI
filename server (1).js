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
const bc=(R,o)=>{for(const p of R.ps.values())tx(p.ws,o)};
const board=R=>[...R.ps.values()].sort((a,b)=>b.s-a.s).map(p=>[p.n,p.s,p.d?1:0]);
const lobby=R=>{for(const p of R.ps.values())tx(p.ws,{t:'lobby',room:R.id,names:[...R.ps.values()].map(x=>x.n),host:p===R.host,you:p.n})};
const drop=R=>{if(rooms[R.id]===R)delete rooms[R.id]};
function next(R){
 if(++R.i>=TOTAL||[...R.ps.values()].every(p=>p.d)){R.on=false;bc(R,{t:'end',b:board(R)});drop(R);return}
 R.q=R.qs[R.i];R.t0=Date.now();R.open=true;
 for(const p of R.ps.values())p.a=p.d?-1:null;
 bc(R,{t:'q',n:R.i+1,total:TOTAL,text:R.q.text,ch:R.q.ch,now:R.t0});
 R.tm=setTimeout(()=>close(R),LIM+700)}
function close(R){
 if(!R.open)return;R.open=false;clearTimeout(R.tm);
 for(const p of R.ps.values())if(p.a===null){p.k++;if(p.k>=3)p.d=1;tx(p.ws,{t:'res',ok:false,to:true,gain:0,total:p.s,k:p.k,dead:p.d})}
 bc(R,{t:'rev',c:R.q.ans,b:board(R)});
 setTimeout(()=>next(R),5500)}
wss.on('connection',ws=>{let R,P;
 ws.on('message',d=>{let m;try{m=JSON.parse(d)}catch{return}
  if(m.t=='join'&&!R){
   const id=String(m.room||'MAIN').slice(0,12).toUpperCase(),X=rooms[id]||(rooms[id]={id,ps:new Map(),i:-1,on:false});
   if(X.on||X.ps.size>=MAX)return tx(ws,{t:'err',m:X.on?'เกมในห้องนี้เริ่มไปแล้ว':'ห้องเต็ม (40 คน)'});
   R=X;const n=String(m.name||'Player').slice(0,14),names=[...R.ps.values()].map(p=>p.n);let k=n,c=1;
   while(names.includes(k))k=n+(++c);
   P={ws,n:k,s:0,a:null,k:0,d:0};R.ps.set(ws,P);R.host=R.host||P;lobby(R)}
  else if(m.t=='start'&&R&&P===R.host&&!R.on){R.on=true;R.qs=Array.from({length:TOTAL},(_,i)=>makeQ(i));next(R)}
  else if(m.t=='ans'&&R&&R.open&&P.a===null&&Number.isInteger(m.i)){
   P.a=m.i;const ms=Date.now()-R.t0,ok=m.i==R.q.ans&&ms<=LIM+500;
   const gain=ok?1600-100*Math.min(15,Math.max(1,Math.ceil(ms/1000))):0;P.s+=gain;if(!ok){P.k++;if(P.k>=3)P.d=1}
   tx(ws,{t:'res',ok,gain,total:P.s,k:P.k,dead:P.d});
   if([...R.ps.values()].every(p=>p.a!==null))setTimeout(()=>close(R),1200)}});
 ws.on('close',()=>{if(!R||!P)return;R.ps.delete(ws);
  if(!R.ps.size){clearTimeout(R.tm);drop(R);return}
  if(R.host===P)R.host=R.ps.values().next().value;
  if(!R.on)lobby(R);else if(R.open&&[...R.ps.values()].every(p=>p.a!==null))close(R)})});
srv.listen(process.env.PORT||3000);
