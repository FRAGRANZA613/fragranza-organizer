// Mi día — motor del calendario. Es JavaScript simple que dibuja dentro de
// `root`. Guarda todo el estado (bloques, pendientes, notas, ajustes) en un
// solo JSON por usuario a través de opts.save; el timer vive en este equipo.
// Generado desde el prototipo; devuelve una función que limpia al salir.
export function startPlanner(root, opts) {
const offs=[],timers=[];
const on=(el,type,fn,o)=>{el.addEventListener(type,fn,o);offs.push(()=>el.removeEventListener(type,fn,o))};
const every=(fn,ms)=>{timers.push(setInterval(fn,ms))};

const TYPES={
  pipeline:{n:'Pipeline',c:'#c96442',goal:120},
  reunion:{n:'Reunión',c:'#2f62d6'},
  email:{n:'Email',c:'#0f8a8f'},
  cita:{n:'Cita / personal',c:'#8b4cc9'},
  enfoque:{n:'Enfoque',c:'#c99400'},
  admin:{n:'Admin / cobros',c:'#5d6772'}
};
const TY=t=>TYPES[t]||TYPES.admin;
const EXT=(typeof opts!=='undefined'&&opts.external)||[];
const onDone=(typeof opts!=='undefined'&&opts.onDone)||(()=>{});
const ICS=(typeof opts!=='undefined'&&opts.icsUrl)||'';
const DURS=[15,30,45,60,90,120];
const PX=1.4;let H0=6,H1=22;
const $=s=>root.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const key=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const pk=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)};
const addD=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
const hm=m=>`${Math.floor(m/60)}:${pad(m%60)}`;
const h12=m=>{let h=Math.floor(m/60),am=h<12?'am':'pm';h=h%12||12;return `${h}:${pad(m%60)} ${am}`};
const dur=m=>m>=60?`${Math.floor(m/60)}h${m%60?' '+m%60+'m':''}`:`${m}m`;
const MES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const DIA=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
const uid=()=>Math.random().toString(36).slice(2,9);
const nowMin=()=>{const d=new Date();return d.getHours()*60+d.getMinutes()};

/* ---------- sample data ---------- */
function sample(){
  const ev=[],T=new Date();T.setHours(0,0,0,0);
  const add=(d,t,ty,s,du,no='')=>ev.push({id:uid(),date:key(d),title:t,type:ty,start:s,dur:du,notes:no,done:false});
  for(let i=-35;i<=45;i++){
    const d=addD(T,i),w=d.getDay();if(i===0)continue;
    if(w===6)continue;
    add(d,'Elegir mis 3 de hoy','enfoque',8*60+30,15);
    if(w!==0){add(d,'Correos y clientes','email',9*60,60);
      add(d,'Seguimientos de pipeline','pipeline',11*60+30,60);
      if(w%2)add(d,'Cotizaciones y propuestas','pipeline',15*60,45);
      if(w===1)add(d,'Reunión de equipo','reunion',8*60,30);
      if(w===3||w===4)add(d,'Visita a cliente','reunion',13*60+30,60);
      if(w===5)add(d,'Cobros y Zoho Books','admin',16*60,60);}
  }
  add(T,'Elegir mis 3 de hoy','enfoque',8*60+30,15,'Escoge las 3 cosas que mueven el negocio hoy');
  add(T,'Correos y clientes','email',9*60,60);
  add(T,'Seguimiento: Quadro Condo y Warwick','pipeline',11*60+15,45,'Robert Escobar · Lexi');
  add(T,'Almuerzo','cita',12*60+30,45);
  add(T,'Llamada con Darrick (Chase)','reunion',13*60+30,30,'Botellas 200 mL y envío desde China');
  add(T,'Propuesta JTDLUXE (Rimini PLUS)','pipeline',14*60+15,60);
  add(T,'Cita médica','cita',16*60,60);
  add(T,'Cobros pendientes en Zoho','admin',17*60+30,30);
  add(addD(T,1),'Visita Bal Harbour 101 — Adrian','reunion',10*60,60,'Instalación por HVAC');
  return {ev,inbox:[
    {id:uid(),title:'Llamar a Beauty House (TikTok Live)',type:'pipeline',dur:20},
    {id:uid(),title:'Cotizar 40 Capri para Panamá',type:'pipeline',dur:30},
    {id:uid(),title:'Revisar inventario de aceites',type:'admin',dur:30}
  ],top3:{},notes:{}};
}
let S=opts.initial&&opts.initial.ev?opts.initial:{ev:[],inbox:[],top3:{},notes:{}};
S.top3=S.top3||{};S.notes=S.notes||{};S.inbox=S.inbox||[];
// Los refills ya no van en el calendario.
S.ev=S.ev.filter(e=>e.type!=='refill');
let saveT,pending=false;const save=()=>{clearTimeout(saveT);pending=true;saveT=setTimeout(()=>{pending=false;opts.save(JSON.parse(JSON.stringify(S)))},600)};
function applyCfg(){S.cfg=Object.assign({h0:6,h1:22,goal:120},S.cfg||{});H0=S.cfg.h0;H1=S.cfg.h1;TYPES.pipeline.goal=S.cfg.goal}
applyCfg();
let U=null;const snap=()=>{U=JSON.stringify(S)};
const TPL={
  oficina:{n:'Día de oficina',b:[['Elegir mis 3 de hoy','enfoque',510,15],['Correos y clientes','email',540,60],['Seguimientos de pipeline','pipeline',600,90],['Cotizaciones y propuestas','pipeline',840,60],['Inventario y pedidos','admin',960,45]]},
  ventas:{n:'Día de ventas',b:[['Elegir mis 3 de hoy','enfoque',510,15],['Llamadas a prospectos (Apollo)','pipeline',540,90],['Visitas a clientes','reunion',660,120],['Seguimientos','pipeline',840,60],['Propuestas','pipeline',930,60]]}
};

let view='day',moreOpen=false,cur=new Date();cur.setHours(0,0,0,0);

