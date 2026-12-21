{
const $=i=>document.getElementById(i), esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const F={petrol:'Petrol',diesel:'Diesel',ev:'Electric'}, KWH={petrol:8.9,diesel:10,ev:1};
const nf=(n,d=1)=>Number(n).toLocaleString('en-IN',{minimumFractionDigits:d,maximumFractionDigits:d}), rs=(n,d=0)=>'₹'+nf(n,d);
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const dt=(s,y)=>new Date(s+'T00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',...(y?{year:'numeric'}:{})});
const unit=v=>v.fuel==='ev'?'kWh':'L', eu=v=>'km/'+unit(v), nid=k=>k+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const KEY='milestone-v1';
let items=[], mode='load', cur=null, ev=null, ee=null, all=false;
const V=()=>items.filter(x=>x.kind==='v').sort((a,b)=>a.made-b.made), E=()=>items.filter(x=>x.kind==='e'), veh=()=>V().find(v=>v.id===cur);

/* ---- storage ---- */
async function put(list){
  const old=items; const ids=new Set(list.map(x=>x.id)); items=items.filter(x=>!ids.has(x.id)).concat(list); render();
  return commit(old);
}
async function drop(list){
  const old=items; const ids=new Set(list.map(x=>x.id)); items=items.filter(x=>!ids.has(x.id)); render();
  return commit(old);
}
function commit(old){
  if(mode==='sample')return true;
  try{localStorage.setItem(KEY,JSON.stringify(items));navigator.storage?.persist?.();return true}
  catch(e){items=old;render();toast('That didn’t save. Your browser may be blocking storage or out of space.');return false}
}
function valid(x){
  if(!x||typeof x.id!=='string'||!/^[\w-]{1,60}$/.test(x.id))return false;
  if(x.kind==='v')return typeof x.name==='string'&&Object.hasOwn(F,x.fuel)&&Number.isFinite(x.made)&&(x.fuel!=='ev'||x.cap>0);
  return x.kind==='e'&&typeof x.vid==='string'&&/^\d{4}-\d\d-\d\d$/.test(x.date)&&[x.odo,x.qty,x.cost].every(Number.isFinite)&&x.qty>0;
}
function boot(){
  try{items=JSON.parse(localStorage.getItem(KEY)||'[]').filter(valid)}catch(e){items=[]}
  mode='local';render();
}
let mine=[];

/* ---- sample, kept in memory only ---- */
function sample(){
  mine=items; mode='sample'; items=[];
  const day=n=>{const d=new Date();d.setDate(d.getDate()-n);return iso(d)};
  const mk=(id,name,fuel,odo,rate,eff,step,cap)=>{items.push({kind:'v',id,name,fuel,cap:cap||null,made:items.length});
    let soc=80;eff.forEach((f,i)=>{const km=i?step+((i*37)%5-2)*step*.06:0;odo+=Math.round(km);const s=fuel==='ev'?[80,90,80,100,80,85][i%6]:null;
      const q=i?+(km/f+(cap?cap*(s-soc)/100:0)).toFixed(2):+(step/f).toFixed(2);soc=s||0;
      items.push({kind:'e',id:id+'-'+i,vid:id,date:day((eff.length-1-i)*12+2),odo,qty:q,cost:Math.round(q*rate),full:true,soc:s,missed:false})})};
  mk('s1','City hatchback','petrol',21840,106,[17,16.8,17.9,16.2,18.4,18.1,17.2,18.9,18.6],470);
  mk('s2','Highway SUV','diesel',48210,95,[14,13.6,14.4,14.9,13.8,15.1,14.6,15.3],640);
  mk('s3','Electric hatchback','ev',9120,9,[7,7.1,6.7,7.4,6.9,7.3,7.6,7.2,7.5],150,30);
  cur='s1';all=false;render();scrollTo(0,0);
}
function leave(){mode='local';items=mine;cur=null;render();if(!V().length)openV()}

