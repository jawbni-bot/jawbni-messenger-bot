// صفحة أخبار هسبريس: كتجيب الأخبار من /api/news وكتعرضهم فكارتات
const L=document.getElementById('list'), U=document.getElementById('upd');
let tries=0;
function esc(s){return String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
function card(it){
  return '<a class="card glass" href="/article.html?id='+encodeURIComponent(it.id)+'">'+
    (it.image?'<img loading="lazy" src="'+esc(it.image)+'" alt="" referrerpolicy="no-referrer">':'')+
    '<div class="bd"><h2>'+esc(it.title)+'</h2>'+
    (it.summary?'<p>'+esc(it.summary)+'</p>':'<p class="wait"><span class="spin"></span>كنلخصو بالدارجة...</p>')+
    '<span class="src">المصدر: <b>هسبريس</b></span>'+
    '</div></a>';
}
async function load(first){
  try{
    const r=await fetch('/api/news',{cache:'no-store'});
    const j=await r.json();
    if(!j.items){throw new Error(j.error||'x');}
    L.innerHTML=j.items.map(card).join('');
    U.textContent='آخر تحديث: '+new Date(j.updated).toLocaleTimeString('ar-MA',{hour:'2-digit',minute:'2-digit'})+' — المصدر: هسبريس';
    const missing=j.items.some(x=>!x.summary);
    if(missing && tries<6){tries++; setTimeout(()=>load(false), 7000);}
    if(missing && tries>=6){document.querySelectorAll('.wait').forEach(el=>{el.textContent='ما قدرتش نلخص هاد الخبر دابا. عاود جرب من بعد شوية.';});}
  }catch(e){
    if(first) L.innerHTML='<p class="wait">ما قدرناش نجيبو الأخبار دابا. عاود جرب من بعد شوية.</p>';
  }
}
load(true);
setInterval(()=>load(false), 5*60*1000);
