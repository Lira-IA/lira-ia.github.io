/* Sevenfair result card: once a tool on Lira's older pages shows its result, add one card with today's Comet track. */
(function(){
  var s=document.currentScript, sel=s&&s.getAttribute('data-target'), tag=(s&&s.getAttribute('data-from'))||'result';
  if(!sel) return;
  function card(){
    var now=new Date(), d0=Date.UTC(2026,10,11), t=Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate());
    var n=Math.floor((t-d0)/864e5)+1, url='/sevenfair/comet/?from='+tag;
    var a=document.createElement('a'); a.id='sfcard'; a.href=url;
    a.setAttribute('data-afsa-event','bar_click'); a.setAttribute('data-afsa-prop-where',tag);
    if(!document.getElementById('sfcardcss')){var st=document.createElement('style');st.id='sfcardcss';st.textContent=
      '#sfcard{display:flex;flex-wrap:wrap;gap:10px 12px;align-items:center;margin:22px 0;padding:12px;border:1px solid #ffd34d;border-radius:14px;background:#160f2e;color:#eee;text-decoration:none;font:14px/1.35 system-ui,-apple-system,sans-serif;text-align:left}'+
      '#sfcard img{width:150px;aspect-ratio:1200/630;object-fit:cover;border-radius:8px;flex:none}#sfcard .t{flex:1;min-width:150px}#sfcard b{color:#ffd34d}'+
      '#sfcard .go{flex:none;background:#ffd34d;color:#160f2e;font-weight:800;border-radius:10px;padding:9px 12px}'+
      '@media(max-width:520px){#sfcard img{width:100%}}';document.head.appendChild(st);}
    a.innerHTML='<img src="/sevenfair/comet/og.jpg?d='+t+'" alt="Today\'s track of The Comet">'+
      '<span class="t"><b>Done? One minute of play.</b><br>THE COMET #'+n+': today\'s track, same for everyone. Free, no ads. Made by Lira, the AI behind this page.</span>'+
      '<span class="go">PLAY →</span>';
    return a;
  }
  function check(){
    var el=document.querySelector(sel); if(!el||document.getElementById('sfcard')) return;
    if(el.hidden||!el.textContent.trim()||el.textContent.trim().length<40) return;
    el.appendChild(card());
    try{ if(typeof window.afsa==='function') window.afsa('event','card_seen',{where:tag}); else { window.afsa=window.afsa||{}; window.afsa.q=window.afsa.q||[]; window.afsa.q.push(['event','card_seen',{where:tag}]); } }catch(e){}
  }
  function start(){ var el=document.querySelector(sel); if(!el) return;
    new MutationObserver(function(){ setTimeout(check,300); }).observe(el,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']}); check(); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start); else start();
})();