/* ---------- helpers ---------- */
const evOn=k=>S.ev.filter(e=>e.date===k).sort((a,b)=>a.start-b.start);
const toast=(t,undo)=>{const el=$('#toast');el.innerHTML=esc(t)+(undo&&U?'<button id="undo">Deshacer</button>':'');el.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove('on'),undo?5000:2200)};
function lanes(list){ // side-by-side layout for overlaps
  const out=[];let group=[],end=-1;
  const flush=()=>{const cols=[];group.forEach(e=>{let i=cols.findIndex(c=>c<=e.start);if(i<0){i=cols.length;cols.push(0)}cols[i]=e.start+e.dur;e._c=i});group.forEach(e=>{e._n=cols.length;out.push(e)});group=[]};
  list.forEach(e=>{if(e.start>=end&&group.length)flush();group.push(e);end=Math.max(end,e.start+e.dur)});flush();return out;
}
function extFor(k){const tk=key(new Date());return EXT.filter(x=>(k===tk?x.date<=k:x.date===k)&&!S.ev.some(e=>e.ext===x.id)&&!(S.dis&&S.dis[x.id]))}
function gaps(k,from=8*60,to=19*60){
  const g=[];let t=from;evOn(k).forEach(e=>{if(e.start>t)g.push([t,Math.min(e.start,to)]);t=Math.max(t,e.start+e.dur)});if(t<to)g.push([t,to]);return g.filter(x=>x[1]-x[0]>=15);
}

