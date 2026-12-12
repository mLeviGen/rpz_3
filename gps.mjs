const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const valid=(v)=>typeof v==="number"&&Number.isFinite(v);
export function measurement(raw) {
 if(typeof raw!=="object"||raw===null||typeof raw.id!=="string"||!raw.id||!["x","y","sentAt","receivedAt"].every(k=>valid(raw[k]))) return null;
 const r=300*(raw.receivedAt-raw.sentAt);
 return Number.isFinite(r)&&r>=0 ? {id:raw.id,x:raw.x,y:raw.y,t:raw.receivedAt,r}:null;
}
export function collect(cache,raw,limit=1000) {
 const m=measurement(raw); if(!m)return {reason:"Некоректний пакет"};
 const before=cache.get(m.id); if(before&&before.t>=m.t)return {reason:"Застарілий пакет"};
 cache.set(m.id,m);
 const sorted=[...cache.values()].sort((a,b)=>b.t-a.t);
 for(const s of sorted) if(sorted[0].t-s.t>2000) cache.delete(s.id);
 const rows=sorted.slice(0,3);
 if(rows.length!==3)return {reason:"Очікуємо три супутники"};
 const spread=rows[0].t-rows[2].t;
 return spread<=limit?{rows,spread}:{reason:"Надто великий розкид часу",spread};
}
export function analytical([a,b,c]) {
 const d=b.x-a.x,e=b.y-a.y,f=c.x-a.x,g=c.y-a.y;
 const det=d*g-e*f;
 if(Math.abs(det)<=1e-8*Math.hypot(d,e)*Math.hypot(f,g))return null;
 const u=(a.r*a.r-b.r*b.r+d*d+e*e)/2;
 const v=(a.r*a.r-c.r*c.r+f*f+g*g)/2;
 return {x:a.x+(u*g-e*v)/det,y:a.y+(d*v-u*f)/det};
}
export function loss(p,rows){return rows.reduce((a,s)=>a+(dist(p,s)-s.r)**2,0)}
export function numerical(rows,start) {
 if(!start)return null;
 let p={...start}, v=loss(p,rows), lambda=1e-3;
 for(let i=0;i<80;i++){
  let a=lambda,b=0,c=lambda,u=0,w=0;
  for(const s of rows){
   const dx=p.x-s.x,dy=p.y-s.y,d=Math.max(1e-10,Math.hypot(dx,dy));
   const x=dx/d,y=dy/d,r=d-s.r;
   a+=x*x;b+=x*y;c+=y*y;u+=x*r;w+=y*r;
  }
  const det=a*c-b*b,dx=(-c*u+b*w)/det,dy=(b*u-a*w)/det;
  if(Math.hypot(dx,dy)<1e-9)break;
  const q={x:p.x+dx,y:p.y+dy}, nv=loss(q,rows);
  if(nv<v){p=q;v=nv;lambda=Math.max(lambda/3,1e-9)}
  else lambda*=5;
 }
 return p;
}
export function frame(cache,raw,limit,last) {
 const packet=collect(cache,raw,limit);
 if(!packet.rows)return packet;
 const exact=analytical(packet.rows);
 return {...packet,exact,best:numerical(packet.rows,exact||last),reason:exact?"Оцінку оновлено":"Вироджена геометрія: аналітична оцінка недоступна"};
}
export function graph(data,trail=[]) {
 const p=(v)=>[55+v.x*5,555-v.y*5], lines=[];
 lines.push('<svg xmlns="http://www.w3.org/2000/svg" width="650" height="620" viewBox="0 0 650 620" role="img" aria-label="Графік оцінок GPS">','<rect width="650" height="620" fill="#f3f6fc"/>','<text x="55" y="27" fill="#172944" font-size="18" font-family="Arial">Навчальна трилатерація GPS</text>');
 for(let i=0;i<=100;i+=10){
  const [x,y]=p({x:i,y:i});
  lines.push(`<path d="M${x} 55V555 M55 ${y}H555" stroke="#cfdae9"/><text x="${x}" y="576" text-anchor="middle" fill="#172944" font-size="12">${i}</text><text x="45" y="${y+4}" text-anchor="end" fill="#172944" font-size="12">${i}</text>`);
 }
 lines.push('<rect x="55" y="55" width="500" height="500" fill="none" stroke="#172944"/>','<text x="565" y="575" fill="#172944">X, км</text><text x="8" y="48" fill="#172944">Y, км</text>');
 (data?.rows||[]).forEach((v,i)=>{const [x,y]=p(v);lines.push(`<circle cx="${x}" cy="${y}" r="6" fill="#255da6"/><text x="${x+9}" y="${y-8}" fill="#173763" font-size="14">S${i+1}</text>`)});
 for(const {exact,best,alpha} of trail){
  for(const [v,color] of [[exact,"#cf3d26"],[best,"#077a5d"]]){
   if(!v || v.x<0 || v.x>100 || v.y<0 || v.y>100) continue;
   const [x,y]=p(v);
   lines.push(`<circle class="trail" cx="${x}" cy="${y}" r="3" fill="${color}" opacity="${.6*alpha}"/>`);
  }
 }
 if(data?.exact){const [x,y]=p(data.exact);lines.push(`<circle cx="${x}" cy="${y}" r="11" fill="none" stroke="#cf3d26" stroke-width="3"/>`)}
 if(data?.best){const [x,y]=p(data.best);lines.push(`<path d="M${x-6} ${y}h12m-6 -6v12" fill="none" stroke="#077a5d" stroke-width="3"/>`)}
 lines.push('<text x="55" y="606" fill="#255da6">● Супутники</text><text x="185" y="606" fill="#cf3d26">○ Аналітична оцінка</text><text x="365" y="606" fill="#077a5d">+ Чисельна оцінка</text></svg>');return lines.join("");
}