/* ---- drawing ---- */
function render(){
  if(mode==='load')return;
  const vs=V(); if(!vs.some(v=>v.id===cur))cur=vs[0]?.id||null;
  const v=veh(), has=!!v;
  $('empty').hidden=has;$('eb').hidden=false;$('hero').hidden=!has;$('hist').hidden=!has;$('cmp').hidden=!has;$('data').hidden=mode==='sample';
  $('eh').textContent='Know what every kilometre costs';$('ep').textContent='Log the odometer and the litres or kWh each time you fill up or charge. You get the real mileage and the cost per km for petrol, diesel and electric.';
  $('note').hidden=mode!=='sample';
  $('nt').textContent='Sample vehicles, readings and prices. Changes here aren’t saved.';
  $('dp').textContent='Your log stays on this device and is never uploaded. Clearing the browser’s site data erases it, so save a backup now and then.';
  $('tabs').innerHTML=vs.map(x=>`<button data-v="${esc(x.id)}" aria-pressed="${x.id===cur}">${esc(x.name)}</button>`).join('')+(has?'<button data-a="newv">Add vehicle</button>':'');
  if(!has)return;
  const s=summary(v,E()), es=E().filter(e=>e.vid===v.id).sort((a,b)=>b.odo-a.odo), last=s.segs.at(-1), charge=v.fuel==='ev'?'charge':'fill-up';
  $('cap').setAttribute('fill',{petrol:'#c2410c',diesel:'#1d4ed8',ev:'#0f7a54'}[v.fuel]);$('sf').textContent=F[v.fuel];
  $('sn').textContent=s.eff?nf(s.eff):'–';$('su').textContent=eu(v)+(s.eff?' average':'');
  $('vn').textContent=v.name;
  $('vs').textContent=s.eff?'':es.length?(v.fuel==='ev'?'One more charge and your mileage appears here.':'Mileage appears once you have logged two full tanks.'):`Log your first ${charge} to set the starting point.`;
  $('dl').innerHTML=(s.eff?[['Latest',nf(last.eff)+' '+eu(v)],['Running cost',rs(s.cpk,2)+' per km'],['Best',nf(Math.max(...s.segs.map(x=>x.eff)))+' '+eu(v)],['Distance measured',nf(s.km,0)+' km']]:[]).map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  $('addb').textContent='Add '+charge;
  $('hh').textContent=v.fuel==='ev'?'Every charge':'Every fill-up';
  $('hp').textContent=es.length?(s.segs.length>1?eu(v)+' at each reading. The dashed line is your average.':''):'Nothing logged yet.';
  $('cw').hidden=s.segs.length<2;document.querySelector('#hist table').hidden=!es.length;
  $('th').innerHTML=['Date','Odometer',v.fuel==='ev'?'Charged':'Filled','Paid','Mileage','Edit'].map(x=>`<th>${x}</th>`).join('');
  const eff=Object.fromEntries(s.segs.map(x=>[x.id,x.eff])), shown=all?es:es.slice(0,8);
  $('tb').innerHTML=shown.map(e=>`<tr>${[dt(e.date,1),nf(e.odo,0)+' km',nf(e.qty,2)+' '+unit(v)+(v.fuel==='ev'?', to '+nf(e.soc,0)+'%':e.full?'':', partial'),rs(e.cost),eff[e.id]?nf(eff[e.id])+' '+eu(v):'Not measured',`<button data-e="${esc(e.id)}" aria-label="Edit ${dt(e.date,1)}">Edit</button>`].map((c,i)=>`<td data-l="${$('th').children[i].textContent}">${c}</td>`).join('')}</tr>`).join('');
  $('more').hidden=all||es.length<=8;$('more').textContent=`Show all ${es.length}`;
  chart();compare();
}
let pts=[];
function chart(){
  const v=veh(), W=$('ch').clientWidth; if(!v||!W)return;
  const {segs,eff}=summary(v,E()), H=250, L=40, R=56, T=16, B=28, col=`var(--${v.fuel})`; if(segs.length<2)return;
  const ys=segs.map(s=>s.eff), pad=(Math.max(...ys)-Math.min(...ys))*.25||1, lo=Math.max(0,Math.min(...ys)-pad), hi=Math.max(...ys)+pad;
  const t=s=>+new Date(s.date+'T00:00'), t0=t(segs[0]), t1=t(segs.at(-1)), even=t0===t1;
  const X=(s,i)=>L+(W-L-R)*(even?i/(segs.length-1):(t(s)-t0)/(t1-t0)), Y=y=>T+(H-T-B)*(hi-y)/(hi-lo);
  pts=segs.map((s,i)=>({x:X(s,i),y:Y(s.eff),s}));
  const grid=[0,1,2,3].map(i=>lo+(hi-lo)*i/3);
  $('ch').innerHTML=grid.map(g=>`<line x1="${L}" x2="${W-R}" y1="${Y(g)}" y2="${Y(g)}" stroke="var(--line)"/><text x="0" y="${Y(g)+4}">${nf(g)}</text>`).join('')+
  `<line x1="${L}" x2="${W-R}" y1="${Y(eff)}" y2="${Y(eff)}" stroke="var(--soft)" stroke-dasharray="5 5"/><polyline points="${pts.map(p=>p.x+','+p.y).join(' ')}" fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round"/>`+
  pts.map(p=>`<circle cx="${p.x}" cy="${p.y}" r="5" fill="${col}" stroke="var(--bg)" stroke-width="2"/>`).join('')+
  `<text x="${pts.at(-1).x+10}" y="${pts.at(-1).y+5}" style="fill:var(--ink);font-weight:800;font-size:15px">${nf(ys.at(-1))}</text><text x="${L}" y="${H-4}">${dt(segs[0].date)}</text><text x="${W-R}" y="${H-4}" text-anchor="end">${dt(segs.at(-1).date)}</text><line id="xh" y1="${T}" y2="${H-B}" stroke="var(--soft)" visibility="hidden"/>`;
}
const hover=e=>{ if(!pts.length)return; const x=e.clientX-$('ch').getBoundingClientRect().left, p=pts.reduce((a,b)=>Math.abs(b.x-x)<Math.abs(a.x-x)?b:a), v=veh(), h=$('xh'), t=$('tip');
  h.setAttribute('x1',p.x);h.setAttribute('x2',p.x);h.setAttribute('visibility','visible');t.hidden=false;
  t.innerHTML=`<b>${nf(p.s.eff)} ${eu(v)}</b><br>${dt(p.s.date,1)}<br>${nf(p.s.km,0)} km, ${rs(p.s.cost/p.s.km,2)} per km`;
  t.style.left=Math.max(0,Math.min(p.x-t.offsetWidth/2,$('ch').clientWidth-t.offsetWidth))+'px'};