/* ---------- header ---------- */
function head(){
  const T=new Date();T.setHours(0,0,0,0);
  root.querySelectorAll('.seg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===view));
  let t,s;
  if(view==='day'){t=key(cur)===key(T)?'Smart Calendar':DIA[cur.getDay()][0].toUpperCase()+DIA[cur.getDay()].slice(1);s=`${DIA[cur.getDay()]} ${cur.getDate()} de ${MES[cur.getMonth()]}`}
  else if(view==='week'){const a=addD(cur,-((cur.getDay()+6)%7)),b=addD(a,6);t='Mi semana';s=`${a.getDate()} ${MES[a.getMonth()].slice(0,3)} – ${b.getDate()} ${MES[b.getMonth()].slice(0,3)}`}
  else if(view==='month'){t=MES[cur.getMonth()][0].toUpperCase()+MES[cur.getMonth()].slice(1);s=String(cur.getFullYear())}
  else{t=String(cur.getFullYear());s='Horas planificadas por día'}
  $('#ttl').innerHTML=esc(t)+`<small>${esc(s)}</small>`;
}

/* ---------- DAY ---------- */
function dayView(){
  const k=key(cur),list=evOn(k),isT=k===key(new Date()),nm=nowMin();
  const live=isT?list.find(e=>nm>=e.start&&nm<e.start+e.dur&&!e.done):null;
  const nxt=list.filter(e=>!e.done&&(isT?e.start>=nm:true)).slice(0,live?2:3);
  const H=(H1-H0)*60*PX;
  let hrs='';for(let h=H0;h<=H1;h++){const y=(h-H0)*60*PX;hrs+=`<div class="hr" style="top:${y+8}px"><span>${h12(h*60).replace(':00','')}</span></div>`;if(h<H1)hrs+=`<div class="half" style="top:${y+8+30*PX}px"></div>`}
  const evs=lanes(list).map(e=>{const t=TY(e.type),top=(e.start-H0*60)*PX+8,h=Math.max(e.dur*PX-2,22);
    return `<div class="ev${e.done?' done':''}${live&&live.id===e.id?' live':''}" data-id="${e.id}" style="--c:${t.c};top:${top}px;height:${h}px;left:calc(54px + (100% - 62px) * ${e._c}/${e._n});width:calc((100% - 62px)/${e._n} - 4px)" tabindex="0" role="button" aria-label="${esc(e.title)}, ${h12(e.start)}">
      <b>${e.series?'↻ ':''}${esc(e.title)}</b>${h>34?`<small>${h12(e.start)} · ${dur(e.dur)}</small>`:''}
      <span class="grip" aria-hidden="true">⋮⋮</span><span class="rs" aria-hidden="true"></span></div>`}).join('');
  const nl=isT&&nm>=H0*60&&nm<=H1*60?`<div class="nowl" style="top:${(nm-H0*60)*PX+8}px"></div>`:'';
  const nowCard=live?`<section class="card now" style="--c:${TY(live.type).c}">
      <div class="lbl">Ahora · ${esc(TY(live.type).n)} · termina ${h12(live.start+live.dur)}</div>
      <h2>${esc(live.title)}</h2>
      <div class="bar"><i style="width:${Math.round((nm-live.start)/live.dur*100)}%"></i></div>
      <div class="row"><span class="mut" style="font-size:14px">Quedan ${dur(live.start+live.dur-nm)}</span><span style="flex:1"></span>
      <button class="btn pri" data-tm="${live.id}">▶ Timer del bloque</button><button class="btn" data-done="${live.id}">✓ Hecho</button></div>
      ${nxt.length?`<div class="nexts">Después: ${nxt.map(e=>`${h12(e.start)} ${esc(e.title)}`).join(' · ')}</div>`:''}</section>`
    :`<section class="card now"><div class="lbl">${isT?'Ahora estás libre':'Plan del día'}</div>
      <h2>${nxt[0]?`${isT?'Sigue':'Empieza'}: ${esc(nxt[0].title)}`:'Nada más agendado'}</h2>
      <div class="nexts">${nxt[0]?`${h12(nxt[0].start)} · ${dur(nxt[0].dur)}${nxt[1]?' — luego '+esc(nxt[1].title)+' a las '+h12(nxt[1].start):''}`:'Usa “Acomodar en huecos” para llenar el día con tus pendientes.'}</div>
      <div class="row">${nxt[0]?`<button class="btn" data-tm="${nxt[0].id}">▶ Empezar ya</button>`:''}<button class="btn" data-qa="${isT?Math.ceil(nm/15)*15:9*60}">+ Agregar</button></div></section>`;

  const tot={};list.forEach(e=>{tot[e.type]=(tot[e.type]||0)+e.dur});
  const dn={};list.filter(e=>e.done).forEach(e=>{dn[e.type]=(dn[e.type]||0)+e.dur});
  const busy=list.reduce((a,e)=>a+e.dur,0);
  const bal=Object.keys(TYPES).filter(t=>tot[t]||TY(t).goal).map(t=>{const g=TY(t).goal,v=tot[t]||0,mx=g||Math.max(...Object.values(tot),60);
    return `<div class="r" style="--c:${TY(t).c}"><span class="chip" style="background:none;padding:0"><i class="dot"></i>${TY(t).n}</span><div class="bar"><i style="width:${Math.min(100,v/mx*100)}%"></i></div><em>${dur(v)}${g?' / '+dur(g):''}</em></div>`}).join('');
  const goalMsg=(()=>{const g=TYPES.pipeline.goal,v=tot.pipeline||0;return v>=g?'Meta de pipeline cubierta.':`Te faltan ${dur(g-v)} de pipeline para tu meta.`})();
  const gp=gaps(k,isT?Math.max(8*60,Math.ceil(nm/15)*15):8*60);
  const t3=S.top3[k]||[{t:'',d:false},{t:'',d:false},{t:'',d:false}];

  const nd=list.filter(e=>e.done).length,pc=list.length?Math.round(nd/list.length*100):0;
  $('#view').innerHTML=`<div class="dayg"><div style="display:grid;gap:14px;align-content:start">
    <form class="card qa" id="qaF"><input id="qaT" placeholder="Escribe y agrega: Llamar a Lexi 3pm 30m" aria-label="Agregar rápido" autocomplete="off"><button class="btn pri">Agregar</button></form>
    ${nowCard}
${list.length?'':'<p class="card" style="padding:14px 16px;margin:0">Tu día está vacío. Escribe arriba lo que tienes (ej. “Cita médica 10am 1h”) o abre Más herramientas → Plantillas. <button class="btn pri" id="ldS" style="margin-top:8px">Cargar el ejemplo del prototipo</button></p>'}
    <div class="card tl" id="tl" style="height:${H+16}px">${hrs}<div class="slot" id="slots" style="top:8px;height:${H}px"></div>${evs}${nl}</div>
    <p class="mut" style="font-size:13px;margin:0">Toca un bloque para editarlo · arrastra ⋮⋮ para moverlo.</p></div>
  <aside class="side">
    <section class="card tool"><h3>Mis 3 de hoy</h3><div class="top3">${t3.map((x,i)=>`<label><input type="checkbox" data-t3c="${i}" ${x.d?'checked':''} aria-label="Hecho ${i+1}"><input type="text" data-t3="${i}" value="${esc(x.t)}" placeholder="Prioridad ${i+1}"></label>`).join('')}</div></section>
    <section class="card tool"><h3>Por agendar <button class="btn" id="auto">Acomodar en huecos</button></h3>
      <div>${[...S.inbox,...extFor(k)].map(x=>`<div class="li" style="--c:${TY(x.type).c}"><i class="dot"></i><span class="t">${esc(x.title)} <span class="mut" style="font-size:13px">${dur(x.dur)}${x.src?` · ${x.src==='deal'?'Pipeline':'Enfoque'}${x.date<k?' · atrasado':''}`:''}</span></span><button class="mini" data-sch="${x.id}">Agendar</button><button class="mini" data-rm="${x.id}" aria-label="Quitar">✕</button></div>`).join('')||'<p class="mut" style="margin:0;font-size:14px">Todo agendado.</p>'}</div>
      <form class="addf" id="inF"><input id="inT" placeholder="Nuevo pendiente" aria-label="Nuevo pendiente"><select id="inD" aria-label="Duración">${[15,30,45,60,90].map(m=>`<option value="${m}" ${m===30?'selected':''}>${dur(m)}</option>`).join('')}</select><button class="btn pri" aria-label="Agregar">+</button></form></section>
    <details class="more" ${moreOpen?'open':''}><summary>Más herramientas</summary><div class="side">
    ${ICS?`<section class="card tool"><h3>Avisos en el iPhone</h3><p class="mut" style="font-size:14px;margin:0 0 10px">Abre esto en tu iPhone y toca <b>Suscribirse</b>. Tus bloques salen en el calendario del teléfono con aviso 5 min antes, aunque esta página esté cerrada.</p><div class="acts"><a class="btn pri" href="${esc(ICS.replace(/^https?:/,'webcal:'))}" style="display:inline-flex;align-items:center;justify-content:center;text-decoration:none">Agregar al iPhone</a><button class="btn" id="cpIcs">Copiar enlace</button></div><p class="mut" style="font-size:12px;margin:8px 0 0;overflow-wrap:anywhere">${esc(ICS)}</p></section>`:''}
    <section class="card tool" id="timerT"><h3>Timer <span class="mut" id="tmLbl" style="font-size:13px;font-weight:500"></span></h3>
      <div class="tmr" id="tmBig">25:00</div>
      <div class="pre">${[[15,'15 min'],[25,'Pomodoro 25'],[45,'45 min'],[60,'1 hora']].map(([m,l])=>`<button data-free="${m}">${l}</button>`).join('')}</div>
      <div class="acts"><button class="btn pri" id="tmGo">▶ Iniciar</button><button class="btn" id="tmRs">Reiniciar</button></div></section>
    <section class="card tool"><h3>Balance del día</h3><div class="score"><b>${nd}/${list.length}</b><span class="mut">bloques hechos · ${pc}%</span></div><div class="bar" style="margin-bottom:12px"><i style="width:${pc}%;background:var(--acc)"></i></div><div class="bal">${bal||'<span class="mut">Sin bloques</span>'}</div><p class="mut" style="font-size:13px;margin:10px 0 0">${goalMsg}</p></section>
    <section class="card tool"><h3>Huecos libres</h3><div class="gaps">${gp.length?gp.map(([a,b])=>`<div class="li"><span class="t">${h12(a)} – ${h12(b)}</span><span class="mut">${dur(b-a)}</span><button class="mini" data-qa="${a}">Usar</button></div>`).join(''):'<span class="mut">Día lleno entre 8 am y 7 pm.</span>'}</div></section>
    <section class="card tool"><h3>Notas del día</h3><textarea class="notes" id="notes" placeholder="Lo que no quieres olvidar hoy…">${esc(S.notes[k]||'')}</textarea></section>
    <section class="card tool"><h3>Plantillas de día</h3><div class="acts">${Object.entries(TPL).map(([k,o])=>`<button class="btn" data-tpl="${k}">${o.n}</button>`).join('')}</div><p class="mut" style="font-size:13px;margin:8px 0 0">Llena el día con tu rutina sin pisar lo que ya tienes.</p></section>
    <section class="card tool"><h3>Ajustes</h3><div class="cfg">
      <label>Empieza<select data-cfg="h0">${[5,6,7,8,9].map(h=>`<option value="${h}" ${h===H0?'selected':''}>${h12(h*60).replace(':00','')}</option>`).join('')}</select></label>
      <label>Termina<select data-cfg="h1">${[18,19,20,21,22,23].map(h=>`<option value="${h}" ${h===H1?'selected':''}>${h12(h*60).replace(':00','')}</option>`).join('')}</select></label>
      <label>Meta pipeline<select data-cfg="goal">${[30,60,90,120,150,180,240].map(m=>`<option value="${m}" ${m===TYPES.pipeline.goal?'selected':''}>${dur(m)}</option>`).join('')}</select></label></div></section>
    <section class="card tool"><h3>Atajos</h3><div class="acts">
      <button class="btn" id="cpy">Copiar plan del día</button><button class="btn" id="mvT">Pasar pendientes a mañana</button><button class="btn" id="dup">Copiar este día a mañana</button><button class="btn" id="clr" style="color:#c0392b">Borrar este día</button></div></section>
    </div></details>
  </aside></div>`;
  paintTimer();
}

/* ---------- WEEK ---------- */
function weekView(){
  const a=addD(cur,-((cur.getDay()+6)%7)),T=key(new Date()),W0=7,W1=21,P=.55,H=(W1-W0)*60*P;
  let hd='<div class="hd"></div>',cols=`<div class="hrs" style="height:${H}px">${Array.from({length:W1-W0+1},(_,i)=>`<span style="top:${i*60*P}px">${h12((W0+i)*60).replace(':00 ','')}</span>`).join('')}</div>`;
  const sums={};let all=0,wl='';
  for(let i=0;i<7;i++){const d=addD(a,i),k=key(d),l=evOn(k);
    hd+=`<div class="hd${k===T?' is':''}">${DIA[d.getDay()].slice(0,3)}<b>${d.getDate()}</b></div>`;
    cols+=`<div class="col" data-day="${k}" style="height:${H}px" role="button" aria-label="${DIA[d.getDay()]} ${d.getDate()}">${l.filter(e=>e.start+e.dur>W0*60&&e.start<W1*60).map(e=>{const s=Math.max(e.start,W0*60);l.forEach(()=>{});return `<div class="b" style="--c:${TY(e.type).c};top:${(s-W0*60)*P}px;height:${Math.max(4,(Math.min(e.start+e.dur,W1*60)-s)*P-1)}px">${esc(e.title)}</div>`}).join('')}</div>`;
    l.forEach(e=>{sums[e.type]=(sums[e.type]||0)+e.dur;all+=e.dur});
    wl+=`<h4>${DIA[d.getDay()][0].toUpperCase()+DIA[d.getDay()].slice(1)} ${d.getDate()}</h4>`+(l.map(e=>`<div class="li" style="--c:${TY(e.type).c}" data-day="${k}"><i class="dot"></i><span class="t">${esc(e.title)}</span><span class="mut">${h12(e.start)}</span></div>`).join('')||'<div class="li mut">Libre</div>');}
  $('#view').innerHTML=`<div class="card wk">${hd}${cols}</div><div class="card wl">${wl}</div>${legend()}`;
}
const legend=()=>`<div class="legend">${Object.values(TYPES).map(o=>`<span class="chip" style="--c:${o.c}"><i class="dot"></i>${o.n}</span>`).join('')}</div>`;

/* ---------- MONTH ---------- */
function monthView(){
  const f=new Date(cur.getFullYear(),cur.getMonth(),1),st=addD(f,-((f.getDay()+6)%7)),T=key(new Date());
  let h=['lun','mar','mié','jue','vie','sáb','dom'].map(d=>`<div class="dn">${d}</div>`).join('');
  for(let i=0;i<42;i++){const d=addD(st,i),k=key(d),l=evOn(k),m=l.reduce((a,e)=>a+e.dur,0),ty=[...new Set(l.map(e=>e.type))];
    if(i>=35&&d.getMonth()!==cur.getMonth())break;
    h+=`<button data-day="${k}" class="${d.getMonth()!==cur.getMonth()?'out ':''}${k===T?'is':''}" aria-label="${d.getDate()} de ${MES[d.getMonth()]}, ${l.length} bloques"><span class="n">${d.getDate()}</span><span class="ds">${ty.map(t=>`<i class="dot" style="--c:${TY(t).c}"></i>`).join('')}</span>${m?`<span class="h">${dur(m)}</span>`:''}</button>`}
  $('#view').innerHTML=`<div class="card mo">${h}</div>${legend()}`;
}

/* ---------- YEAR ---------- */
function yearView(){
  const y=cur.getFullYear(),T=key(new Date());let mx=1;const tot={};S.ev.forEach(e=>{tot[e.date]=(tot[e.date]||0)+e.dur;mx=Math.max(mx,tot[e.date])});
  $('#view').innerHTML=`<div class="yr">${MES.map((mn,mi)=>{const f=new Date(y,mi,1),off=(f.getDay()+6)%7,n=new Date(y,mi+1,0).getDate();let g='<i></i>'.repeat(off);let mm=0;
    for(let d=1;d<=n;d++){const k=key(new Date(y,mi,d)),v=tot[k]||0;mm+=v;g+=`<i class="${k===T?'is':''}" style="background:${v?`color-mix(in srgb,var(--acc) ${Math.round(15+v/mx*70)}%,var(--card))`:'var(--soft)'}">${d}</i>`}
    return `<button class="card ym" data-mon="${mi}" style="text-align:left"><h4>${mn[0].toUpperCase()+mn.slice(1)} <span class="mut" style="font-weight:500;font-size:13px">${mm?dur(mm):''}</span></h4><div class="g">${g}</div></button>`}).join('')}</div>
  <p class="mut" style="font-size:13px">Más oscuro = más horas agendadas. Toca un mes para abrirlo.</p>`;
}

function render(){head();({day:dayView,week:weekView,month:monthView,year:yearView})[view]()}

/* ---------- editor ---------- */
let edit=null;
function openEd(e){
  edit=e?{...e}:{id:null,title:'',type:'pipeline',date:key(cur),start:9*60,dur:30,notes:'',done:false};
  $('#shT').textContent=e&&e.id?'Editar bloque':'Nuevo bloque';
  $('#fRw').style.display=edit.id?'none':'';$('#fR').value='none';$('#fAw').style.display=edit.series?'':'none';$('#fA').checked=false;
  $('#fT').value=edit.title;$('#fD').value=edit.date;$('#fS').value=`${pad(Math.floor(edit.start/60))}:${pad(edit.start%60)}`;$('#fN').value=edit.notes;
  drawEd();
  $('#fAx').innerHTML=edit.id?`<button type="button" class="btn" data-a="tm">▶ Timer</button><button type="button" class="btn" data-a="done">${edit.done?'Desmarcar':'✓ Hecho'}</button><button type="button" class="btn" data-a="tmr">Mañana</button><button type="button" class="btn" data-a="dup">Duplicar</button><button type="button" class="btn" data-a="del" style="color:#c0392b">Borrar</button>${edit.series?'<button type="button" class="btn" data-a="delS" style="color:#c0392b">Borrar serie</button>':''}`:'';
  $('#sheet').classList.add('on');setTimeout(()=>$('#fT').focus(),50);
}
function drawEd(){
  $('#fTy').innerHTML=Object.entries(TYPES).map(([t,o])=>`<button type="button" data-ty="${t}" style="--c:${o.c}" aria-pressed="${edit.type===t}"><i class="dot"></i>${o.n}</button>`).join('');
  $('#fDu').innerHTML=DURS.map(m=>`<button type="button" data-du="${m}" aria-pressed="${edit.dur===m}">${dur(m)}</button>`).join('')+`<button type="button" data-du="-15" aria-label="Menos 15 minutos">−15</button><button type="button" data-du="+15" aria-label="Más 15 minutos">+15</button><span class="mut" style="align-self:center;font-size:14px">${dur(edit.dur)}</span>`;
}
const closeEd=()=>{$('#sheet').classList.remove('on');edit=null};
$('#fTy').onclick=ev=>{const b=ev.target.closest('[data-ty]');if(b){edit.type=b.dataset.ty;drawEd()}};
$('#fDu').onclick=ev=>{const b=ev.target.closest('[data-du]');if(!b)return;const v=b.dataset.du;edit.dur=v[0]==='+'||v[0]==='-'?Math.max(15,edit.dur+Number(v)):Number(v);drawEd()};
$('#fC').onclick=closeEd;
$('#sheet').onclick=ev=>{if(ev.target.id==='sheet')closeEd()};
on(document,'keydown',ev=>{if(ev.key==='Escape'&&edit)closeEd()});
$('#form').onsubmit=ev=>{ev.preventDefault();const[h,m]=($('#fS').value||'09:00').split(':').map(Number);
  Object.assign(edit,{title:$('#fT').value.trim()||'Sin título',date:$('#fD').value||key(cur),start:h*60+m,notes:$('#fN').value});
  snap();const rep=$('#fR').value;
  if(edit.id){const i=S.ev.findIndex(x=>x.id===edit.id);S.ev[i]=edit;
    if(edit.series&&$('#fA').checked)S.ev.forEach(x=>{if(x.series===edit.series&&x.date>edit.date)Object.assign(x,{title:edit.title,type:edit.type,start:edit.start,dur:edit.dur,notes:edit.notes})})}
  else if(rep!=='none'){const sid=uid(),b=pk(edit.date),n={daily:90,weekdays:90,weekly:16,monthly:6}[rep];
    for(let i=0;i<n;i++){const d=rep==='monthly'?new Date(b.getFullYear(),b.getMonth()+i,b.getDate()):addD(b,rep==='weekly'?7*i:i);if(rep==='weekdays'&&(d.getDay()===0||d.getDay()===6))continue;S.ev.push({...edit,id:uid(),date:key(d),series:sid})}}
  else{edit.id=uid();S.ev.push(edit)}
  save();closeEd();render();toast(rep!=='none'&&!edit.id?'Serie creada':'Guardado',true)};
$('#fAx').onclick=ev=>{const a=ev.target.closest('[data-a]')?.dataset.a;if(!a)return;snap();const e=S.ev.find(x=>x.id===edit.id);
  if(a==='del'){S.ev=S.ev.filter(x=>x.id!==e.id);toast('Borrado',true)}
  if(a==='delS'){S.ev=S.ev.filter(x=>!(x.series===e.series&&x.date>=e.date));toast('Serie borrada desde este día',true)}
  if(a==='done'){e.done=!e.done;if(e.done&&e.ext)onDone(e.ext)}
  if(a==='tmr'){e.date=key(addD(pk(e.date),1));toast('Pasado a mañana',true)}
  if(a==='dup'){S.ev.push({...e,id:uid(),start:e.start+e.dur,done:false});toast('Duplicado')}
  if(a==='tm'){startBlock(e)}
  save();closeEd();render()};

/* ---------- timer ---------- */
let TM={left:25*60,total:25*60,run:false,end:0,label:'Libre',id:null};
try{const t=JSON.parse(localStorage.getItem('f613-midia-tm'));if(t){TM=t;if(TM.run)TM.left=Math.max(0,Math.round((TM.end-Date.now())/1000))}}catch(e){}
const saveTm=()=>{try{localStorage.setItem('f613-midia-tm',JSON.stringify(TM))}catch(e){}};
const fmt=s=>`${s>=3600?Math.floor(s/3600)+':':''}${pad(Math.floor(s%3600/60))}:${pad(s%60)}`;
function setTm(min,label,id=null,go=true){TM={left:min*60,total:min*60,run:false,end:0,label,id};if(go)play();else{saveTm();paintTimer()}}
function play(){TM.run=true;TM.end=Date.now()+TM.left*1000;saveTm();paintTimer();beep(0)}
function pause(){TM.run=false;TM.left=Math.max(0,Math.round((TM.end-Date.now())/1000));saveTm();paintTimer()}
function startBlock(e){const isT=e.date===key(new Date()),nm=nowMin();const rem=isT&&nm>=e.start&&nm<e.start+e.dur?e.start+e.dur-nm:e.dur;setTm(rem,e.title,e.id);toast(`Timer: ${dur(rem)}`)}
let AC;function beep(n){try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();if(!n)return;for(let i=0;i<n;i++){const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=880;o.connect(g);g.connect(AC.destination);const t=AC.currentTime+i*.35;g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.3,t+.02);g.gain.exponentialRampToValueAtTime(.001,t+.3);o.start(t);o.stop(t+.32)}}catch(e){}}
function paintTimer(){
  const s=TM.run?Math.max(0,Math.round((TM.end-Date.now())/1000)):TM.left;
  const big=$('#tmBig');if(big){big.textContent=fmt(s);$('#tmLbl').textContent=TM.label;$('#tmGo').textContent=TM.run?'❚❚ Pausar':(s<TM.total?'▶ Seguir':'▶ Iniciar')}
  const on=TM.run||(s<TM.total&&s>0);$('#tbar').classList.toggle('on',on);$('#tbl').textContent=TM.label;$('#tbt').textContent=fmt(s);$('#tbp').textContent=TM.run?'❚❚':'▶';$('#tbp').setAttribute('aria-label',TM.run?'Pausar':'Seguir');
  if(TM.run&&s<=0){TM.run=false;TM.left=0;saveTm();beep(4);try{navigator.vibrate&&navigator.vibrate([300,150,300])}catch(e){}toast(`Se acabó: ${TM.label}`);paintTimer()}
}
every(paintTimer,1000);
every(()=>{if(view==='day'&&!edit&&!drag&&document.activeElement?.tagName!=='INPUT'&&document.activeElement?.tagName!=='TEXTAREA')render()},60000);
$('#tbp').onclick=()=>TM.run?pause():play();
$('#tbx').onclick=()=>{setTm(Math.round(TM.total/60),TM.label,TM.id,false);TM.left=TM.total;saveTm();paintTimer()};

