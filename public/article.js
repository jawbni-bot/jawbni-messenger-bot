// صفحة المقال: كتجيب النسخة الطويلة بالدارجة من /api/news/article
const id=new URLSearchParams(location.search).get('id')||'';
const W=document.getElementById('body');
function esc(s){return String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
function render(a){
  const ps=(a.body||'').split(/\n{2,}/).map(x=>x.trim()).filter(Boolean).map(x=>'<p>'+esc(x)+'</p>').join('');
  W.innerHTML=
    (a.image?'<div class="hero"><img src="'+esc(a.image)+'" alt="" referrerpolicy="no-referrer"></div>':'')+
    '<h1>'+esc(a.title)+'</h1>'+
    '<p class="date">'+esc((a.published||'').replace('GMT','').replace('+0000','').trim())+'</p>'+
    '<article class="card glass">'+(ps||'<p class="wait">ما قدرتش نكتب هاد الخبر دابا.</p>')+
    '<p class="src">المصدر: <a href="'+esc(a.url||'')+'" target="_blank" rel="noopener">هسبريس</a></p></article>';
  document.title=a.title+' - جاوبني';
}
async function load(){
  if(!id){W.innerHTML='<p class="wait">ما لقيتش هاد الخبر.</p>';return;}
  try{
    const r=await fetch('/api/news/article?id='+encodeURIComponent(id),{cache:'no-store'});
    const a=await r.json();
    if(a.error){W.innerHTML='<p class="wait">'+esc(a.error)+'</p>';return;}
    if(!a.body){W.innerHTML='<p class="wait"><span class="spin"></span>كنكتب الخبر بالدارجة... هادشي كياخد شي 20 ثانية.</p>';setTimeout(load,6000);return;}
    render(a);
  }catch(e){W.innerHTML='<p class="wait">ما قدرتش نجيب هاد الخبر دابا. عاود جرب من بعد شوية.</p>';}
}
load();
