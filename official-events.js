/* FITSTAT official sale listings, not ranking prices. */
(()=>{
 'use strict';
 const source='https://nutricostmall.co.kr/', key='fs-official-deals';
 const app=document.getElementById('app');if(!app||document.getElementById(key+'-css'))return;
 const add=(to,tag,name,text)=>{const el=document.createElement(tag);if(name)el.className=name;if(text!=null)el.textContent=text;to.append(el);return el};
 const style=add(document.head,'style');style.id=key+'-css';style.textContent='#fs-official-deals{margin:22px 0 30px;background:var(--card,#15181a);color:#f5f7f9;border:1px solid var(--line,#282c2f);border-radius:17px;padding:20px 23px;line-height:1.45}#fs-official-deals *{box-sizing:border-box}#fs-official-deals summary{display:flex;align-items:center;justify-content:space-between;gap:10px;cursor:pointer;list-style:none;font-size:16px;font-weight:720}#fs-official-deals summary::-webkit-details-marker{display:none}#fs-official-deals summary:after{content:"펼치기 +";flex:none;color:var(--hi,#c0fb49);font-size:13px}#fs-official-deals details[open]>summary:after{content:"접기 −"}#fs-official-deals b{color:var(--hi,#c0fb49)}#fs-official-deals small{display:block;color:#adb3bb;font-size:13px;margin:7px 0 0;font-weight:450}#fs-official-deals a{display:flex;justify-content:space-between;align-items:center;gap:14px;color:inherit;text-decoration:none;font-size:15px;font-weight:580;padding:14px 0;border-top:1px solid #303437;line-height:1.45}#fs-official-deals a:first-of-type{margin-top:15px}#fs-official-deals a:hover span{text-decoration:underline}#fs-official-deals strong{font-size:16px;white-space:nowrap}#fs-official-deals details+details{margin-top:16px}#fs-official-deals .fs-meta{margin-top:9px;color:#aeb4ba;font-size:12px}#fs-official-deals span{word-break:keep-all;overflow-wrap:anywhere}#fs-official-deals .fs-code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;border:1px dashed #5d666c;border-radius:8px;padding:5px 10px;letter-spacing:.03em;color:var(--hi,#c0fb49);font-size:14px}#fs-official-deals a small{font-size:12px;line-height:1.5}@media(max-width:580px){#fs-official-deals{padding:16px;margin-top:15px}#fs-official-deals a{font-size:13px;gap:9px}#fs-official-deals strong{font-size:14px;text-align:right}#fs-official-deals strong b{display:block}#fs-official-deals summary{font-size:15px}#fs-official-deals small{font-size:12px}}';
 const malls={'마이프로틴':'https://www.myprotein.co.kr/','BSN':'https://www.bsn.co.kr/','옵티멈뉴트리션':'https://www.optimumnutrition.com/'};
 const kst=t=>new Date(t+32400000).toISOString().slice(5,16).replace('T',' ');
 let data=null,last='',busy=false;
 function show(){
  const anchor=app.querySelector('#mine')||app.querySelector('.homeTools');if(!anchor)return;
  const now=Date.now(),ts=Date.parse(data?.checked),old=document.getElementById(key);
  const valid=data?.schema===1&&ts<=now+300000&&now-ts<16*3600000&&Array.isArray(data.events);
  const groups=valid?data.events.filter(g=>Date.parse(g.start)<=now&&now<Date.parse(g.end)&&Array.isArray(g.items)&&g.url?.startsWith(source+'pages/')):[];
  const codes=valid&&Array.isArray(data.codes)?data.codes.filter((c,i,a)=>c&&malls[c.mall]&&typeof c.url==='string'&&c.url.startsWith(malls[c.mall])&&/^https:\/\/[a-z0-9.]+\/[A-Za-z0-9_%\/.-]*$/.test(c.url)&&typeof c.code==='string'&&/^[A-Z0-9]{4,16}$/.test(c.code)&&typeof c.text==='string'&&c.text.length>5&&c.text.length<=120&&(c.cond==null||(typeof c.cond==='string'&&c.cond.length<=150))&&Date.parse(c.end)>now&&a.findIndex(x=>x&&x.mall===c.mall&&x.code===c.code)===i).slice(0,9):[];
  const sig=JSON.stringify([ts,groups,codes]);if(old&&last===sig)return;last=sig;
  const expanded=old?.querySelector('details[open]');old?.remove();if(!groups.length&&!codes.length)return;
  const box=document.createElement('section');box.id=key;box.setAttribute('aria-label','공식몰 할인');
  for(const sale of groups){
   const items=sale.items.filter(p=>typeof p.name==='string'&&/^https:\/\/nutricostmall\.co\.kr\/products\/[a-z0-9_%-]+$/i.test(p.url)&&Number.isInteger(p.price)&&p.price>0&&p.was>p.price&&Number.isInteger(p.rate)&&p.rate>0&&p.rate<100&&Math.abs(100*(1-p.price/p.was)-p.rate)<=1);
   if(!items.length)continue;
   const d=add(box,'details');if(expanded)d.open=true;
   const sum=add(d,'summary'),head=add(sum,'span');add(head,'b','','공식몰 할인');head.append('  ·  '+items.length+'개');
   const end=kst(Date.parse(sale.end)-1);add(head,'small','','뉴트리코스트 '+sale.title+'  ·  '+(end.endsWith('23:59')?end.slice(0,5):end)+'까지');
   for(const p of items){const link=add(d,'a');link.href=p.url;link.target='_blank';link.rel='noopener noreferrer';add(link,'span','',p.name);const cost=add(link,'strong');add(cost,'b','',p.rate+'%  ');cost.append(' '+p.price.toLocaleString('ko-KR')+'원')}
   add(d,'small','','행사 페이지 표시가 · 배송비 별도 · 재고와 옵션은 공식몰에서 확인하세요.');
  }
  if(codes.length){
   const d=add(box,'details');if(expanded)d.open=true;
   const sum=add(d,'summary'),head=add(sum,'span');add(head,'b','','공식몰 할인 코드');head.append('  ·  '+codes.length+'개');
   add(head,'small','',[...new Set(codes.map(c=>c.mall))].join(' · ')+'  ·  각 공식몰 안내 페이지 기준');
   for(const c of codes){const link=add(d,'a');link.href=c.url;link.target='_blank';link.rel='noopener noreferrer';const info=add(link,'span','',c.mall+'  ·  '+c.text);const stop=Date.parse(c.end),end=kst(stop-1);add(info,'small','',(end.endsWith('23:59')?end.slice(0,5):kst(stop))+'까지'+(c.cond?'  ·  '+c.cond:''));const tag=add(link,'strong');add(tag,'b','fs-code',c.code)}
   add(d,'small','','공식몰 안내 페이지에 적힌 코드와 조건 그대로입니다. 적용 대상과 최종 결제가는 공식몰 결제 단계에서 확인하세요. 가성비 순위와 가격 이력에는 반영하지 않았습니다.');
  }
  if(!box.children.length)return;
  add(box,'div','fs-meta',kst(ts)+' KST 확인 · 가성비 순위와 별도');anchor.after(box);
 }
 async function load(){if(busy)return;busy=true;try{const r=await fetch('./events.json',{cache:'no-store',credentials:'omit'});if(r.ok){const incoming=await r.json();if(incoming.schema===1)data=incoming}}catch{}finally{busy=false;show()}}
 new MutationObserver(show).observe(app,{childList:true});document.addEventListener('visibilitychange',()=>{if(!document.hidden){show();load()}});setInterval(show,30000);setInterval(()=>{if(!document.hidden)load()},15*60000);load();
})();