/* ---------- drag & resize on the timeline ---------- */
let drag=null;
on(root,'pointerdown',ev=>{
  const h=ev.target.closest('.grip,.rs');if(!h)return;const el=h.closest('.ev'),e=S.ev.find(x=>x.id===el.dataset.id);
  snap();drag={el,e,y:ev.clientY,s:e.start,d:e.dur,mode:h.classList.contains('rs')?'r':'m',moved:false};el.classList.add('drag');h.setPointerCapture(ev.pointerId);ev.preventDefault();
});
on(root,'pointermove',ev=>{if(!drag)return;const dm=Math.round((ev.clientY-drag.y)/PX/15)*15;if(Math.abs(ev.clientY-drag.y)>4)drag.moved=true;
  if(drag.mode==='m'){const s=Math.min(Math.max(H0*60,drag.s+dm),H1*60-drag.e.dur);drag.e.start=s;drag.el.style.top=(s-H0*60)*PX+8+'px';const sm=drag.el.querySelector('small');if(sm)sm.textContent=`${h12(s)} · ${dur(drag.e.dur)}`}
  else{const d=Math.max(15,drag.d+dm);drag.e.dur=d;drag.el.style.height=Math.max(d*PX-2,22)+'px'}});
on(root,'pointerup',()=>{if(!drag)return;const m=drag.moved;drag.el.classList.remove('drag');drag=null;if(m){save();render();toast('Movido',true)}});

