import {frame,graph} from "./gps.mjs";
const $=id=>document.getElementById(id);
const trailLife=5000, interval=180;
let socket,last,started,sampleAt,previous,displayed,cache=new Map(),history=[],n=0,sums=[0,0],maxima=[0,0];
const say=s=>{$("status").textContent=s};
const f=p=>p?`(${p.x.toFixed(3)}, ${p.y.toFixed(3)}) км`:"недоступно";
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)*1000;
let printAt=0, rendered;
function paint(now) {
 if(now-printAt<100)return;
 printAt=now;
 const hadTrail=history.length>0;
 history=history.filter(p=>now-p.at<trailLife);
 if(rendered===displayed && !hadTrail) return;
 rendered=displayed;
 const trail=history.map(p=>({...p,alpha:Math.max(0,1-(now-p.at)/trailLife)}));
 $("graph").innerHTML=graph(displayed,trail);
}
function tick(now){paint(now);requestAnimationFrame(tick)}
function stop(){
 if(socket){socket.onclose=socket.onerror=socket.onmessage=null;socket.close();socket=null}
 cache.clear();last=null;displayed=null;history=[];previous=null;sampleAt=-Infinity;
 started=null;n=0;sums=[0,0];maxima=[0,0];
 $("values").textContent="";$("stats").textContent="";delete $("stats").dataset.metrics;
 $("graph").innerHTML=graph(null)
}
function receive(raw){
 const limit=Math.max(1,Math.min(2000,Number($("limit").value)||1000)),r=frame(cache,raw,limit,last);
 say("Емулятор: "+r.reason+(r.spread!==undefined?" ("+r.spread.toFixed(1)+" мс)":""));
 if(!r.rows)return;
 if(r.best)last=r.best;
 displayed=r;
 $("values").textContent="Аналітична: "+f(r.exact)+"; чисельна: "+f(r.best);
 if(!r.exact||!r.best){previous=null;return}
 const now=performance.now(),pair=[r.exact,r.best];
 started??=now;
 if(previous){
  n++;
  pair.forEach((v,i)=>{const d=gap(v,previous[i]);sums[i]+=d*d;maxima[i]=Math.max(maxima[i],d)});
 }
 previous=pair;
 if(now-sampleAt>=interval){history.push({exact:r.exact,best:r.best,at:now});sampleAt=now}
 if(n){
  const rms=sums.map(s=>Math.sqrt(s/n)),elapsed=(now-started)/1000;
  $("stats").dataset.metrics=JSON.stringify({elapsed,n,rms,maxima,spreadMs:r.spread,analytical:r.exact,numerical:r.best});
  $("stats").textContent=`Сусідні оцінки (${n} пар, ${Math.floor(elapsed)} с): СКВ стрибка ${rms[0].toFixed(1)} м / ${rms[1].toFixed(1)} м; максимум ${maxima[0].toFixed(1)} м / ${maxima[1].toFixed(1)} м (аналітичний / чисельний).`;
 }
}
function connect(){
 stop();say("Підключення…");
 const ws=socket=new WebSocket("ws://localhost:21701");
 ws.onopen=()=>say("Підключено: очікуємо вимірювання");
 ws.onmessage=e=>{try{receive(JSON.parse(e.data))}catch{say("Емулятор: повідомлення не є коректним JSON")}};
 ws.onclose=()=>{if(socket===ws){socket=null;say("Емулятор недоступний. Запустіть Docker-контейнер і натисніть «Підключити емулятор».")}};
}
$("connect").onclick=connect;
$("stop").onclick=()=>{stop();say("Зупинено")};
requestAnimationFrame(tick);
connect();