$('ch').addEventListener('pointermove',hover);$('ch').addEventListener('pointerdown',hover);
$('ch').addEventListener('pointerleave',()=>{$('tip').hidden=true;$('xh')?.setAttribute('visibility','hidden')});
const ro=new ResizeObserver(chart);ro.observe($('ch'));

function compare(){
  const km=Math.max(0,+$('mk').value||0), rows=V().map(v=>({v,...summary(v,E())})).filter(r=>r.cpk!=null).sort((a,b)=>a.cpk-b.cpk), max=Math.max(...rows.map(r=>r.cpk),.0001);
  $('bars').innerHTML=rows.map(r=>`<div class="bar"><p><b>${esc(r.v.name)} (${F[r.v.fuel].toLowerCase()})</b><b>${rs(r.cpk*km)} a month</b></p><i style="width:${r.cpk/max*100}%;background:var(--${r.v.fuel})"></i><small>${rs(r.cpk,2)} per km, ${nf(r.eff)} ${eu(r.v)}, ${nf(r.units*KWH[r.v.fuel]/r.km*100,0)} kWh of energy per 100 km</small></div>`).join('')||'<p style="margin-top:14px">Your vehicles appear here once they have a measured mileage.</p>';
  const a=rows[0], z=rows.at(-1);
  $('save').textContent=rows.length>1?`${a.v.name} costs ${rs((z.cpk-a.cpk)*km)} a month less to run than ${z.v.name}.`:rows.length?'Add a second vehicle to compare running costs.':'';
}
$('mk').addEventListener('input',compare);