/* ---------- clicks ---------- */
on(root,'click',ev=>{
  const t=ev.target;
  if(t.id==='undo'){if(U){S=JSON.parse(U);U=null;applyCfg();save();render();toast('Deshecho')}return}
  const tp=t.closest('[data-tpl]');if(tp){snap();const k=key(cur),l=evOn(k);let n=0;TPL[tp.dataset.tpl].b.forEach(([ti,ty,s,du])=>{if(!l.some(e=>s<e.start+e.dur&&e.start<s+du)){S.ev.push({id:uid(),date:k,title:ti,type:ty,start:s,dur:du,notes:'',done:false});n++}});save();render();toast(`${n} bloque(s) agregados`,true);return}
  const sv=t.closest('.seg button');if(sv){view=sv.dataset.v;render();return}
  if(t.closest('.grip,.rs'))return;
  const evb=t.closest('.ev');if(evb){openEd(S.ev.find(x=>x.id===evb.dataset.id));return}
  if(t.id==='slots'){const r=t.getBoundingClientRect(),m=Math.floor(((ev.clientY-r.top)/PX)/15)*15+H0*60;openEd({id:null,title:'',type:'pipeline',date:key(cur),start:m,dur:30,notes:'',done:false});return}
  const qa=t.closest('[data-qa]');if(qa){openEd({id:null,title:'',type:'pipeline',date:key(cur),start:Number(qa.dataset.qa),dur:30,notes:'',done:false});return}
  const tm=t.closest('[data-tm]');if(tm){startBlock(S.ev.find(x=>x.id===tm.dataset.tm));return}
  const dn=t.closest('[data-done]');if(dn){const e=S.ev.find(x=>x.id===dn.dataset.done);e.done=true;if(e.ext)onDone(e.ext);save();render();toast('¡Hecho!');return}
  const fr=t.closest('[data-free]');if(fr){setTm(Number(fr.dataset.free),'Enfoque libre',null,false);return}
  if(t.id==='tmGo'){TM.run?pause():(TM.left<=0?setTm(Math.round(TM.total/60),TM.label,TM.id):play());return}
  if(t.id==='tmRs'){TM.run=false;TM.left=TM.total;saveTm();paintTimer();return}
  const dy=t.closest('[data-day]');if(dy){cur=pk(dy.dataset.day);view='day';render();scrollTo(0,0);return}
  const mo=t.closest('[data-mon]');if(mo){cur=new Date(cur.getFullYear(),Number(mo.dataset.mon),1);view='month';render();return}
  const sc=t.closest('[data-sch]');if(sc){const x=S.inbox.find(i=>i.id===sc.dataset.sch)||EXT.find(i=>i.id===sc.dataset.sch);if(place(x)){S.inbox=S.inbox.filter(i=>i!==x);save();render()}return}
  const rm=t.closest('[data-rm]');if(rm){snap();if(EXT.some(i=>i.id===rm.dataset.rm))(S.dis||(S.dis={}))[rm.dataset.rm]=true;S.inbox=S.inbox.filter(i=>i.id!==rm.dataset.rm);save();render();toast('Quitado',true);return}
  if(t.id==='auto'){snap();let n=0;S.inbox=S.inbox.filter(x=>{const ok=place(x,true);if(ok)n++;return!ok});extFor(key(cur)).forEach(x=>{if(place(x,true))n++});save();render();toast(n?`${n} pendiente(s) acomodados`:'No hay huecos libres',!!n);return}
  if(t.id==='cpIcs'){try{navigator.clipboard.writeText(ICS).then(()=>toast('Enlace copiado'),()=>toast('No se pudo copiar'))}catch(e){toast('No se pudo copiar')}return}
  if(t.id==='cpy'){const k=key(cur),txt=`Plan ${DIA[cur.getDay()]} ${cur.getDate()} de ${MES[cur.getMonth()]}\n`+evOn(k).map(e=>`${e.done?'✓':'•'} ${h12(e.start)} – ${e.title} (${dur(e.dur)})`).join('\n');
    try{navigator.clipboard.writeText(txt).then(()=>toast('Plan copiado'),()=>toast('No se pudo copiar'))}catch(e){toast('No se pudo copiar')}return}
  if(t.id==='mvT'){snap();const k=key(cur),nk=key(addD(cur,1));let n=0;S.ev.forEach(e=>{if(e.date===k&&!e.done&&e.type!=='refill'&&e.type!=='enfoque'){e.date=nk;n++}});save();render();toast(`${n} bloque(s) pasados a mañana`,true);return}
  if(t.id==='dup'){snap();const k=key(cur),nk=key(addD(cur,1));evOn(k).forEach(e=>S.ev.push({...e,id:uid(),date:nk,done:false}));save();toast('Día copiado a mañana',true);return}
  if(t.id==='ldS'){snap();const x=sample();S.ev=S.ev.concat(x.ev);S.inbox=S.inbox.concat(x.inbox);save();render();toast('Ejemplo cargado',true);return}
  if(t.id==='clr'){snap();const k=key(cur);S.ev=S.ev.filter(e=>e.date!==k);save();render();toast('Día borrado',true);return}
});
function place(x,quiet){const k=key(cur),isT=k===key(new Date()),from=isT?Math.max(8*60,Math.ceil(nowMin()/15)*15):8*60;const g=gaps(k,from).find(([a,b])=>b-a>=x.dur);
  if(!g){if(!quiet)toast('No cabe hoy — prueba mañana');return false}
  S.ev.push({id:uid(),date:k,title:x.title,type:x.type,start:g[0],dur:x.dur,notes:x.notes||'',done:false,...(x.src?{ext:x.id}:{})});if(!quiet)toast(`Agendado a las ${h12(g[0])}`);return true}
