/* 全班共戰「兩組攻防對戰」（raid_rooms.mode='duel'）的大螢幕程式，2026-12-31。
   在 raid-host.js 之後載入，共用它的 SET、G、rpc、api、show、SFX、AV、R3D 等；樣式 assets/duel.css，SQL tools/sql/duel.sql。
   流程：開房間 → 老師點座號分成紅隊、藍隊（raid_duel_setup）→ 每一次攻防 raid_duel_turn（兩隊同時作答）→ 時間到 raid_duel_resolve
   （攻擊＝攻擊方答對題數、防禦＝防守方答對題數，攻擊大於防禦扣掉相差的點數）→ 換邊；一隊沒血或攻防次數打完 → raid_duel_finish。
   「換兩組再打一場」開新房間，用 raid_duel_next 讓舊房間的平板自動跟過去。 */
(function(){
var D=null; /* {red,blue,first,brush,max,h,lastId,anim,busy} */
var CN=['','<span class="rt">紅隊</span>','<span class="bt">藍隊</span>'];
var SEATS={}; /* 班級 → 座號數 */
function other(t){return 3-t}
function atkOf(n){return n%2===1?D.first:other(D.first)}
function total(){var d=D.h&&D.h.duel;return 2*((d&&d.turns)||SET.dturns)}
function list(t){return t===1?D.red:D.blue}
function joinedOf(t){return list(t).filter(function(s){return G.seats.indexOf(s)>=0})}

/* 開房間：keep＝上一場的分組（換兩組再打一場） */
function create(keep){
  var b=$('bCreate');b.disabled=true;$('setMsg').textContent='建立中…';
  var red=keep?keep.red:[],blue=keep?keep.blue:[],first=keep?keep.first:1;
  return api('rest/v1/raid_rooms',{game:PK.code||'u2',rounds:12,mode:'duel',class_name:CLASS||null,teams:0,banks:bankVal(),
    duel:{hp:SET.dhp,secs:SET.dsecs,turns:SET.dturns,red:red,blue:blue,first:first}}).then(function(d){
    var room=d[0];
    G={room:room.id,mode:'duel',list:[],stats:[],seats:[],phase:'lobby',lastId:0};
    D={red:red.slice(),blue:blue.slice(),first:first,brush:1,max:Math.max(SEATS[CLASS]||25,1),h:null,anim:false,busy:false,lastId:0};
    reset3d();if(window.AVATAR){AVATAR.lib().catch(function(){});AV.t=0}
    var url=new URL('../raid.html?r='+room.id,location.href).href;
    $('dRoom').textContent=room.id;$('dUrl').textContent=url;$('dBank').textContent='題目範圍：'+bankText();
    try{var q=qrcode(0,'M');q.addData(url);q.make();$('dQr').innerHTML=q.createSvgTag({cellSize:8,margin:2,scalable:true})}catch(e){$('dQr').textContent='QR Code 產生失敗，請學生輸入網址。'}
    if(window.CLS_LIVE&&window.CLS_LIVE.push&&window.CLS_LIVE.id)window.CLS_LIVE.push('raid.html?r='+room.id,document.title);
    fetchSeats();drawPick();show('scrDuelLobby');poll();SFX.show();
    return room.id;
  }).catch(function(e){b.disabled=false;$('setMsg').textContent='建立失敗，請確認網路與老師帳號後再試一次。';throw e});
}
function fetchSeats(){
  if(!CLASS||SEATS[CLASS])return;var c=CLASS;
  window.CLS.api('rest/v1/class_list?select=name,seats').then(function(r){return r.json()}).then(function(l){(l||[]).forEach(function(x){SEATS[x.name]=x.seats});if(D&&CLASS===c&&G&&G.phase==='lobby'){D.max=SEATS[c]||25;drawPick()}}).catch(function(){});
}
function poll(){stopPoll();G.poll=setInterval(tick,1000);tick()}
function tick(){
  if(!G||G.mode!=='duel'||D.busy)return;var room=G.room;
  rpc('raid_duel_host',{p_room:room}).then(function(h){if(!G||G.room!==room||!h||D.busy)return;take(h)}).catch(function(){});
}
function take(h){
  var old=G.seats.join();G.seats=h.seats||[];D.h=h;loadAv();sync();
  if(G.phase==='lobby'){if(old!==G.seats.join())drawPick();return}
  if(G.phase==='play'){live(h);if(h.status==='play'&&h.left===0)resolve(false);else if(h.status==='reveal')reveal(h)}
}
function sync(){
  if(!G||G.r3d!=='on')return;
  R3D.players([1,2].reduce(function(a,t){return a.concat(joinedOf(t).map(function(s){return {seat:s,team:t}}))},[]),AV.map);
}
/* raid-host.js 的 sync3d 不認得這個模式（角色清單讀好時會呼叫它） */
var sync0=window.sync3d;window.sync3d=function(){if(G&&G.mode==='duel')sync();else sync0()};

/* ---------- 選隊員 ---------- */
function drawPick(){
  var g=$('dSeats'),max=Math.max(D.max,G.seats.length?G.seats[G.seats.length-1]:0,Math.max.apply(null,D.red.concat(D.blue,0))),h='';
  if(g.children.length!==max){for(var i=1;i<=max;i++)h+='<button type="button" data-s="'+i+'">'+i+'</button>';g.innerHTML=h}
  [].forEach.call(g.children,function(b){var s=+b.dataset.s,t=D.red.indexOf(s)>=0?1:D.blue.indexOf(s)>=0?2:0,on=G.seats.indexOf(s)>=0;
    b.className=(on?'in':'')+(t?' tc'+t:'');b.setAttribute('aria-label',s+' 號，'+(t?TN[t]:'沒有上場')+(on?'':'，平板還沒加入'))});
  [].forEach.call($('dBrush').children,function(b){b.setAttribute('aria-checked',String(+b.dataset.t===D.brush))});
  [].forEach.call($('dFirst').children,function(b){b.setAttribute('aria-pressed',String(+b.dataset.v===D.first))});
  [1,2].forEach(function(t){var L=list(t).slice().sort(function(a,b){return a-b});$('dN'+t).textContent=TN[t]+' '+L.length+' 人';$('dL'+t).textContent=L.length?L.join('、')+' 號':'還沒有隊員'});
  $('dJoined').textContent='已加入 '+G.seats.length+' 台平板';
  var miss=D.red.concat(D.blue).filter(function(s){return G.seats.indexOf(s)<0}).sort(function(a,b){return a-b}),w=[];
  if(D.red.length&&D.blue.length&&D.red.length!==D.blue.length)w.push('兩隊人數不一樣（'+D.red.length+' 比 '+D.blue.length+'），人多的一隊會比較容易贏。');
  if(miss.length)w.push('平板還沒加入：'+miss.join('、')+' 號。');
  $('dWarn').hidden=!w.length;$('dWarn').textContent=w.join(' ');
  $('dStart').disabled=!(joinedOf(1).length&&joinedOf(2).length);
}
function save(){var g=G;return rpc('raid_duel_setup',{p_room:g.room,p_red:D.red,p_blue:D.blue,p_first:D.first})}
var saveT=null;
function changed(){drawPick();clearTimeout(saveT);saveT=setTimeout(function(){if(G&&G.phase==='lobby')save().catch(function(){})},400)}
$('dSeats').addEventListener('click',function(e){var b=e.target.closest('button');if(!b||!D)return;var s=+b.dataset.s,was=D.red.indexOf(s)>=0?1:D.blue.indexOf(s)>=0?2:0;
  D.red=D.red.filter(function(x){return x!==s});D.blue=D.blue.filter(function(x){return x!==s});
  if(D.brush!==was)list(D.brush).push(s);SFX.tick();changed()});
$('dBrush').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;D.brush=+b.dataset.t;drawPick()});
$('dClear').addEventListener('click',function(){D.red=[];D.blue=[];changed()});
$('dFirst').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;D.first=+b.dataset.v;changed()});
function toSetup(){stopPoll();reset3d();if(D)clearTimeout(saveT);G=null;D=null;setH1();$('bCreate').disabled=false;$('setMsg').textContent='';show('scrSetup')}
$('dCancel').addEventListener('click',function(){rpc('raid_finish',{p_room:G.room,p_result:'cancel'}).catch(function(){});toSetup()});
$('dStart').addEventListener('click',function(){
  var b=this;b.disabled=true;clearTimeout(saveT);
  save().then(function(h){if(!h||h.err)throw new Error('setup');D.h=h;G.phase='ready';setH1('🛡️ 兩組攻防對戰');
    drawTop({team_hp:[SET.dhp,SET.dhp],team_max:[SET.dhp,SET.dhp]});chips();ready(1);show('scrDuel');stage3d();
  }).catch(function(){b.disabled=false;$('dWarn').hidden=false;$('dWarn').textContent='開始失敗，請確認網路連線後再按一次。'});
});