/* ---- forms ---- */
const num=i=>$(i).value.trim()===''?NaN:+$(i).value;
function openV(id){
  ev=id||null;const v=items.find(x=>x.id===ev);$('dvh').textContent=v?'Edit vehicle':'Add a vehicle';
  $('v-name').value=v?.name||'';$('v-fuel').value=v?.fuel||'petrol';$('v-cap').value=v?.cap||'';$('v-fuel').disabled=!!v&&E().some(e=>e.vid===v.id);
  $('delv').hidden=!v;$('ver').textContent='';fuelUI();$('dv').showModal();
}
const fuelUI=()=>$('capl').hidden=$('v-fuel').value!=='ev';$('v-fuel').addEventListener('change',fuelUI);
$('fv').addEventListener('submit',async e=>{e.preventDefault();
  const name=$('v-name').value.trim(), fuel=$('v-fuel').value, cap=num('v-cap');
  if(!name)return $('ver').textContent='Give the vehicle a name.';
  if(fuel==='ev'&&!(cap>0&&cap<1000))return $('ver').textContent='Enter the battery size in kWh.';
  const o=items.find(x=>x.id===ev), v={kind:'v',id:o?.id||nid('v'),name,fuel,cap:fuel==='ev'?cap:null,made:o?.made??Date.now()};
  cur=v.id;all=false;$('dv').close();await put([v]);
});
function openE(id){
  const v=veh();ee=id||null;const e=items.find(x=>x.id===ee), el=v.fuel==='ev', prev=E().filter(x=>x.vid===v.id).sort((a,b)=>b.odo-a.odo)[0];
  $('deh').textContent=(e?'Edit ':'Add ')+(el?'charge':'fill-up')+' for '+v.name;
  $('e-date').value=e?.date||iso(new Date());$('e-date').max=iso(new Date());$('e-odo').value=e?.odo??'';$('e-qty').value=e?.qty??'';$('e-cost').value=e?.cost??'';$('e-soc').value=e?.soc??'';$('e-full').checked=e?!!e.full:true;$('e-miss').checked=!!e?.missed;
  $('ql').textContent=el?'Energy added (kWh)':'Litres filled';$('socl').hidden=!el;$('fulll').hidden=el;$('msl').textContent=el?'I skipped logging a charge before this one':'I skipped logging a fill-up before this one';
  $('last').textContent=!e&&prev?`Last reading: ${nf(prev.odo,0)} km on ${dt(prev.date)}`:'';$('dele').hidden=!e;$('eer').textContent='';rate();$('de').showModal();
}
const rate=()=>{const q=num('e-qty'),c=num('e-cost');$('rate').textContent=q>0&&c>0?`${rs(c/q,2)} per ${unit(veh())}`:''};
$('e-qty').addEventListener('input',rate);$('e-cost').addEventListener('input',rate);
$('fe').addEventListener('submit',async x=>{x.preventDefault();
  const v=veh(), el=v.fuel==='ev', e={kind:'e',id:ee||nid('e'),vid:v.id,date:$('e-date').value,odo:num('e-odo'),qty:num('e-qty'),cost:num('e-cost'),full:el?true:$('e-full').checked,soc:el?num('e-soc'):null,missed:$('e-miss').checked};
  const bad=m=>$('eer').textContent=m, others=E().filter(o=>o.vid===v.id&&o.id!==e.id);
  if(!e.date||e.date>iso(new Date()))return bad('Pick a date that isn’t in the future.');
  if(!(e.odo>=0))return bad('Enter the odometer reading.');
  if(!(e.qty>0))return bad(el?'Enter the kWh added.':'Enter the litres filled.');
  if(!(e.cost>=0))return bad('Enter the amount paid, or 0 if it was free.');
  if(el&&!(e.soc>0&&e.soc<=100))return bad('Enter the battery level after charging, from 1 to 100.');
  const c=others.find(o=>o.odo===e.odo||(o.date<e.date&&o.odo>e.odo)||(o.date>e.date&&o.odo<e.odo));
  if(c)return bad(`This doesn’t fit your reading of ${nf(c.odo,0)} km on ${dt(c.date,1)}. Check the date and odometer.`);
  $('de').close();
  if(await put([e])){const s=segments(v,E()).find(s=>s.id===e.id);toast(s?`Saved. ${nf(s.eff)} ${eu(v)} over ${nf(s.km,0)} km.`:'Saved.')}
});
let tm;function toast(m,undo){$('tt').textContent=m;$('tu').hidden=!undo;$('tu').onclick=()=>{$('toast').hidden=true;undo()};$('toast').hidden=false;clearTimeout(tm);tm=setTimeout(()=>$('toast').hidden=true,undo?9000:4500)}