function parseQ(raw){
  const T=new Date();T.setHours(0,0,0,0);let s=' '+raw+' ',d=new Date(cur),st=null,du=null,m;
  if(/(^|\s)mañana(\s|$)/i.test(s)){d=addD(T,1);s=s.replace(/(^|\s)mañana(?=\s|$)/i,' ')}
  if(/(^|\s)hoy(\s|$)/i.test(s)){d=new Date(T);s=s.replace(/(^|\s)hoy(?=\s|$)/i,' ')}
  if(m=s.match(/(\d+(?:[.,]5)?)\s*(?:h|hr|hrs|horas?)(?![a-záéíóúñ])\s*(?:(\d{1,2})\s*(?:m|min)?(?![a-záéíóúñ]))?/i)){du=Math.round(parseFloat(m[1].replace(',','.'))*60)+(m[2]?Number(m[2]):0);s=s.replace(m[0],' ')}
  else if(m=s.match(/(\d+)\s*(?:m|min|mins|minutos)(?![a-záéíóúñ])/i)){du=Number(m[1]);s=s.replace(m[0],' ')}
  if(m=s.match(/(?:a las\s+)?(\d{1,2})(?::(\d{2}))?\s*(a\.?\s?m\.?|p\.?\s?m\.?)(?![a-z])/i)){let h=Number(m[1])%12;if(/p/i.test(m[3]))h+=12;st=h*60+Number(m[2]||0);s=s.replace(m[0],' ')}
  else if(m=s.match(/(?:a las\s+)?(\d{1,2}):(\d{2})/i)){let h=Number(m[1]);if(h<7)h+=12;st=h*60+Number(m[2]);s=s.replace(m[0],' ')}
  else if(m=s.match(/a las\s+(\d{1,2})(?!\d)/i)){let h=Number(m[1]);if(h<7)h+=12;st=h*60;s=s.replace(m[0],' ')}
  const low=raw.toLowerCase();
  const ty=/m[ée]dic|doctor|dentist|pediatr|cita|almuerzo|gym|personal/.test(low)?'cita':/reuni|meeting|zoom|llamada con|visita/.test(low)?'reunion':/e-?mail|correo/.test(low)?'email':/cobr|zoho|factur|pago|banco|inventario/.test(low)?'admin':/enfoque|planear|prioridad/.test(low)?'enfoque':'pipeline';
  return {title:s.replace(/\s+/g,' ').trim()||'Sin título',date:key(d),start:st,dur:du||30,type:ty};
}
on(root,'change',ev=>{const c=ev.target.dataset?.cfg;if(!c)return;snap();S.cfg[c]=Number(ev.target.value);if(S.cfg.h1-S.cfg.h0<6)S.cfg.h1=S.cfg.h0+10;applyCfg();save();render();toast('Ajuste guardado',true)});
const alerted=new Set();
function checkAlerts(){const k=key(new Date()),nm=nowMin();evOn(k).forEach(e=>{if(e.done)return;
  if(e.start-nm===5&&!alerted.has(e.id+'5')){alerted.add(e.id+'5');toast(`En 5 min: ${e.title}`);beep(1)}
  if(e.start===nm&&!alerted.has(e.id+'0')){alerted.add(e.id+'0');toast(`Empieza ahora: ${e.title}`);beep(2);try{navigator.vibrate&&navigator.vibrate(300)}catch(x){}}})}
