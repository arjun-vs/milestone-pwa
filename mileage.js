/* ---- mileage maths: no DOM, easy to port to Kotlin later ---- */
function segments(v, entries){
  const es=entries.filter(e=>e.vid===v.id).sort((a,b)=>a.odo-b.odo), out=[];
  if(v.fuel==='ev'){
    // energy used = energy added - change in what the battery holds
    es.forEach((e,i)=>{const p=es[i-1]; if(!p||e.missed)return;
      const used=e.qty-v.cap*(e.soc-p.soc)/100, km=e.odo-p.odo;
      if(used>0&&km>0)out.push({id:e.id,date:e.date,km,units:used,cost:used*e.cost/e.qty,eff:km/used});});
  }else{
    let start=null,q=0,c=0;
    for(const e of es){
      if(e.missed)start=null;
      if(start){q+=e.qty;c+=e.cost}
      if(e.full){if(start)out.push({id:e.id,date:e.date,km:e.odo-start.odo,units:q,cost:c,eff:(e.odo-start.odo)/q});start=e;q=0;c=0}
    }
  }
  return out;
}
function summary(v, entries){
  const segs=segments(v,entries), s=k=>segs.reduce((a,x)=>a+x[k],0), km=s('km'), units=s('units');
  return {segs,km,units,eff:units?km/units:null,cpk:km?s('cost')/km:null};
}
if(typeof module!=='undefined')module.exports={segments,summary};