/* ---- backup ---- */
function give(filename,data){
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:filename.endsWith('.csv')?'text/csv':'application/json'}));
  a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
const cell=s=>{s=String(s);if(/^[=+\-@]/.test(s))s="'"+s;return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
function csv(){const r=[['Vehicle','Fuel','Date','Odometer km','Quantity','Unit','Paid INR','Full tank','Battery % after','Skipped entry before','Mileage','Mileage unit']];
  for(const v of V()){const m=Object.fromEntries(segments(v,E()).map(s=>[s.id,s.eff.toFixed(2)]));E().filter(e=>e.vid===v.id).sort((a,b)=>a.odo-b.odo).forEach(e=>r.push([v.name,F[v.fuel],e.date,e.odo,e.qty,unit(v),e.cost,v.fuel==='ev'?'':e.full?'yes':'no',e.soc??'',e.missed?'yes':'no',m[e.id]||'',eu(v)]))}
  return r.map(x=>x.map(cell).join(',')).join('\n')}
$('file').addEventListener('change',async()=>{const f=$('file').files[0];$('file').value='';if(!f)return;
  try{const j=JSON.parse(await f.text()), l=j.items.filter(valid);if(!l.length)throw 0;if(await put(l))toast(`Restored ${l.filter(x=>x.kind==='v').length} vehicles and ${l.filter(x=>x.kind==='e').length} entries.`)}
  catch(e){toast('That isn’t a Milestone backup file.')}});

const act={newv:()=>openV(),editv:()=>openV(cur),newe:()=>openE(),sample,leave,more:()=>{all=true;render()},close:()=>{$('dv').close();$('de').close()},
  dele:()=>{const e=items.find(x=>x.id===ee);$('de').close();drop([e]).then(k=>k&&toast('Entry deleted.',()=>put([e])))},
  delv:()=>{const l=items.filter(x=>x.id===ev||x.vid===ev);$('dv').close();drop(l).then(k=>k&&toast('Vehicle and its entries deleted.',()=>put(l)))},
  json:()=>give('milestone-backup-'+iso(new Date())+'.json',JSON.stringify({app:'milestone',version:1,items},null,1)),csv:()=>give('milestone-log.csv','\ufeff'+csv()),imp:()=>$('file').click()};
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.a)act[b.dataset.a]();else if(b.dataset.v){cur=b.dataset.v;all=false;render()}else if(b.dataset.e)openE(b.dataset.e)});

/* ---- install and offline ---- */
let ask=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();ask=e;$('inst').hidden=false});
addEventListener('appinstalled',()=>$('inst').hidden=true);
act.install=async()=>{if(!ask)return;ask.prompt();await ask.userChoice;ask=null;$('inst').hidden=true};
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
addEventListener('storage',e=>{if(e.key===KEY&&mode==='local')boot()});
boot();
}