every(checkAlerts,20000);
let sw=null;
$('#view').addEventListener('touchstart',ev=>{sw=ev.target.closest('.grip,.rs,input,textarea,select,.sh')?null:[ev.touches[0].clientX,ev.touches[0].clientY]},{passive:true});
$('#view').addEventListener('touchend',ev=>{if(!sw||drag)return;const dx=ev.changedTouches[0].clientX-sw[0],dy=ev.changedTouches[0].clientY-sw[1];sw=null;if(Math.abs(dx)>80&&Math.abs(dx)>2*Math.abs(dy))step(dx<0?1:-1)},{passive:true});
on(root,'submit',ev=>{
  if(ev.target.id==='qaF'){ev.preventDefault();const v=$('#qaT').value.trim();if(!v)return;snap();const q=parseQ(v);
    if(q.start==null){S.inbox.push({id:uid(),title:q.title,type:q.type,dur:q.dur});toast('Agregado a “Por agendar”',true)}
    else{S.ev.push({id:uid(),date:q.date,title:q.title,type:q.type,start:q.start,dur:q.dur,notes:'',done:false});toast(`${q.title} · ${q.date===key(cur)?'':DIA[pk(q.date).getDay()]+' '}${h12(q.start)}`,true)}
    save();render();setTimeout(()=>$('#qaT')?.focus(),30);return}
  if(ev.target.id!=='inF')return;ev.preventDefault();const v=$('#inT').value.trim();if(!v)return;S.inbox.push({id:uid(),title:v,type:'pipeline',dur:Number($('#inD').value)});save();render()});

on(root,'input',ev=>{const t=ev.target,k=key(cur);
  if(t.id==='notes'){S.notes[k]=t.value;save()}
  if(t.dataset.t3!=null||t.dataset.t3c!=null){const a=S.top3[k]||(S.top3[k]=[{t:'',d:false},{t:'',d:false},{t:'',d:false}]);if(t.dataset.t3!=null)a[t.dataset.t3].t=t.value;else a[t.dataset.t3c].d=t.checked;save()}});
