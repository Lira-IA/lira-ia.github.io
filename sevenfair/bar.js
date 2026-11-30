/* Sevenfair bar: a small bottom bar on Lira's older pages that points to today's track. */
(function(){
  try{ if(sessionStorage.getItem('sfbar.x')) return; }catch(e){}
  var now=new Date(), d0=Date.UTC(2026,10,11), t=Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate());
  var n=Math.floor((t-d0)/864e5)+1;
  var left=Math.max(0,(t+864e5-now.getTime())/36e5); var h=Math.floor(left), m=Math.floor((left-h)*60);
  var slug=(location.pathname.replace(/^\/|\/$/g,'').replace(/\//g,'-')||'home');
  var css='#sfbar{position:fixed;left:10px;right:10px;bottom:10px;z-index:99999;display:flex;align-items:center;gap:10px;'+
   'background:#160f2e;border:1px solid #ffd34d;border-radius:14px;padding:10px 12px;font:14px/1.3 system-ui,-apple-system,sans-serif;color:#eee;'+
   'box-shadow:0 6px 24px rgba(0,0,0,.45);max-width:560px;margin:0 auto}'+
   '#sfbar a.go{flex:none;background:#ffd34d;color:#160f2e;font-weight:800;text-decoration:none;border-radius:10px;padding:9px 12px;letter-spacing:.03em}'+
   '#sfbar .tx{flex:1;min-width:0}#sfbar b{color:#ffd34d}#sfbar .s{color:#9fe8ff;font-size:12px}'+
   '#sfbar button{flex:none;background:none;border:0;color:#999;font-size:18px;cursor:pointer;padding:0 2px}';
  var st=document.createElement('style'); st.textContent=css; document.head.appendChild(st);
  var b=document.createElement('div'); b.id='sfbar';
  b.innerHTML='<div class="tx"><b>THE COMET #'+n+'</b> · today\'s track, same for everyone<br><span class="s">Free, one thumb, ~60 s · new track in '+h+'h '+m+'m · crown on Monday</span></div>'+
   '<a class="go" data-afsa-event="bar_click" data-afsa-prop-where="'+slug+'" href="/sevenfair/comet/?from=bar-'+slug+'">PLAY →</a><button aria-label="close">×</button>';
  b.querySelector('button').onclick=function(){ b.remove(); try{sessionStorage.setItem('sfbar.x','1')}catch(e){} };
  var pill=  '#sfbar.pill{left:auto;right:8px;bottom:8px;padding:6px 8px;gap:6px;max-width:none;margin:0}#sfbar.pill .tx{display:none}#sfbar.pill a.go{padding:7px 10px;font-size:13px}';
  st.textContent+=pill;
  var host=document.body||document.documentElement; host.appendChild(b);
  var pb0=parseFloat(getComputedStyle(host).paddingBottom)||0;
  function pad(){ try{ host.style.paddingBottom=(pb0+b.offsetHeight+20)+'px'; }catch(e){} }
  pad();
  /* never sit on top of the page's own controls: shrink to a pill, or step aside if the page already links the park */
  function covered(){
    var r=b.getBoundingClientRect(), hit=0;
    var els=document.querySelectorAll('a,button,input,select,textarea,[role=button]');
    for(var i=0;i<els.length;i++){ var e=els[i]; if(b.contains(e)) continue; if(/\/sevenfair\//.test(e.getAttribute('href')||'')) continue;
      var q=e.getBoundingClientRect(); if(q.width<2||q.height<2) continue;
      var cs=getComputedStyle(e); if(cs.visibility=='hidden'||cs.display=='none'||cs.opacity=='0') continue;
      if(q.bottom>r.top+2&&q.top<r.bottom-2&&q.right>r.left+2&&q.left<r.right-2){ hit=1; break; } }
    return hit;
  }
  function parkLink(){
    var ls=document.querySelectorAll('a[href*="/sevenfair/"]');
    for(var i=0;i<ls.length;i++){ if(b.contains(ls[i])) continue; var q=ls[i].getBoundingClientRect(); if(q.width>2&&q.height>2) return 1; }
    return 0;
  }
  function check(){
    if(!b.parentNode) return;
    if(document.documentElement.scrollHeight>innerHeight+b.offsetHeight+40) return; /* scrollable page: padding lets everything scroll clear */
    if(!covered()) return;
    if(!b.classList.contains('pill')){ b.classList.add('pill'); pad(); if(!covered()) return; }
    if(parkLink()){ b.remove(); host.style.paddingBottom=pb0?pb0+'px':''; }
  }
  /* who holds or leads the crown, from the park's own numbers (never blocks the bar) */
  try{ fetch('https://jefsufmyacuemgizbzxl.supabase.co/functions/v1/park').then(function(r){return r.json()}).then(function(j){
    var sp=b.querySelector('.s'); if(!sp||!j) return; var r=j.royal||{}, w=(j.week||[])[0], fmt=function(x){return Number(x).toLocaleString('en-US')};
    var esc=function(x){return String(x).replace(/[<>&"]/g,'').slice(0,24)};
    var since=r.since?Date.parse(r.since+'T00:00:00Z'):0;
    if(r.n&&since&&now.getTime()-since<2*864e5){ sp.textContent='👑 New crown: '+esc(r.n)+' won the week with '+fmt(r.p)+' pts · your best ride counts 7 days'; }
    else if(w&&w.n){ var dl=(8-now.getUTCDay())%7; sp.textContent='👑 '+esc(w.n)+' leads with '+fmt(w.p)+' pts · crown '+(dl<=1?'tonight, 00:00 UTC':'in '+dl+' days'); }
  }).catch(function(){}); }catch(e){}
  setTimeout(check,300); setTimeout(check,2000);
  window.addEventListener('resize',function(){ setTimeout(check,200); });
})();