/* ---------- 對戰畫面 ---------- */
function chips(){$('dChips').innerHTML=[1,2].map(function(t){return '<div class="tc'+t+'">'+joinedOf(t).sort(function(a,b){return a-b}).map(function(s){return '<span id="dc'+s+'">'+s+'</span>'}).join('')+'</div>'}).join('')}
function stage3d(){
  if(!window.R3D||G.r3d)return;G.r3d='loading';var room=G.room,st=$('dStage');
  R3D.init($('d3'),{duel:true,unit:PK.code||'u2'}).then(function(){if(!G||G.room!==room||G.r3d!=='loading'){R3D.destroy();return}
    G.r3d='on';st.classList.add('on3d');AV.t=0;loadAv();sync()}).catch(function(e){if(window.console)console.warn("3D 戰場沒有開",e);if(G&&G.room===room)G.r3d="off"});
}
var reset0=window.reset3d;window.reset3d=function(){reset0();$('dStage').classList.remove('on3d')};
function drawTop(h){
  [1,2].forEach(function(t){var v=h.team_hp[t-1],m=h.team_max[t-1]||1,p=v/m*100,b=$('dHp'+t);
    b.firstChild.style.width=p+'%';b.className='hp'+(p<=25?' low':p<=50?' mid':'');b.setAttribute('aria-valuemax',m);b.setAttribute('aria-valuenow',v);$('dHv'+t).textContent='❤️ '+v+' / '+m});
}
function roles(n){var a=atkOf(n);[1,2].forEach(function(t){$('dT'+t).classList.toggle('act',a===t);$('dNl'+t).textContent=a===t?'⚔️ 攻擊':'🛡️ 防禦'});return a}
function nums(a,at,df){[[a,at],[other(a),df]].forEach(function(x){var e=$('dNv'+x[0]);if(e.textContent!==String(x[1])){e.textContent=x[1];var p=e.parentNode;p.classList.remove('bump');void p.offsetWidth;p.classList.add('bump')}})}
function bar(html,btns){$('dMsg').innerHTML=html;$('dBtns').innerHTML='';btns.forEach(function(x){var b=document.createElement('button');b.type='button';b.className=x[2]||'bigbtn';b.textContent=x[0];b.addEventListener('click',function(){if(D.busy||D.anim)return;x[1](b)});$('dBtns').appendChild(b)})}
function ready(n){
  var a=roles(n),T=total();nums(a,0,0);$('dRound').textContent='第 '+n+' / '+T+' 次攻防';$('dClk').textContent=SET.dsecs;$('dClk').className='';
  bar(CN[a]+' 攻擊，'+CN[other(a)]+' 防守<small>兩隊同時在平板上作答，答對幾題就有幾點。攻擊比防禦多幾點，就扣幾點血。</small>',[['開始作答！',function(){turn('raid_duel_turn')}]]);
}
function fail(t){D.busy=false;var s=$('dMsg').querySelector('.er')||document.createElement('small');s.className='er rt';s.textContent=t;$('dMsg').appendChild(s)}
function turn(fn){
  D.busy=true;var room=G.room;
  rpc(fn,{p_room:room}).then(function(h){
    if(!G||G.room!==room)return;if(h&&h.err==='need_teams')return fail('兩隊都要有平板加入才能開始。');if(!h||h.status!=='play')throw new Error('turn');
    D.busy=false;D.h=h;D.lastId=h.last_id;G.phase='play';var a=roles(h.round);nums(a,0,0);drawTop(h);$('dRound').textContent='第 '+h.round+' / '+total()+' 次攻防';
    bar(CN[a]+' 攻擊中！'+CN[other(a)]+' 快防守！<small id="dSub"></small>',[['提前結束作答',function(){resolve(true)},'sec']]);SFX.alarm();live(h);
  }).catch(function(){fail('開始失敗，請確認網路連線後再按一次。')});
}
function live(h){
  var a=h.atk_team,L=h.left;if(L!=null){$('dClk').textContent=L;$('dClk').className=L<=5?'hot':'';if(L<=5&&L>0&&D.tk!==L){D.tk=L;SFX.tick()}}
  nums(a,h.atk,h.def);if($('dSub'))$('dSub').textContent='兩隊一共作答 '+h.answered+' 題';
  var nw=(h.recent||[]).filter(function(x){return x.id>D.lastId});if(nw.length){D.lastId=nw[nw.length-1].id;
    nw.slice(-12).forEach(function(x,i){setTimeout(function(){if(!G||G.mode!=='duel'||!D)return;var c=$('dc'+x.seat);if(c){c.classList.remove('pop');void c.offsetWidth;c.classList.add('pop')}
      if(G.r3d!=='on')return;if(x.team===a)R3D.duel.strike(x.seat);else R3D.duel.guard(x.seat)},i*80)});SFX.hit()}
  if(joinedOf(1).length+joinedOf(2).length>$('dChips').querySelectorAll('span').length)chips();
}
function resolve(force){
  if(D.busy)return;D.busy=true;var room=G.room;
  rpc('raid_duel_resolve',{p_room:room,p_force:force}).then(function(h){D.busy=false;if(!G||G.room!==room||!h)return;D.h=h;if(h.status==='reveal')reveal(h)}).catch(function(){fail('網路不穩，馬上再試一次…')});
}
function reveal(h){
  if(G.phase!=='play')return;G.phase='reveal';
  var H=h.duel.hist,x=H[H.length-1],a=x.t,b=other(a),room=G.room;
  $('dClk').textContent='0';$('dClk').className='';nums(a,x.atk,x.def);D.anim=true;
  bar(CN[a]+' 攻擊 '+x.atk+'，'+CN[b]+' 防禦 '+x.def+'……',[]);
  if(G.r3d==='on')R3D.duel.resolve(a,x.dmg);
  setTimeout(function(){
    if(!G||G.room!==room)return;D.anim=false;drawTop(h);
    var hp=h.team_hp,ko=Math.min(hp[0],hp[1])<=0,last=h.round>=total(),msg;
    if(x.dmg>0){SFX.crit();var c=$('dT'+b);c.classList.remove('hurt');void c.offsetWidth;c.classList.add('hurt');
      msg=CN[a]+' 攻擊 '+x.atk+' − '+CN[b]+' 防禦 '+x.def+'<small>'+TN[b]+'扣 '+x.dmg+' 點血'+(ko?'，血量歸零！':'')+'</small>'}
    else{SFX.block();msg=CN[b]+' 擋下來了！<small>攻擊 '+x.atk+' 沒有超過防禦 '+x.def+'，不扣血</small>'}
    var btn;
    if(ko)btn=[['看結果',finish]];
    else if(last&&hp[0]===hp[1]){msg=msg.replace('</small>','。兩隊血量一樣！</small>');btn=[['平手結束',finish,'sec'],['加賽一輪',function(){turn('raid_duel_extra')}]]}
    else if(last)btn=[['看結果',finish]];
    else btn=[['提前結束',finish,'sec'],['下一次：換'+TN[atkOf(h.round+1)]+'攻擊',function(){turn('raid_duel_turn')}]];
    bar(msg,btn);
  },G.r3d==='on'?2300:900);
}
function finish(){
  D.busy=true;var room=G.room;
  rpc('raid_duel_finish',{p_room:room}).then(function(h){
    if(!h||h.status!=='end')throw new Error('finish');
    return rpc('raid_free_summary',{p_room:room}).catch(function(){return []}).then(function(s){if(G&&G.room===room){D.busy=false;stopPoll();result(h,s||[])}});
  }).catch(function(){fail('結算失敗，請確認網路連線後再按一次。')});
}
function result(h,sum){
  G.phase='end';var w=h.winner,hp=h.team_hp,ko=Math.min(hp[0],hp[1])<=0;
  var hard=sum.filter(function(x){return x.n>=2&&x.ok/x.n<0.7}).slice(0,5);
  var html='<h2>'+(w?'🏆 '+TN[w]+'獲勝！':'🤝 平手！兩隊一樣強')+'</h2>'+
    '<div class="dfinal">'+[1,2].map(function(t){return '<div class="tc'+t+(w===t?' w':'')+'"><span>'+TN[t]+'</span><b>❤️ '+hp[t-1]+'</b></div>'}).join('')+'</div>'+
    '<table class="dhist"><thead><tr><th>次</th><th>攻擊的隊伍</th><th>攻擊</th><th>防禦</th><th>扣血</th><th>紅隊剩下</th><th>藍隊剩下</th></tr></thead><tbody>'+
    (h.duel.hist||[]).map(function(x){return '<tr><td>'+x.n+'</td><td><span class="tb tc'+x.t+'">'+TN[x.t]+'</span></td><td>'+x.atk+'</td><td>'+x.def+'</td><td>'+(x.dmg?'−'+x.dmg:'擋下')+'</td><td>'+x.hp[0]+'</td><td>'+x.hp[1]+'</td></tr>'}).join('')+'</tbody></table>'+
    (hard.length?'<h3 style="margin:0;text-align:left;color:#7A2E8E">📖 比較需要複習的題目</h3><div class="review">'+hard.map(function(x){return '<div class="it"><span class="p">'+Math.round(x.ok/x.n*100)+'% 答對（'+x.n+' 人次）</span>'+esc(x.q)+'<br><b style="color:#1E8A5A">答案：'+esc(x.answer)+'</b>　'+esc(x.e)+'</div>'}).join('')+'</div>':'')+
    '<p class="note" id="dEndMsg" style="margin:0"></p><div class="row" style="justify-content:center"><button type="button" class="bigbtn" id="dAgain">換兩組再打一場</button><button type="button" class="sec" id="dSame">同樣兩組，換邊先攻</button><button type="button" class="sec" id="dBack">回到選模式</button></div>';
  var go=function(){if(!G||G.phase!=='end')return;reset3d();var e=$('scrEnd');e.innerHTML=html;show('scrEnd');
    if(w){SFX.win();confetti()}else SFX.show();
    $('dBack').addEventListener('click',toSetup);
    $('dAgain').addEventListener('click',function(){again({red:[],blue:[],first:1})});
    $('dSame').addEventListener('click',function(){again({red:D.red,blue:D.blue,first:other(D.first)})})};
  if(G.r3d==='on'){$('dBtns').innerHTML='';R3D.duel.end(w,ko);G.r3d='ended';setTimeout(go,3200)}else go();
}
function again(keep){
  var old=G.room;$('dAgain').disabled=$('dSame').disabled=true;
  create(keep).then(function(id){return rpc('raid_duel_next',{p_room:old,p_next:id})}).catch(function(){var m=$('dEndMsg');if(m&&G&&G.room===old){m.textContent='開新房間失敗，請確認網路連線後再按一次。';$('dAgain').disabled=$('dSame').disabled=false}});
}
window.DUEL={create:create};
})();