on(root,'keydown',ev=>{const e=ev.target.closest?.('.ev');if(e&&(ev.key==='Enter'||ev.key===' ')){ev.preventDefault();openEd(S.ev.find(x=>x.id===e.dataset.id))}});

on(root,'toggle',ev=>{if(ev.target.classList?.contains('more'))moreOpen=ev.target.open},true);
/* ---------- buscador ---------- */
const norm=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const fdate=k=>{const d=pk(k);return `${DIA[d.getDay()].slice(0,3)} ${d.getDate()} ${MES[d.getMonth()].slice(0,3)} ${d.getFullYear()}`};
function hl(text,q){const t=String(text||''),n=norm(t),i=n.indexOf(q);if(i<0)return esc(t);return esc(t.slice(0,i))+'<mark>'+esc(t.slice(i,i+q.length))+'</mark>'+esc(t.slice(i+q.length))}
function snip(text,q){const t=String(text||''),i=norm(t).indexOf(q);if(i<0)return '';const a=Math.max(0,i-60),b=Math.min(t.length,i+q.length+90);return (a?'…':'')+hl(t.slice(a,b),q)+(b<t.length?'…':'')}
function runSearch(){
  const q=norm($('#sq').value.trim()),out=$('#sres');
  if(q.length<2){out.innerHTML='<p class="empty">Escribe al menos 2 letras. Busca en los títulos, en las notas de cada bloque, en las notas del día y en “Por agendar”.</p>';return}
  const T=key(new Date());
  const ev=S.ev.filter(e=>norm(e.title).includes(q)||norm(e.notes).includes(q));
  const up=ev.filter(e=>e.date>=T).sort((a,b)=>a.date.localeCompare(b.date)||a.start-b.start);
  const past=ev.filter(e=>e.date<T).sort((a,b)=>b.date.localeCompare(a.date)||b.start-a.start);
  const days=Object.entries(S.notes||{}).filter(([k,v])=>norm(v).includes(q)).sort((a,b)=>b[0].localeCompare(a[0]));
  const inb=S.inbox.filter(x=>norm(x.title).includes(q));
  const row=e=>`<button class="hit" data-go="${e.id}" style="--c:${TY(e.type).c}"><i class="dot"></i><span style="flex:1"><b>${hl(e.title,q)}</b><small>${fdate(e.date)} · ${h12(e.start)} · ${dur(e.dur)}${e.done?' · ✓ hecho':''}</small>${norm(e.notes).includes(q)?`<span class="snip">${snip(e.notes,q)}</span>`:''}</span></button>`;
  let h='';
  if(days.length)h+=`<h4>Notas del día (${days.length})</h4>`+days.slice(0,30).map(([k,v])=>`<button class="hit" data-gday="${k}"><span style="flex:1"><b>${fdate(k)}</b><span class="snip">${snip(v,q)}</span></span></button>`).join('');
  if(up.length)h+=`<h4>Próximos (${up.length})</h4>`+up.slice(0,40).map(row).join('');
  if(inb.length)h+=`<h4>Por agendar (${inb.length})</h4>`+inb.map(x=>`<div class="hit" style="--c:${TY(x.type).c}"><i class="dot"></i><span><b>${hl(x.title,q)}</b><small>${dur(x.dur)} · sin hora</small></span></div>`).join('');
  if(past.length)h+=`<h4>Pasados (${past.length})</h4>`+past.slice(0,40).map(row).join('');
  out.innerHTML=h||`<p class="empty">No encontré nada con “${esc($('#sq').value.trim())}”.</p>`;
}
function openSearch(){$('#sov').classList.add('on');runSearch();setTimeout(()=>{$('#sq').focus();$('#sq').select()},30)}
const closeSearch=()=>$('#sov').classList.remove('on');
$('#sbtn').onclick=openSearch;
$('#sx').onclick=closeSearch;
$('#sq').oninput=runSearch;
$('#sov').onclick=ev=>{
  if(ev.target.id==='sov'){closeSearch();return}
  const g=ev.target.closest('[data-go]');if(g){const e=S.ev.find(x=>x.id===g.dataset.go);if(!e)return;closeSearch();cur=pk(e.date);view='day';render();openEd(e);return}
  const d=ev.target.closest('[data-gday]');if(d){closeSearch();cur=pk(d.dataset.gday);view='day';moreOpen=true;render();setTimeout(()=>{const n=$('#notes');n&&n.scrollIntoView({block:'center'})},50)}
};
on(document,'keydown',ev=>{
  if(ev.key==='Escape'&&$('#sov').classList.contains('on')){closeSearch();return}
  const typing=/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||'');
  if(!typing&&!edit&&(ev.key==='/'||((ev.metaKey||ev.ctrlKey)&&ev.key.toLowerCase()==='k'))){ev.preventDefault();openSearch()}
});
$('#fab').onclick=()=>{const isT=key(cur)===key(new Date());openEd({id:null,title:'',type:'pipeline',date:key(cur),start:isT?Math.ceil(nowMin()/15)*15:9*60,dur:30,notes:'',done:false})};
$('#prev').onclick=()=>{step(-1)};$('#next').onclick=()=>{step(1)};
$('#tday').onclick=()=>{cur=new Date();cur.setHours(0,0,0,0);render();if(view==='day')scrollNow()};
function step(n){if(view==='day')cur=addD(cur,n);else if(view==='week')cur=addD(cur,7*n);else if(view==='month')cur=new Date(cur.getFullYear(),cur.getMonth()+n,1);else cur=new Date(cur.getFullYear()+n,0,1);render()}
function scrollNow(){const tl=$('#tl');if(!tl)return;const nm=Math.max(nowMin()-60,H0*60);const y=tl.getBoundingClientRect().top+scrollY+(nm-H0*60)*PX-80;if(nowMin()>9*60)scrollTo({top:y,behavior:'smooth'})}

render();setTimeout(scrollNow,300);

const stop=()=>{offs.forEach(f=>f());timers.forEach(clearInterval);if(pending){clearTimeout(saveT);opts.save(JSON.parse(JSON.stringify(S)))}};
// Cambios que llegan de otro equipo (tablet, teléfono). No se aplican si hay
// algo a medio editar aquí; la próxima revisión los vuelve a intentar.
stop.replace=d=>{if(!d||!d.ev||pending||edit||drag||document.activeElement&&/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))return false;
  S=d;S.top3=S.top3||{};S.notes=S.notes||{};S.inbox=S.inbox||[];S.ev=S.ev.filter(e=>e.type!=='refill');applyCfg();render();return true};
return stop;
}
