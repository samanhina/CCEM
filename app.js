{
const $=id=>document.getElementById(id);
const DIRS=["С","ССВ","СВ","ВСВ","В","ВЮВ","ЮВ","ЮЮВ","Ю","ЮЮЗ","ЮЗ","ЗЮЗ","З","ЗСЗ","СЗ","ССЗ"];
const dirName=a=>DIRS[Math.round(((a%360)+360)%360/22.5)%16];
const hh=h=>String(Math.floor(((h%24)+24)%24)).padStart(2,"0")+":00";
const CATS=[[9,"Хорошо","#6f9a76"],[35.4,"Умеренно","#d8b45e"],[55.4,"Вредно для чувствительных","#d08646"],[125.4,"Вредно","#b8453a"],[225.4,"Очень вредно","#7a3058"],[1e9,"Опасно","#3e1832"]];
const cat=v=>CATS.find(c=>v<=c[0]);
const TYPES={tpp:{q:15,l:"ТЭЦ",r:1},plant:{q:6,l:"Завод",r:0},chem:{q:10,l:"Химзавод",r:0},burn:{q:2.5,l:"Сжигание мусора",r:0}};
const EFF=["","низкая","средняя","высокая"];
const RM=matchMedia("(prefers-reduced-motion: reduce)").matches;

fetch("data.json").then(r=>r.json()).then(start).catch(e=>{console.error(e);$("busy").textContent="Не удалось загрузить данные карты";$("busy").classList.add("on")});

function start(G){
const NX=G.NX,NY=G.NY,N=NX*NY,DX=G.DX,DT=120,SPH=30,[CX,CY]=G.ctr,[L0,L1,A0,A1]=G.b;
const kx=Math.cos((A0+A1)/2*Math.PI/180)*111.32,ky=110.57;
const toLL=(x,y)=>[A1-y*DX/1000/ky,L0+x*DX/1000/kx];
const toXY=ll=>[(ll.lng-L0)*kx/(DX/1000),(A1-ll.lat)*ky/(DX/1000)];
const D=G.d.map(c=>[c.n,c.c[0],c.c[1]]);
const PRIV=new Set(D.map((d,i)=>["Сергели","Бектемир","Учтепа","Алмазар","Чиланзар","Яшнабад"].includes(d[0])?i:-1));
const dist=new Int8Array(N),pw=new Float32Array(N),road=new Float32Array(N);let PWS=0;
for(let k=0;k<N;k++){const ch=G.grid.charCodeAt(k);dist[k]=ch===46?-1:ch-97;const v=G.rw.charCodeAt(k)-48;if(v>0)road[k]=v/9*.26;
  if(dist[k]>=0){const i=k%NX,j=(k/NX)|0;pw[k]=1+.8*Math.exp(-((i-CX)**2+(j-CY)**2)/(2*16**2));PWS+=pw[k]}}
const GL=G.ll,R2=p=>[Math.round(p[0]),Math.round(p[1])];
const DEF_SRC=[["chirchik","chem","Химкомбинат, Чирчик"],["sergeli","plant","Промзона Сергели"],["bekt","plant","Промзона Бектемир"],["east","tpp","ТЭЦ"],["yang","plant","Промзона Янгиюль"]].map(([k,t,n])=>{const[x,y]=R2(GL[k]);return{x,y,t,n}});
DEF_SRC[1].y+=12;DEF_SRC[1].x+=8;DEF_SRC[2].x+=12;DEF_SRC[2].y+=8;
const DEF_NODES=[];DEF_SRC.forEach((s,i)=>{const dx=CX-s.x,dy=CY-s.y,d=Math.hypot(dx,dy);(i===0?[11,30]:[7]).forEach(c=>DEF_NODES.push({x:Math.round(s.x+dx/d*c),y:Math.round(s.y+dy/d*c)}))});

// ---------- state ----------
let P={dir:45,spd:0.8,season:new Date().getMonth()>=3&&new Date().getMonth()<=9?"summer":"winter",breeze:true,dust:false,bg:15,start:new Date().getHours(),thr:15,eff:2,live:true},SRC=DEF_SRC.map(s=>({...s})),NODES=DEF_NODES.map(s=>({...s}));
try{const s=JSON.parse(localStorage.getItem("ccem-gh-v1"));if(s){P={...P,...s.P};SRC=s.SRC||SRC;NODES=s.NODES||NODES}}catch(e){}
const save=()=>{try{localStorage.setItem("ccem-gh-v1",JSON.stringify({P,SRC,NODES}))}catch(e){}};
let mode="probe",view="ccem",chMode="city",probe={x:Math.round(D[2][1])+3,y:Math.round(D[2][2])+4},B=null,C=null,U=null,PLAN=[],EV=[],T=0,playing=false;
let LIVE=null; // {t0:Date of first hour, sp:[], dir:[]}

// ---------- physics ----------
const dayF=h=>Math.max(0,Math.sin(Math.PI*(h-6)/12));
const trafF=h=>.25+.75*(Math.exp(-(((h-8.5)/1.4)**2))+Math.exp(-(((h-18.3)/1.8)**2)))+((h>7&&h<21)?.25:0);
const heatF=h=>.35+.65*(Math.exp(-(((h-7.5)/2)**2))+Math.exp(-(((h-20)/2.5)**2)));
const useLive=()=>P.live&&LIVE;
const startHour=()=>useLive()?LIVE.h0:P.start;
// rel = hours since forecast start (can be negative for warm-up)
function meteo(rel){const h=((startHour()+rel)%24+24)%24,d=dayF(h),w=P.season==="winter",Hn=w?120:250,Hd=w?650:1500,H=Hn+(Hd-Hn)*d;let ue,vn;
  if(useLive()){const i=Math.max(0,Math.min(LIVE.sp.length-1,LIVE.i0+rel)),i0=Math.floor(i),i1=Math.min(LIVE.sp.length-1,i0+1),f=i-i0;
    const u=k=>-LIVE.sp[k]*Math.sin(LIVE.dir[k]*Math.PI/180),v=k=>-LIVE.sp[k]*Math.cos(LIVE.dir[k]*Math.PI/180);
    ue=u(i0)*(1-f)+u(i1)*f;vn=v(i0)*(1-f)+v(i1)*f;const s=Math.hypot(ue,vn);if(s<.3){ue*=.3/(s||1);vn*=.3/(s||1)}}
  else{const sp=P.spd*(.7+.5*d),th=P.dir*Math.PI/180;ue=-sp*Math.sin(th);vn=-sp*Math.cos(th);
    if(P.breeze){const n=(1-d)*.7,b=Math.PI/4;ue=ue*(1-n)-n*1.8*Math.sin(b);vn=vn*(1-n)-n*1.8*Math.cos(b)}}
  return{h,H,ue,vn,ux:ue*DT/DX,uy:-vn*DT/DX,a:(4+4*Math.hypot(ue,vn)+25*d)*DT/DX/DX}}
const nodeMask=n=>{const out=[];for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const x=n.x+dx,y=n.y+dy;if(x<0||y<0||x>=NX||y>=NY)continue;const w=Math.exp(-(dx*dx+dy*dy)/(2*2**2));if(w>.05)out.push([y*NX+x,w])}return out};
function simulate(plan,noInd){
  let c=new Float32Array(N),n=new Float32Array(N);const w=P.season==="winter",dec=Math.exp(-DT/(6*3600)),ob=P.dust&&!noInd?45:0;
  const pts=[];(noInd?[]:SRC).forEach(s=>{const T0=TYPES[s.t],r=T0.r,m=(2*r+1)**2;for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){const x=s.x+dx,y=s.y+dy;if(x>=0&&y>=0&&x<NX&&y<NY)pts.push([y*NX+x,T0.q*(s.t==="tpp"&&w?1.4:1)/m])}});
  const tau=[0,2400,1200,600][P.eff],masks=NODES.map(nodeMask).map(m=>m.map(([k,wt])=>[k,Math.exp(-DT/tau*wt)]));
  const S=[],A=[],E=[],total=30*SPH,warm=6*SPH;
  for(let s=0;s<=total;s++){
    const m=meteo(s/SPH-6),h=m.h,f=DT/(DX*DX*m.H)*1e6,tf=trafF(h),qr=.17*tf*f,qc=.015*tf*f,qh=w?.035*heatF(h)*f:0;
    for(let k=0;k<N;k++){if(road[k])c[k]+=qr*road[k];const d=dist[k];if(d>=0){c[k]+=qc;if(qh)c[k]+=qh*(PRIV.has(d)?2.5:1)}}
    for(const[k,q]of pts)c[k]+=q*f;
    for(let j=0;j<NY;j++)for(let i=0;i<NX;i++){const x=i-m.ux,y=j-m.uy;let v=ob;
      if(x>=0&&y>=0&&x<=NX-1&&y<=NY-1){const i0=x|0,j0=y|0,i1=Math.min(i0+1,NX-1),j1=Math.min(j0+1,NY-1),fx=x-i0,fy=y-j0;v=(c[j0*NX+i0]*(1-fx)+c[j0*NX+i1]*fx)*(1-fy)+(c[j1*NX+i0]*(1-fx)+c[j1*NX+i1]*fx)*fy}
      n[j*NX+i]=v}
    for(let j=0;j<NY;j++)for(let i=0;i<NX;i++){const k=j*NX+i,v=n[k],l=(i>0?n[k-1]:ob)+(i<NX-1?n[k+1]:ob)+(j>0?n[k-NX]:ob)+(j<NY-1?n[k+NX]:ob)-4*v;c[k]=(v+m.a*l)*dec}
    const hi=Math.floor((s-warm)/SPH);
    if(plan&&s>=warm&&hi<24)for(const ni of plan[hi]||[])for(const[k,ff]of masks[ni])c[k]*=ff;
    if(s>=warm&&(s-warm)%SPH===0){S.push(c.slice());const sum=new Float64Array(D.length),cnt=new Float64Array(D.length);let e=0;
      for(let k=0;k<N;k++){const d=dist[k];if(d>=0){sum[d]+=c[k];cnt[d]++;e+=c[k]*pw[k]}}A.push([...sum].map((v,i)=>v/cnt[i]));E.push(e/PWS)}
  }
  return{S,A,E};
}
function decide(base){
  const masks=NODES.map(nodeMask),trig=[],plan=Array.from({length:24},()=>[]);
  for(let h=0;h<24;h++){trig[h]={};const m=meteo(h),dx=m.ue*600/DX,dy=-m.vn*600/DX,S=base.S[h];
    NODES.forEach((nd,ni)=>{let e=0,ws=0;for(const[k,w]of masks[ni]){e+=S[k]*w;ws+=w}e/=ws;if(e<P.thr)return;
      let x=nd.x+.5,y=nd.y+.5,hit=null;for(let st=1;st<=12;st++){x+=dx;y+=dy;const i=Math.floor(x),j=Math.floor(y);if(i<0||j<0||i>=NX||j>=NY)break;const d=dist[j*NX+i];if(d>=0){hit={d,min:st*10};break}}
      if(hit){trig[h][ni]={e,...hit};plan[h].push(ni);if(h>0&&!plan[h-1].includes(ni))plan[h-1].push(ni)}})}
  const ev=[];NODES.forEach((nd,ni)=>{for(let h=0;h<24;h++){if(plan[h].includes(ni)&&!(h>0&&plan[h-1].includes(ni))){const t=trig[h][ni]||trig[h+1]?.[ni];if(!t)continue;let e=h;while(e<24&&plan[e].includes(ni))e++;
    ev.push({h,txt:`Узел У-${ni+1} ${trig[h][ni]?"включён":"включён заранее"}: ${trig[h][ni]?"у узла":"через час у узла ожидается"} +${Math.round(t.e)} мкг/м³, воздух дойдёт до района ${D[t.d][0]} за ~${t.min} мин. Работает ${e-h} ч.`})}}});
  ev.sort((a,b)=>a.h-b.h);return{plan,ev};
}
function run(){B=simulate(null);U=simulate(null,true);const d=decide(B);PLAN=d.plan;EV=d.ev;C=simulate(PLAN)}

// ---------- map ----------
const map=L.map("map",{zoomControl:true,attributionControl:true,minZoom:9,maxZoom:17,zoomSnap:.5}).fitBounds([[A0,L0],[A1,L1]]);
map.setMaxBounds([[A0-.25,L0-.35],[A1+.25,L1+.35]]);
const dark=()=>document.documentElement.dataset.theme==="dark"||(document.documentElement.dataset.theme!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);
const tileUrl=()=>`https://{s}.basemaps.cartocdn.com/${dark()?"dark_all":"light_all"}/{z}/{x}/{y}{r}.png`;
const tiles=L.tileLayer(tileUrl(),{subdomains:"abcd",maxZoom:20,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">участники OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a> · районы: geoBoundaries'}).addTo(map);
matchMedia("(prefers-color-scheme: dark)").addEventListener("change",()=>tiles.setUrl(tileUrl()));
const distLayer=L.layerGroup(G.d.map(c=>L.polygon(c.r,{color:"#415A77",weight:1.4,opacity:.7,fill:false,interactive:false}))).addTo(map);
const labLayer=L.layerGroup(D.map(q=>L.marker(toLL(q[1],q[2]),{interactive:false,icon:L.divIcon({className:"dlab",html:`<span>${q[0]}</span>`,iconSize:[0,0]})}))).addTo(map);
const off=document.createElement("canvas");off.width=NX;off.height=NY;const octx=off.getContext("2d"),img=octx.createImageData(NX,NY);
const ov=L.imageOverlay(off.toDataURL(),[[A0,L0],[A1,L1]],{opacity:1,interactive:false,className:"smog"}).addTo(map);
const STOPS=[[0,[233,214,160]],[25,[222,176,92]],[45,[210,128,66]],[80,[184,69,58]],[160,[122,48,88]],[260,[62,24,50]]];
function ramp(v){for(let s=1;s<STOPS.length;s++)if(v<=STOPS[s][0]){const[a,ca]=STOPS[s-1],[b,cb]=STOPS[s],f=(v-a)/(b-a);return ca.map((x,i)=>x+(cb[i]-x)*f)}return STOPS[5][1]}
const lerpA=(arr,t)=>{const h=Math.min(23,Math.floor(t)),f=Math.min(1,t-h),a=arr[h],b=arr[h+1]??a;return Array.isArray(a)?a.map((v,i)=>v*(1-f)+b[i]*f):a*(1-f)+b*f};
let lastKey="";
function overlay(){const key=T.toFixed(2)+view+P.bg;if(key===lastKey||!B)return;lastKey=key;
  const h=Math.min(23,Math.floor(T)),f=Math.min(1,T-h),R=view==="base"?B:C,a=R.S[h],b=R.S[h+1]||a,ba=B.S[h],bb=B.S[h+1]||ba;
  for(let k=0;k<N;k++){const e=a[k]*(1-f)+b[k]*f,o=k*4;
    if(view==="diff"){const dv=ba[k]*(1-f)+bb[k]*f-e,al=Math.min(.9,Math.pow(Math.max(0,dv)/20,.7));img.data[o]=119;img.data[o+1]=141;img.data[o+2]=122;img.data[o+3]=al*255}
    else{const c=ramp(e+P.bg),al=Math.min(.78,Math.pow(Math.min(1,Math.max(0,e-1.5)/60),.75)*.8);img.data[o]=c[0];img.data[o+1]=c[1];img.data[o+2]=c[2];img.data[o+3]=al*255}}
  octx.putImageData(img,0,0);ov.setUrl(off.toDataURL())}
// markers
const icoSrc=()=>L.divIcon({className:"mk",iconSize:[26,26],iconAnchor:[13,20],html:`<svg width="26" height="26" viewBox="0 0 26 26"><rect x="5" y="11" width="14" height="10" rx="2" fill="#1B263B" stroke="#F4F1DE" stroke-width="1.5"/><rect x="13" y="3" width="5" height="10" fill="#1B263B" stroke="#F4F1DE" stroke-width="1.5"/></svg>`});
const icoNode=(i,on)=>L.divIcon({className:"mk node"+(on?" on":""),iconSize:[30,30],iconAnchor:[15,15],html:`<i></i><svg width="26" height="26" viewBox="0 0 26 26"><path d="M13 1.5 23 7.25v11.5L13 24.5 3 18.75V7.25z" fill="${on?"#778D7A":"#FBFAF3"}" stroke="${on?"#F4F1DE":"#778D7A"}" stroke-width="2"/><text x="13" y="17" text-anchor="middle" font-size="11" font-family="Russo One,Manrope,sans-serif" fill="${on?"#F4F1DE":"#5E7461"}">${i+1}</text></svg>`});
let srcLayer=L.layerGroup().addTo(map),nodeLayer=L.layerGroup().addTo(map),nodeMk=[],lastAct="";
function clampXY(ll){const[x,y]=toXY(ll);return{x:Math.max(0,Math.min(NX-1,Math.floor(x))),y:Math.max(0,Math.min(NY-1,Math.floor(y)))}}
function markers(){srcLayer.clearLayers();nodeLayer.clearLayers();
  SRC.forEach((s,i)=>{const m=L.marker(toLL(s.x+.5,s.y+.5),{icon:icoSrc(),draggable:true,title:s.n}).bindTooltip(s.n+" · "+TYPES[s.t].q+" г/с",{direction:"top",offset:[0,-16]});
    m.on("dragend",e=>{Object.assign(SRC[i],clampXY(e.target.getLatLng()));recompute()});m.on("click",()=>{if(mode==="del"){SRC.splice(i,1);recompute()}});srcLayer.addLayer(m)});
  nodeMk=NODES.map((n,i)=>{const m=L.marker(toLL(n.x+.5,n.y+.5),{icon:icoNode(i,false),draggable:true,title:"Узел У-"+(i+1)}).bindTooltip("Узел тумана У-"+(i+1)+" · перетащите",{direction:"top",offset:[0,-14]});
    m.on("dragend",e=>{Object.assign(NODES[i],clampXY(e.target.getLatLng()));recompute()});m.on("click",()=>{if(mode==="del"){NODES.splice(i,1);recompute()}});nodeLayer.addLayer(m);return m});lastAct=""}
function nodeState(){const act=view==="base"?[]:PLAN[Math.min(23,Math.floor(T))]||[],k=act.join(",")+"|"+nodeMk.length;if(k===lastAct)return;lastAct=k;nodeMk.forEach((m,i)=>m.setIcon(icoNode(i,act.includes(i))))}
const probeMk=L.circleMarker(toLL(probe.x+.5,probe.y+.5),{radius:7,color:"#F4F1DE",weight:3,fillColor:"#1B263B",fillOpacity:1,interactive:false}).addTo(map);
map.on("click",e=>{const{x,y}=clampXY(e.latlng);
  if(mode==="probe"){probe={x,y};probeMk.setLatLng(toLL(x+.5,y+.5));if(chMode!=="pt"){chMode="pt";document.querySelectorAll("[data-ch]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.ch==="pt"))}ui()}
  else if(mode==="node"){NODES.push({x,y});recompute()}
  else if(mode==="src"){const t=$("srcType").value;SRC.push({x,y,t,n:TYPES[t].l});recompute()}});
// wind particles in screen space
const wc=$("wind"),wctx=wc.getContext("2d");const PT=Array.from({length:500},()=>({x:Math.random(),y:Math.random(),a:Math.random()*80}));
function sizeWind(){const r=$("map").getBoundingClientRect(),d=devicePixelRatio||1;wc.width=r.width*d;wc.height=r.height*d}
function drawWind(){const W=wc.width,H=wc.height,d=devicePixelRatio||1;wctx.clearRect(0,0,W,H);if(!$("windL").checked||!B)return;
  const m=meteo(T),k=.0007*Math.pow(1.25,map.getZoom()-11),vx=m.ue*k,vy=-m.vn*k*W/H;
  wctx.lineCap="round";wctx.lineWidth=1.3*d;wctx.strokeStyle=dark()?"rgba(244,241,222,.5)":"rgba(27,38,59,.35)";wctx.beginPath();
  for(const p of PT){if(!RM){p.x+=vx;p.y+=vy;p.a++}if(p.a>90||p.x<0||p.y<0||p.x>1||p.y>1){p.x=Math.random();p.y=Math.random();p.a=0}wctx.moveTo(p.x*W,p.y*H);wctx.lineTo((p.x-vx*8)*W,(p.y-vy*8)*H)}wctx.stroke()}
new ResizeObserver(()=>{sizeWind();map.invalidateSize()}).observe($("map"));

// ---------- live wind ----------
function loadLive(){const u="https://api.open-meteo.com/v1/forecast?latitude=41.31&longitude=69.28&hourly=wind_speed_10m,wind_direction_10m&wind_speed_unit=ms&timezone=Asia%2FTashkent&past_days=1&forecast_days=2";
  return fetch(u).then(r=>r.json()).then(j=>{const now=new Date(),key=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}T${String(now.getHours()).padStart(2,"0")}:00`;
    const i0=j.hourly.time.indexOf(key);if(i0<0)throw 0;LIVE={i0,h0:now.getHours(),sp:j.hourly.wind_speed_10m,dir:j.hourly.wind_direction_10m};
    $("liveInfo").textContent=`Сейчас над Ташкентом: ${dirName(LIVE.dir[i0])}, ${LIVE.sp[i0].toFixed(1)} м/с. Прогноз Open-Meteo.`}).catch(()=>{LIVE=null;$("liveInfo").textContent="Не удалось получить прогноз ветра — используется ручной режим."})}

// ---------- charts & panels ----------
function chart(){const sv=$("ch"),W=sv.clientWidth,H=sv.clientHeight;if(!W||!B)return;
  const k=probe.y*NX+probe.x,sb=chMode==="city"?B.E.map(v=>v+P.bg):B.S.map(a=>a[k]+P.bg),sc=chMode==="city"?C.E.map(v=>v+P.bg):C.S.map(a=>a[k]+P.bg);
  const mx=Math.max(40,Math.ceil(Math.max(...sb)*1.15/10)*10),Lm=36,Rm=8,Tp=8,Bt=42,x=i=>Lm+(W-Lm-Rm)*i/24,y=v=>Tp+(H-Tp-Bt)*(1-Math.min(v,mx)/mx),s0=startHour();
  let o="";for(let v=0;v<=mx;v+=mx/4)o+=`<line x1="${Lm}" x2="${W-Rm}" y1="${y(v)}" y2="${y(v)}" stroke="currentColor" opacity=".08"/><text x="${Lm-6}" y="${y(v)+4}" font-size="12" text-anchor="end" fill="currentColor" opacity=".6">${Math.round(v)}</text>`;
  const st=W<520?6:3;for(let i=0;i<=24;i+=st)o+=`<text x="${x(i)}" y="${H-4}" font-size="12" text-anchor="middle" fill="currentColor" opacity=".6">${hh(s0+i)}</text>`;
  const bw=(W-Lm-Rm)/24;PLAN.forEach((p,i)=>{if(p.length){const hgt=Math.min(5,p.length)*3.4;o+=`<rect x="${x(i)+1}" y="${H-Bt+26-hgt}" width="${bw-2}" height="${hgt}" rx="2" fill="#778D7A"/>`}});
  o+=`<line x1="${Lm}" x2="${W-Rm}" y1="${y(15)}" y2="${y(15)}" stroke="#778D7A" opacity=".8"/>`;
  const pth=a=>a.map((v,i)=>(i?"L":"M")+x(i).toFixed(1)+","+y(v).toFixed(1)).join("");
  o+=`<path d="${pth(sb)}" fill="none" stroke="#415A77" opacity=".75" stroke-width="2" stroke-dasharray="5 4"/><path d="${pth(sc)}" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>`;
  const cvv=lerpA(sc,T);o+=`<line x1="${x(T)}" x2="${x(T)}" y1="${Tp}" y2="${H-Bt}" stroke="currentColor" opacity=".2"/><circle cx="${x(T)}" cy="${y(cvv)}" r="5.5" fill="currentColor" stroke="var(--card)" stroke-width="2"/>`;
  sv.innerHTML=o;const dd=dist[k];$("chT").textContent=chMode==="city"?"PM2.5 по городу (с учётом населения)":"PM2.5 в точке · "+(dd>=0?D[dd][0]:"за городом")}
function kpis(){const av=a=>a.reduce((s,v)=>s+v,0)/a.length,eb=B.E.map(v=>v+P.bg),ec=C.E.map(v=>v+P.bg),ab=av(eb),ac=av(ec),au=av(U.E.map(v=>v+P.bg)),tr=ab-au,cut=tr>.3?(ab-ac)/tr*100:0;
  $("kExp").textContent=`${ac.toFixed(1)} мкг/м³`;$("kExpS").textContent=`без CCEM ${ab.toFixed(1)}`;
  $("kTr").textContent=tr>.3?`−${Math.max(0,cut).toFixed(0)}%`:"—";$("kTrS").textContent=tr>.3?`из ${tr.toFixed(1)} мкг/м³, которые ветер приносит от промзон и пыли`:"ветер почти не приносит загрязнение извне";
  const pb=Math.max(...eb),pc=Math.max(...ec);$("kPeak").textContent=`${Math.round(pc)} мкг/м³`;$("kPeakS").textContent=`без CCEM ${Math.round(pb)} · в ${hh(startHour()+ec.indexOf(pc))}`;
  $("kHrs").textContent=`${ec.filter(v=>v>35).length} ч`;$("kHrsS").textContent=`без CCEM ${eb.filter(v=>v>35).length} ч`;
  const nh=PLAN.reduce((s,p)=>s+p.length,0);$("kNode").textContent=`${nh} узло-ч`;$("kNodeS").textContent=`≈ ${(nh*1.2).toFixed(0)} м³ воды · работали ${new Set(PLAN.flat()).size} из ${NODES.length} узлов`;
  $("resTitle").textContent=tr>.3&&cut>2?`CCEM перехватывает ${cut.toFixed(0)}% загрязнения, которое ветер несёт в город`:"При такой погоде узлам почти не приходится включаться"}
function dists(){const ab=lerpA(B.A,T).map(v=>v+P.bg),ac=lerpA(C.A,T).map(v=>v+P.bg),o=ac.map((v,i)=>[v,i]).sort((a,b)=>b[0]-a[0]),mx=Math.max(40,...ab);
  $("dists").innerHTML=o.map(([v,i])=>`<div class="row"><span>${D[i][0]}</span><span class="trk"><i style="width:${(v/mx*100).toFixed(1)}%;background:${cat(v)[2]}"></i><s style="left:${(ab[i]/mx*100).toFixed(1)}%"></s></span><span class="v">${Math.round(v)} <small>/ ${Math.round(ab[i])}</small></span></div>`).join("");
  $("dSub").textContent=`${tl()} · PM2.5 с CCEM / без, мкг/м³. Метка на полосе — уровень без системы.`}
function logR(){const h=Math.floor(T),s0=startHour();$("log").innerHTML=EV.length?EV.map(e=>`<li class="${e.h===h?"now":""}"><time>${hh(s0+e.h)}</time><span>${e.txt}</span></li>`).join(""):`<li><time>—</time><span>Ни один узел не включался: прогнозная добавка у узлов ниже порога ${P.thr} мкг/м³ или воздух уходит мимо города.</span></li>`}
function tl(){const h=(startHour()+T)%24,H=Math.floor(h),M=Math.floor((h-H)*6)*10;return`${String(H).padStart(2,"0")}:${String(M).padStart(2,"0")}`}
let lastLogH=-1;
function ui(){const m=meteo(T);$("tLbl").textContent=`${tl()} · +${Math.floor(T)} ч`;$("windNow").textContent=`${dirName(Math.atan2(-m.ue,-m.vn)*180/Math.PI)} ${Math.hypot(m.ue,m.vn).toFixed(1)} м/с`;
  chart();dists();const h=Math.floor(T);if(h!==lastLogH){lastLogH=h;logR()}}

// ---------- controls ----------
$("legend").innerHTML=CATS.map(c=>`<span><i style="background:${c[2]}"></i>${c[1]}</span>`).join("")+`<span><i style="background:#778D7A;border-radius:50%"></i>узел тумана работает</span>`;
const binds=[["dir",v=>`${dirName(v)} · ${v}°`],["spd",v=>`${(+v).toFixed(1)} м/с`],["bg",v=>`${v} мкг/м³`],["start",v=>hh(v)],["thr",v=>`+${v} мкг/м³`],["eff",v=>EFF[v]]];
function syncUI(){binds.forEach(([id,f])=>{$(id).value=P[id];$(id+"V").textContent=f(P[id])});["breeze","dust","live"].forEach(id=>$(id).checked=P[id]);
  document.querySelectorAll("[data-season]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.season===P.season));
  $("manual").hidden=!!useLive();$("liveInfo").hidden=!P.live}
let tm;function recompute(){$("busy").textContent="Пересчитываю прогноз…";$("busy").classList.add("on");clearTimeout(tm);tm=setTimeout(()=>{run();lastKey="";lastLogH=-1;$("busy").classList.remove("on");markers();kpis();ui();save()},40)}
binds.forEach(([id,f])=>$(id).addEventListener("input",e=>{P[id]=+e.target.value;$(id+"V").textContent=f(P[id]);recompute()}));
["breeze","dust"].forEach(id=>$(id).addEventListener("change",e=>{P[id]=e.target.checked;recompute()}));
$("live").addEventListener("change",e=>{P.live=e.target.checked;const go=()=>{syncUI();recompute()};if(P.live&&!LIVE)loadLive().then(go);else go()});
document.querySelectorAll("[data-season]").forEach(b=>b.addEventListener("click",()=>{P.season=b.dataset.season;syncUI();recompute()}));
const PRE={calm:{dir:45,spd:.7,season:"winter",breeze:true,dust:false,bg:18,live:false},dust:{dir:235,spd:3.5,season:"summer",breeze:false,dust:true,bg:20,live:false},wind:{dir:300,spd:6,season:"winter",breeze:false,dust:false,bg:10,live:false}};
document.querySelectorAll("[data-pre]").forEach(b=>b.addEventListener("click",()=>{P={...P,...PRE[b.dataset.pre]};syncUI();recompute()}));
const grp=(sel,set)=>document.querySelectorAll(sel).forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll(sel).forEach(x=>x.setAttribute("aria-pressed",x===b));set(b)}));
grp("[data-mode]",b=>{mode=b.dataset.mode;$("map").dataset.mode=mode});grp("[data-view]",b=>{view=b.dataset.view});grp("[data-ch]",b=>{chMode=b.dataset.ch;chart()});
$("reset").addEventListener("click",()=>{SRC=DEF_SRC.map(s=>({...s}));NODES=DEF_NODES.map(s=>({...s}));recompute()});
$("t").addEventListener("input",e=>{T=+e.target.value;ui()});
$("play").addEventListener("click",()=>{playing=!playing;$("play").textContent=playing?"❚❚ Пауза":"▶ Пуск"});
const mc=document.querySelector(".mapcard");
function setFs(on){mc.classList.toggle("fs",on);document.body.style.overflow=on?"hidden":"";$("fsBtn").querySelector("span").textContent=on?"Свернуть":"Во весь экран";setTimeout(()=>map.invalidateSize(),60)}
$("fsBtn").addEventListener("click",()=>{const on=!mc.classList.contains("fs");setFs(on);try{if(on&&mc.requestFullscreen)mc.requestFullscreen().catch(()=>{});else if(!on&&document.fullscreenElement)document.exitFullscreen().catch(()=>{})}catch(e){}});
document.addEventListener("fullscreenchange",()=>{if(!document.fullscreenElement&&mc.classList.contains("fs"))setFs(false)});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&mc.classList.contains("fs"))setFs(false)});
let last=0,acc=0;function loop(ts){const dt=last?Math.min(.1,(ts-last)/1000):0;last=ts;
  if(playing){T+=dt*1.2;if(T>=24)T=0;$("t").value=T;acc+=dt;if(acc>.12){acc=0;ui()}}
  if(B){overlay();nodeState()}drawWind();requestAnimationFrame(loop)}
new ResizeObserver(()=>chart()).observe($("ch"));
syncUI();sizeWind();
(P.live?loadLive():Promise.resolve()).finally(()=>{syncUI();run();markers();kpis();ui();$("busy").classList.remove("on");requestAnimationFrame(loop)});
}
}
