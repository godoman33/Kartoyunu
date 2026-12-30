const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const rooms = new Map();
const colors = [
  {name:'Açık Mavi',value:1,rents:[1,2,3],swatch:'#79c8e8',districts:['Sirkeci','Sultanahmet','Karaköy']},
  {name:'Yeşil',value:4,rents:[2,4,7],swatch:'#46a66b',districts:['Bebek','Levent','Etiler']},
  {name:'Mavi',value:4,rents:[3,8],swatch:'#3864bd',districts:['Tarabya','Yeniköy']},
  {name:'Açık Krem',value:2,rents:[1,2],swatch:'#dfd2ae',districts:['Elektrik İdaresi','Sular İdaresi']},
  {name:'Kırmızı',value:3,rents:[2,3,6],swatch:'#d74c4c',districts:['Caddebostan','Erenköy','Bostancı']},
  {name:'Sarı',value:3,rents:[2,4,6],swatch:'#e9c64d',districts:['Nişantaşı','Teşfikiye','Maçka']},
  {name:'Mor',value:2,rents:[1,2,4],swatch:'#9a65b6',districts:['Beşiktaş','Beyoğlu','Taksim']},
  {name:'Siyah',value:2,rents:[1,2,3,4],swatch:'#48525c',districts:['Sirkeci Tren İstasyonu','Kabataş Vapur İskelesi','Kadıköy Vapur İskelesi','Haydarpaşa Tren İstasyonu']},
  {name:'Turuncu',value:2,rents:[1,3,5],swatch:'#e58a3a',districts:['Harbiye','Şişli','Mecidiyeköy']},
  {name:'Kahverengi',value:1,rents:[1,2],swatch:'#9b7653',districts:['Kasımpaşa','Dolapdere']}
];
for(const group of colors)group.total=group.districts.length;
function shuffled(a) { for (let i=a.length-1;i>0;i--) { const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
function deck() {
  const d=[]; let id=0;
  for (const group of colors) for(let i=0;i<group.districts.length;i++) d.push({id:id++,type:'property',name:group.districts[i],setName:group.name,total:group.districts.length,rents:group.rents,rent:group.rents[group.rents.length-1],swatch:group.swatch,kind:'color',value:group.value});
  for(let i=0;i<2;i++) d.push({id:id++,type:'wild',name:'Joker',value:0,nonTradeable:true,colors:colors.map(x=>x.name)});
  const dualWilds=[['Mavi-Yeşil',4,['Mavi','Yeşil']],['Siyah-Yeşil',4,['Siyah','Yeşil']],['Açık Mavi-Kahverengi',1,['Açık Mavi','Kahverengi']],['Turuncu-Mor',2,['Turuncu','Mor']],['Kırmızı-Sarı',3,['Kırmızı','Sarı']],['Turuncu-Mor',2,['Turuncu','Mor']],['Açık Krem-Siyah',2,['Açık Krem','Siyah']],['Açık Mavi-Siyah',4,['Açık Mavi','Siyah']],['Kırmızı-Sarı',3,['Kırmızı','Sarı']]];
  for(const [name,value,allowed] of dualWilds)d.push({id:id++,type:'wild',name,value,colors:allowed});
  for(const [v,n] of [[1,6],[2,5],[3,3],[4,3],[5,2],[10,1]])for(let i=0;i<n;i++)d.push({id:id++,type:'money',name:`${v}M`,value:v});
  const actions=[['Haciz',5,2],['Reddet',4,3],['Tapu Devri',3,3],['Değiş Tokuş',3,3],['Doğum Günü',2,3],['İki Kat Kira',1,2],['Tekrar Çek',1,10],['Tahsilat',3,3]];
  for(const [name,value,count] of actions)for(let i=0;i<count;i++)d.push({id:id++,type:'action',name,value});
  for(const [name,value,colorsWanted,count] of [['Mavi-Yeşil Kira',1,['Mavi','Yeşil'],2],['Kırmızı-Sarı Kira',1,['Kırmızı','Sarı'],2],['Açık Krem-Siyah Kira',1,['Açık Krem','Siyah'],2],['Kahverengi-Açık Mavi Kira',1,['Kahverengi','Açık Mavi'],2],['Mor-Turuncu Kira',1,['Mor','Turuncu'],2],['Rengarenk Kira',3,colors.map(x=>x.name),3]])for(let i=0;i<count;i++)d.push({id:id++,type:'action',name,value,rentColors:colorsWanted});
  for(let i=0;i<3;i++) d.push({id:id++,type:'building',name:'Ev',value:3});
  for(let i=0;i<2;i++) d.push({id:id++,type:'building',name:'Otel',value:4});
  return shuffled(d);
}
function newRoom(name,help=false) { const d=deck(); const p=[{name:name||'Oyuncu 1',token:crypto.randomBytes(24).toString('hex'),hand:d.splice(0,5),bank:[],sets:[],looseWilds:[]},{name:'Bekleniyor',hand:[],bank:[],sets:[],looseWilds:[]}]; return {deck:d,discard:[],players:p,turn:0,plays:0,round:1,turnDrawn:false,doubleRentTurn:null,undoAvailable:[true,true],lastMove:null,started:false,help:!!help,log:['Oda açıldı. Diğer oyuncu katılınca oyun başlayacak.']}; }
function resetRoom(room){const players=room.players.map((p,i)=>({name:p.name||`Oyuncu ${i+1}`,token:p.token})),help=!!room.help,d=deck();room.deck=d;room.discard=[];room.players=players.map(p=>({name:p.name,token:p.token,hand:d.splice(0,5),bank:[],sets:[],looseWilds:[]}));room.turn=0;room.plays=0;room.round=1;room.turnDrawn=false;room.doubleRentTurn=null;room.undoAvailable=[true,true];room.lastMove=null;room.pending=null;room.started=true;room.help=help;room.log=['Oyun aynı odada yeniden başlatıldı.'];}
function winnerIndex(room){if(room.pending)return -1;return room.players.findIndex(p=>p.sets.filter(s=>s.cards.length>=s.total).length>=4);}
function view(room,idx){return {you:idx,players:room.players.map((p,i)=>({name:p.name,hand:i===idx?p.hand:[],handCount:p.hand.length,bank:p.bank,sets:p.sets,looseWilds:p.looseWilds||[]})),turn:room.turn,plays:room.plays,round:room.round,turnDrawn:room.turnDrawn,started:room.started,help:!!room.help,doubleRentReady:room.doubleRentTurn===idx,deckCount:room.deck.length,discardCount:room.discard.length,pending:room.pending?{id:room.pending.id,type:room.pending.type,remaining:room.pending.remaining,amount:room.pending.amount,action:room.pending.name,actorName:room.players[room.pending.actor].name,setName:room.pending.setName,targetSetName:room.pending.targetSetName,targetCardId:room.pending.targetCardId,targetCardName:room.pending.targetCardName,ownCardId:room.pending.ownCardId,ownCardName:room.pending.ownCardName,canReject:room.players[room.pending.target].hand.some(c=>c.name==='Reddet'),canRespond:room.pending.target===idx}:null,undoRemaining:room.undoAvailable[idx]?1:0,undoCounts:room.undoAvailable.map(x=>x?1:0),canUndo:!!room.lastMove&&room.lastMove.player===idx&&room.undoAvailable[idx]&&room.turn===idx&&!room.pending,log:room.log,winner:winnerIndex(room)};}
function drawOne(room){if(!room.deck.length&&room.discard.length){room.deck=shuffled(room.discard.splice(0));room.log.push('Atılan hamle kartları karıştırılıp çekme destesine eklendi.');}return room.deck.pop();}
function saveUndo(room,idx){if(!room.undoAvailable[idx])return;const snapshot={deck:structuredClone(room.deck),discard:structuredClone(room.discard),players:structuredClone(room.players),turn:room.turn,plays:room.plays,round:room.round,turnDrawn:room.turnDrawn,doubleRentTurn:room.doubleRentTurn,pending:structuredClone(room.pending),log:structuredClone(room.log)};room.lastMove={player:idx,snapshot};}
function detachProperty(player,id){for(let i=0;i<player.sets.length;i++){const set=player.sets[i],at=set.cards.findIndex(c=>c.id===id);if(at>=0){const [card]=set.cards.splice(at,1);const setName=card.type==='wild'?(card.chosen||set.name):(card.setName||set.name);if(!set.cards.length)player.sets.splice(i,1);return {card,setName};}}return null;}
function attachProperty(player,card,setName){const group=colors.find(x=>x.name===setName);if(!group)return false;let set=player.sets.find(x=>x.name===setName);if(!set){set={name:setName,total:group.total,rents:group.rents,rent:group.rents[group.rents.length-1],kind:'color',swatch:group.swatch,cards:[]};player.sets.push(set);}const moved=card.type==='wild'?{...card,chosen:setName}:{...card,setName};set.cards.push(moved);return true;}
function propertyOptionsForPayment(sets){return sets.flatMap(set=>set.cards.filter(card=>!card.nonTradeable).map(card=>({id:card.id,value:card.value||0,name:card.name,setName:set.name})));}
function resolveTransfer(room,pending){const actor=room.players[pending.actor],target=room.players[pending.target];if(pending.name==='Haciz'){const i=target.sets.findIndex(s=>s.name===pending.targetSetName&&s.cards.length>=s.total);if(i<0)return false;const [taken]=target.sets.splice(i,1),own=actor.sets.find(s=>s.name===taken.name);if(own){own.cards.push(...taken.cards);let rentAdded=0;if(taken.house){if(!own.house){own.house=true;own.houseCard=taken.houseCard;rentAdded+=taken.houseCard?.value||0;}else if(taken.houseCard)actor.bank.push(taken.houseCard);}if(taken.hotel){if(!own.hotel){own.hotel=true;own.hotelCard=taken.hotelCard;rentAdded+=taken.hotelCard?.value||0;}else if(taken.hotelCard)actor.bank.push(taken.hotelCard);}own.buildingRent=(own.buildingRent||0)+rentAdded;}else actor.sets.push(taken);room.log.push(`${actor.name}, ${target.name} oyuncusundan ${taken.name} tam setini (${taken.cards.map(c=>c.name).join(', ')})${taken.house?' ve ev':''}${taken.hotel?' ve otel':''} ile haczetti.`);return true;}if(pending.name==='Tapu Devri'){const set=target.sets.find(s=>s.cards.some(c=>c.id===pending.targetCardId)),wanted=set?.cards.find(c=>c.id===pending.targetCardId);if(!set||set.cards.length>=set.total||wanted?.type==='wild')return false;const moved=detachProperty(target,pending.targetCardId);if(!moved)return false;attachProperty(actor,moved.card,moved.setName);room.log.push(`${actor.name}, ${target.name} oyuncusundan ${moved.card.name} mülkünü (${moved.setName} seti) karşılıksız devraldı.`);return true;}if(pending.name==='Değiş Tokuş'){const targetSet=target.sets.find(s=>s.cards.some(c=>c.id===pending.targetCardId)),mineSet=actor.sets.find(s=>s.cards.some(c=>c.id===pending.ownCardId)),targetCard=targetSet?.cards.find(c=>c.id===pending.targetCardId),ownCard=mineSet?.cards.find(c=>c.id===pending.ownCardId);if(!targetSet||targetSet.cards.length>=targetSet.total||!mineSet||targetCard?.type==='wild'||ownCard?.type==='wild'||targetCard?.nonTradeable||ownCard?.nonTradeable)return false;const targetSetName=targetSet.name,mineSetName=mineSet.name,theirs=detachProperty(target,pending.targetCardId),mine=detachProperty(actor,pending.ownCardId);if(!theirs||!mine)return false;attachProperty(actor,theirs.card,theirs.setName);attachProperty(target,mine.card,mine.setName);room.log.push(`${actor.name} ile ${target.name} takas yaptı: ${targetCard.name} (${targetSetName}) karşılığında ${ownCard.name} (${mineSetName}).`);return true;}return false;}
function bankCardsForPayment(bank,due){if(due<=0)return [];const total=bank.reduce((n,c)=>n+(c.value||0),0),dp=Array(total+1).fill(null);dp[0]=[];for(let i=0;i<bank.length;i++){const v=bank[i].value||0;if(v<=0)continue;for(let sum=total-v;sum>=0;sum--)if(dp[sum]&&dp[sum+v]===null)dp[sum+v]=[...dp[sum],i];}for(let sum=due;sum<=total;sum++)if(dp[sum])return dp[sum];return bank.map((_,i)=>i);}
function beginPayment(room,pending){const actor=room.players[pending.actor],target=room.players[pending.target];const indexes=new Set(bankCardsForPayment(target.bank,pending.amount));const paid=target.bank.filter((_,i)=>indexes.has(i));target.bank=target.bank.filter((_,i)=>!indexes.has(i));actor.bank.push(...paid);const bankPaid=paid.reduce((n,c)=>n+(c.value||0),0),remaining=Math.max(0,pending.amount-bankPaid);room.log.push(`${actor.name}, ${pending.name}${pending.setName?` (${pending.setName} seti kirası)`:''} için ${pending.amount}M istedi. ${target.name} ${bankPaid}M bankadan ödedi.`);if(remaining>0&&propertyOptionsForPayment(target.sets).length){room.pending={...pending,type:'payment-choice',remaining};room.log.push(`${target.name}, kalan ${remaining}M için vereceği mülkleri seçiyor.`);return;}room.discard.push(pending.card);room.log.push(remaining>0?`${target.name} oyuncusunun ${remaining}M için verecek mülkü kalmadı.`:`${actor.name}, ${target.name} oyuncusundan toplam ${bankPaid}M aldı.`);room.pending=null;}
function send(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*','Cache-Control':'no-store'});res.end(JSON.stringify(data));}
const server=http.createServer((req,res)=>{
  if(req.method==='OPTIONS'){res.writeHead(204,{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'Content-Type, X-Player-Token','Cache-Control':'no-store'});return res.end();}
  const pathname = new URL(req.url, 'http://localhost').pathname;

if(pathname === '/' || pathname === '/index.html'){
  const file = path.join(__dirname, 'www', 'index.html');

  if(!fs.existsSync(file)){
    res.writeHead(500);
    return res.end('index.html dosyasi bulunamadi');
  }

  res.writeHead(200, {'Content-Type':'text/html; charset=utf-8'});
  return fs.createReadStream(file).pipe(res);
}
  if(pathname==='/api/health'){return send(res,200,{ok:true,service:'bdaagsimoli'});}
  if(pathname==='/api-config.js'){res.writeHead(200,{'Content-Type':'application/javascript; charset=utf-8'});return fs.createReadStream(path.join(__dirname,'www','api-config.js')).pipe(res);}
  if(pathname==='/assets/icon.png'){res.writeHead(200,{'Content-Type':'image/png','Cache-Control':'public, max-age=86400'});return fs.createReadStream(path.join(__dirname,'assets','icon.png')).pipe(res);}
  if(req.url==='/api/create'&&req.method==='POST'){let b='';req.on('data',x=>b+=x);req.on('end',()=>{const data=JSON.parse(b||'{}');let code;do{code=crypto.randomBytes(3).toString('hex').toUpperCase();}while(rooms.has(code));const r=newRoom(data.name,data.help);rooms.set(code,r);send(res,200,{code,player:0,token:r.players[0].token,state:view(r,0)});});return;}
  if(req.url==='/api/join'&&req.method==='POST'){let b='';req.on('data',x=>b+=x);req.on('end',()=>{const {code,name}=JSON.parse(b||'{}'),r=rooms.get(String(code||'').toUpperCase());if(!r)return send(res,404,{error:'Oda bulunamadı.'});if(r.started)return send(res,409,{error:'Oyun başlamış.'});r.players[1].name=name||'Oyuncu 2';r.players[1].token=crypto.randomBytes(24).toString('hex');r.players[1].hand=r.deck.splice(0,5);r.started=true;r.log.push(`${r.players[1].name} katıldı. ${r.players[0].name} başlıyor.`);send(res,200,{code:String(code).toUpperCase(),player:1,token:r.players[1].token,state:view(r,1)});});return;}
  const m=req.url.match(/^\/api\/(state|action)\/([A-F0-9]+)\/(\d)$/i);if(m){const [,op,code,ix]=m,r=rooms.get(code.toUpperCase()),idx=Number(ix);if(!r)return send(res,404,{error:'Oda bulunamadı.'});if(![0,1].includes(idx)||!r.players[idx].token||req.headers['x-player-token']!==r.players[idx].token)return send(res,401,{error:'Oturum doğrulanamadı. Odaya yeniden katıl.'});if(op==='state')return send(res,200,view(r,idx));let b='';req.on('data',x=>b+=x);req.on('end',()=>{try{
    const a=JSON.parse(b||'{}'),p=r.players[idx],other=r.players[1-idx];
    if(a.kind==='reset'){resetRoom(r);return send(res,200,view(r,idx));}
    if(!r.started)return send(res,409,{error:'Diğer oyuncu bekleniyor.'});
    if(winnerIndex(r)>=0&&!['state','undo'].includes(a.kind))return send(res,409,{error:'Oyun sona erdi.'});
    if(a.kind==='rejectResponse'){
      const pending=r.pending;if(!pending||pending.target!==idx)return send(res,409,{error:'Yanıt bekleyen bir hamle yok.'});
      const requested=pending.type==='payment-reject'?`${pending.amount}M ${pending.name}${pending.setName?` (${pending.setName} seti)`:''}`:pending.name==='Haciz'?`${pending.targetSetName} tam seti`:pending.name==='Değiş Tokuş'?`${pending.targetCardName||'mülk'} karşılığında ${pending.ownCardName||'mülk'} takası`:`${pending.targetCardName||'mülk'} mülk devri`;
      if(a.reject){const at=p.hand.findIndex(x=>x.name==='Reddet');if(at<0)return send(res,409,{error:'Elinde Reddet kartı kalmadı.'});const [reject]=p.hand.splice(at,1);r.discard.push(reject,pending.card);r.log.push(`${p.name}, Reddet kartıyla ${pending.actorName} oyuncusunun ${requested} talebini reddetti.`);r.pending=null;r.lastMove=null;}
      else if(pending.type==='payment-reject'){beginPayment(r,pending);}
      else {if(!resolveTransfer(r,pending))return send(res,409,{error:'Takas hedefindeki mülk artık bulunamıyor.'});r.discard.push(pending.card);r.pending=null;}
      return send(res,200,view(r,idx));
    }
    if(a.kind==='undo'){
      if(idx!==r.turn||r.pending)return send(res,409,{error:'Yalnızca kendi sıranda ve bekleyen yanıt yokken hamleni geri alabilirsin.'});
      if(!r.undoAvailable[idx]||!r.lastMove||r.lastMove.player!==idx)return send(res,409,{error:'Geri alınabilecek hamlen yok.'});
      const snapshot=r.lastMove.snapshot;r.deck=snapshot.deck;r.discard=snapshot.discard;r.players=snapshot.players;r.turn=snapshot.turn;r.plays=snapshot.plays;r.round=snapshot.round;r.turnDrawn=snapshot.turnDrawn;r.doubleRentTurn=snapshot.doubleRentTurn;r.pending=snapshot.pending;r.log=snapshot.log;r.undoAvailable[idx]=false;r.lastMove=null;r.log.push(`${p.name} son hamlesini geri aldı.`);return send(res,200,view(r,idx));
    }
    if(a.kind==='paymentChoice'){
      const pending=r.pending;if(!pending||pending.type!=='payment-choice'||pending.target!==idx)return send(res,409,{error:'Mülk seçimi beklenmiyor.'});
      const ids=[...new Set(a.cardIds||[])],available=propertyOptionsForPayment(p.sets),chosen=ids.map(id=>available.find(x=>x.id===id)).filter(Boolean),total=chosen.reduce((sum,x)=>sum+x.value,0);
      if(chosen.length!==ids.length||total<pending.remaining&&chosen.length<available.length)return send(res,409,{error:`En az ${pending.remaining}M değerinde mülk seç veya kalan tüm mülklerini ver.`});
      for(const card of chosen){const moved=detachProperty(p,card.id);if(moved)attachProperty(r.players[pending.actor],moved.card,moved.setName);}
      r.discard.push(pending.card);r.log.push(`${p.name}, ${pending.actorName} oyuncusuna ${chosen.reduce((sum,x)=>sum+x.value,0)}M değerinde mülk verdi: ${chosen.map(x=>`${x.name} (${x.setName})`).join(', ')}.`);r.pending=null;return send(res,200,view(r,idx));
    }
    if(r.pending)return send(res,409,{error:'Rakibin yanıtını bekliyor.'});
    if(idx!==r.turn)return send(res,409,{error:'Şimdi rakibinin sırası.'});
    if(a.kind==='draw'){
      if(r.turnDrawn||r.plays>0)return send(res,409,{error:'Bu tur kartlarını zaten çektin.'});
      const amount=p.hand.length===0?5:Math.min(2,Math.max(0,7-p.hand.length));
      for(let i=0;i<amount;i++){const card=drawOne(r);if(card)p.hand.push(card);}
      r.turnDrawn=true;r.log.push(`${p.name}, ${amount} kart çekti.`);
    } else if(a.kind==='end'){
      while(p.hand.length>7){const card=p.hand.pop();r.discard.push(card);}if(r.lastMove?.player===idx)r.lastMove=null;
      r.turnDrawn=false;r.plays=0;if(r.doubleRentTurn===idx)r.doubleRentTurn=null;
      if(r.turn===1){r.turn=0;r.round++;}else r.turn=1;
      const q=r.players[r.turn];r.log.push(`${p.name} turunu bitirdi. ${q.name} oynuyor.`);
    } else {
      if(!r.turnDrawn)return send(res,409,{error:'Önce kart çekmelisin.'});
      if(r.plays>=3)return send(res,409,{error:'Bu turda 3 hamle yaptın.'});
      if(a.kind==='moveWild'){
        const source=p.sets.find(s=>s.cards.some(card=>card.id===a.id)),wild=source?.cards.find(card=>card.id===a.id),group=colors.find(x=>x.name===a.color);
        if(!wild||wild.type!=='wild')return send(res,404,{error:'Joker tapu bulunamadı.'});if(source.house||source.hotel)return send(res,409,{error:'Ev veya otel bulunan setten joker taşınamaz.'});
        if(a.toLoose){saveUndo(r,idx);p.looseWilds=p.looseWilds||[];const moved=detachProperty(p,a.id);p.looseWilds.push(moved.card);r.plays++;r.log.push(`${p.name}, ${wild.name} jokerini ${source.name} setinden boştaki jokerler alanına taşıdı.`);return send(res,200,view(r,idx));}
        if(!group||!wild.colors.includes(a.color))return send(res,409,{error:'Bu joker seçilen sete eklenemez.'});if(source.name===a.color)return send(res,409,{error:'Joker zaten bu sette.'});const target=p.sets.find(s=>s.name===a.color);if(target&&target.cards.length>=target.total)return send(res,409,{error:'Jokeri yalnızca boş yeri olan sete taşıyabilirsin.'});saveUndo(r,idx);
        const moved=detachProperty(p,a.id);attachProperty(p,moved.card,a.color);r.plays++;r.log.push(`${p.name}, joker tapusunu ${source.name} setinden ${a.color} setine taşıdı.`);
        return send(res,200,view(r,idx));
      }
      if(a.kind==='placeLooseWild'){
        const at=(p.looseWilds||[]).findIndex(card=>card.id===a.id),card=p.looseWilds?.[at],group=colors.find(x=>x.name===a.color),target=p.sets.find(s=>s.name===a.color);
        if(at<0||!card||card.type!=='wild')return send(res,404,{error:'Boştaki joker tapu bulunamadı.'});if(!group||!card.colors.includes(a.color)||!target)return send(res,409,{error:'Joker için uygun açık set seçmelisin.'});
        saveUndo(r,idx);p.looseWilds.splice(at,1);target.cards.push({...card,chosen:a.color});r.plays++;r.log.push(`${p.name}, boştaki joker tapusunu ${a.color} setine ekledi.`);return send(res,200,view(r,idx));
      }
      if(a.kind==='moveBuilding'){
        const source=p.sets.find(s=>s.name===a.sourceSetName),isHouse=a.building==='Ev',card=isHouse?source?.houseCard:source?.hotelCard;
        if(!source||!card)return send(res,404,{error:`Bu sette taşınacak ${a.building} yok.`});if(isHouse&&source.hotel)return send(res,409,{error:'Önce oteli taşımalısın.'});
        const destinations=p.sets.filter(s=>s.name!==source.name&&s.cards.length>=s.total&&!['Siyah','Açık Krem'].includes(s.name)&&(isHouse?!s.house:s.house&&!s.hotel));
        if(a.toBank&&destinations.length)return send(res,409,{error:'Uygun tam set bulunduğu için önce ev/oteli o sete taşımalısın.'});
        const target=a.targetSetName&&destinations.find(s=>s.name===a.targetSetName);if(a.targetSetName&&!target)return send(res,409,{error:'Ev veya otel bu sete taşınamaz.'});if(!a.toBank&&!target)return send(res,409,{error:'Uygun tam set seç veya izin veriliyorsa bankaya taşı.'});
        saveUndo(r,idx);if(isHouse){source.house=false;delete source.houseCard;}else{source.hotel=false;delete source.hotelCard;}source.buildingRent=Math.max(0,(source.buildingRent||0)-card.value);
        if(a.toBank){p.bank.push(card);r.log.push(`${p.name}, ${a.building} kartını bankaya yatırdı.`);}else{if(isHouse){target.house=true;target.houseCard=card;}else{target.hotel=true;target.hotelCard=card;}target.buildingRent=(target.buildingRent||0)+card.value;r.log.push(`${p.name}, ${a.building} kartını ${target.name} setine taşıdı.`);}r.plays++;return send(res,200,view(r,idx));
      }
      const c=p.hand.find(x=>x.id===a.id);if(!c)return send(res,404,{error:'Kart elinde yok.'});
      if(a.kind==='looseWild'){
        if(c.type!=='wild')return send(res,409,{error:'Yalnızca joker tapu boştaki jokerler alanına bırakılabilir.'});
        saveUndo(r,idx);p.hand=p.hand.filter(x=>x.id!==c.id);p.looseWilds=p.looseWilds||[];p.looseWilds.push(c);r.plays++;r.log.push(`${p.name}, ${c.name} jokerini boştaki jokerler alanına koydu.`);return send(res,200,view(r,idx));
      }
      if(a.kind==='bank'&&(c.type==='property'||c.type==='wild'))return send(res,409,{error:'Mülk ve joker tapu bankaya yatırılamaz.'});
      if(a.kind==='replaceWild'&&c.type!=='property')return send(res,409,{error:'Jokeri yalnızca aynı renkteki mülk kartıyla değiştirebilirsin.'});
      if(a.kind==='replaceWild'){const set=p.sets.find(s=>s.name===c.setName),at=set?.cards.findIndex(card=>card.id===a.wildId),wild=at>=0?set.cards[at]:null;if(!set||set.cards.length<set.total||!wild||wild.type!=='wild'||wild.nonTradeable||!wild.colors.includes(set.name))return send(res,409,{error:'Bu joker, tamamlanmış aynı renk setinde bulunamadı veya takaslanamaz.'});}
      if(a.kind==='property'&&c.type!=='property'&&c.type!=='wild')return send(res,409,{error:'Bu kart mülk olarak oynanamaz.'});
      if(a.kind==='property'&&c.type==='wild'&&!c.colors.includes(a.color))return send(res,409,{error:'Bu joker yalnızca izin verilen setlere eklenebilir.'});
      if(a.kind==='property'){const existing=p.sets.find(s=>s.name===(c.type==='property'?c.setName:a.color));if(existing&&existing.cards.length>=existing.total)return send(res,409,{error:'Bu set tamamlandı. Jokeri değiştirmek için aynı renkten mülk kartı oyna.'});}
      if(a.kind==='action'&&c.type!=='action')return send(res,409,{error:'Bu bir hamle kartı değil.'});
      if(a.kind==='action'&&c.rentColors&&!p.sets.some(s=>s.name===a.setName&&c.rentColors.includes(s.name)))return send(res,409,{error:'Bu kira kartına uygun açık set seçmelisin.'});
      if(a.kind==='building'&&c.type!=='building')return send(res,409,{error:'Bu kart ev veya otel değil.'});
      if(a.kind==='transfer'&&c.type!=='action')return send(res,409,{error:'Bu bir hamle kartı değil.'});
      if(a.kind==='building'){const target=p.sets.find(x=>x.name===a.setName);if(!target||target.cards.length<target.total)return send(res,409,{error:'Ev ve otel yalnızca tamamlanmış bir sete eklenebilir.'});if(['Siyah','Açık Krem'].includes(target.name))return send(res,409,{error:'Siyah ve Açık Krem setlerine ev veya otel eklenemez.'});if(c.name==='Ev'&&target.house)return send(res,409,{error:'Bu sette zaten ev var.'});if(c.name==='Otel'&&!target.house)return send(res,409,{error:'Otel koymadan önce sete ev eklemelisin.'});if(c.name==='Otel'&&target.hotel)return send(res,409,{error:'Bu sette zaten otel var.'});}
      if(a.kind==='action'&&c.name==='Reddet')return send(res,409,{error:'Reddet kartı, rakibinin hamlesine yanıt olarak kullanılmalı.'});
      const restricted=['Kira','Çok Renkli Kira','Rengarenk Kira','Doğum Günü','Tahsilat','Tapu Devri','Değiş Tokuş','Haciz'];
      if((a.kind==='action'||a.kind==='transfer')&&r.round<=2&&(restricted.includes(c.name)||!!c.rentColors))return send(res,409,{error:'İlk iki turda rakipten para ya da mülk istenemez.'});
      if(a.kind==='action'&&['Tapu Devri','Değiş Tokuş','Haciz'].includes(c.name))return send(res,409,{error:'Bu hamlede mülk seçimi gerekli.'});
      if(a.kind==='transfer'&&!['Tapu Devri','Değiş Tokuş','Haciz'].includes(c.name))return send(res,409,{error:'Bu kart mülk devri, takas veya haciz kartı değil.'});
      if(!['bank','property','building','action','transfer','replaceWild','looseWild'].includes(a.kind))return send(res,400,{error:'Geçersiz hamle.'});
      if(a.kind==='transfer'){
        const targetSet=c.name==='Haciz'?other.sets.find(s=>s.name===a.targetSetName&&s.cards.length>=s.total):other.sets.find(s=>s.cards.some(card=>card.id===a.targetCardId));
        const targetCard=c.name!=='Haciz'&&targetSet?.cards.find(card=>card.id===a.targetCardId);
        const ownCard=c.name==='Değiş Tokuş'&&p.sets.flatMap(s=>s.cards).find(card=>card.id===a.ownCardId);
        const theirs=!!targetSet&&(c.name==='Haciz'||targetSet.cards.length<targetSet.total)&&(c.name==='Haciz'||targetCard?.type!=='wild'&&!targetCard?.nonTradeable);
        const mine=c.name==='Değiş Tokuş'&&!!ownCard&&ownCard.type!=='wild'&&!ownCard.nonTradeable;
        if(!theirs||c.name==='Değiş Tokuş'&&!mine)return send(res,409,{error:'Seçtiğin mülklerden biri uygun değil veya artık masada değil.'});
        saveUndo(r,idx);p.hand=p.hand.filter(x=>x.id!==c.id);r.plays++;
        const selectedSet=other.sets.find(s=>s.cards.some(card=>card.id===a.targetCardId)),selectedTargetCard=selectedSet?.cards.find(card=>card.id===a.targetCardId),selectedOwnCard=p.sets.flatMap(s=>s.cards).find(card=>card.id===a.ownCardId);
        const transfer={actor:idx,target:1-idx,name:c.name,card:c,targetCardId:a.targetCardId,targetSetName:c.name==='Haciz'?a.targetSetName:selectedSet?.name,targetCardName:selectedTargetCard?.name,ownCardId:a.ownCardId,ownCardName:selectedOwnCard?.name};
        r.pending={...transfer,id:crypto.randomBytes(4).toString('hex'),type:'transfer-reject',actorName:p.name};r.log.push(c.name==='Haciz'?`${p.name}, ${other.name} oyuncusundan ${a.targetSetName} tam setini (ev/otel varsa onlarla birlikte) haczetmek istedi.`:c.name==='Değiş Tokuş'?`${p.name}, ${other.name} oyuncusundan ${selectedTargetCard?.name} (${selectedSet?.name}) karşılığında ${selectedOwnCard?.name} takas etmek istedi.`:`${p.name}, ${other.name} oyuncusundan ${selectedTargetCard?.name} (${selectedSet?.name}) mülkünü istedi.`);
      }
      else {
      if(a.kind==='action'&&c.name==='Tekrar Çek')r.lastMove=null;else saveUndo(r,idx);p.hand=p.hand.filter(x=>x.id!==c.id);r.plays++;
      if(a.kind==='bank'){p.bank.push(c);r.log.push(`${p.name}, ${c.name} kartını bankaya yatırdı. Bankadaki kart artık para olarak kullanılır.`);}
      else if(a.kind==='replaceWild'){const set=p.sets.find(s=>s.name===c.setName),at=set.cards.findIndex(card=>card.id===a.wildId),[wild]=set.cards.splice(at,1);p.looseWilds.push(wild);set.cards.push(c);r.log.push(`${p.name}, ${c.name} kartını sete koyup jokeri boştaki mülklerine aldı.`);}
      else if(a.kind==='property'){
        if(c.type==='property'){let s=p.sets.find(x=>x.name===c.setName);if(!s){s={name:c.setName,total:c.total,rents:c.rents,rent:c.rent,kind:c.kind,swatch:c.swatch,cards:[]};p.sets.push(s);}s.cards.push(c);r.log.push(`${p.name}, ${c.name} tapusunu ${c.setName} setine ekledi.`);}
        else {const nm=a.color||c.colors[0],group=colors.find(x=>x.name===nm);if(!group)return send(res,409,{error:'Bu set bulunamadı.'});let s=p.sets.find(x=>x.name===nm);if(!s){s={name:nm,total:group.total,rents:group.rents,rent:group.rents[group.rents.length-1],kind:'color',swatch:group.swatch,cards:[]};p.sets.push(s);}s.cards.push({...c,chosen:nm});r.log.push(`${p.name}, joker tapusunu ${nm} setine koydu.`);}
      } else if(a.kind==='building'){
        if(c.type!=='building')return send(res,409,{error:'Bu kart ev veya otel değil.'});
        const s=p.sets.find(x=>x.name===a.setName);
        if(!s||s.cards.length<s.total)return send(res,409,{error:'Ev ve otel yalnızca tamamlanmış bir sete eklenebilir.'});
        if(c.name==='Ev'){if(s.house)return send(res,409,{error:'Bu sette zaten ev var.'});s.house=true;s.houseCard=c;}
        else {if(!s.house)return send(res,409,{error:'Otel koymadan önce sete ev eklemelisin.'});if(s.hotel)return send(res,409,{error:'Bu sette zaten otel var.'});s.hotel=true;s.hotelCard=c;}
        s.buildingRent=(s.buildingRent||0)+c.value;r.log.push(`${p.name}, ${c.name} kartını ${s.name} setine ekledi.`);
      } else if(a.kind==='action'){
        let deferred=false;
        if(c.name==='Tekrar Çek'){let drawn=0;for(let i=0;i<2;i++){const card=drawOne(r);if(card){p.hand.push(card);drawn++;}}r.log.push(`${p.name}, Tekrar Çek ile ${drawn} kart çekti.`);}
        else if(c.name==='İki Kat Kira'){r.doubleRentTurn=idx;r.log.push(`${p.name}, İki Kat Kira oynadı. Bu turdaki sonraki kira iki katına çıkacak.`);}
        else if(c.name==='Tahsilat'||c.name==='Doğum Günü'||c.name.includes('Kira')){
          let due=c.name==='Doğum Günü'?2:c.name==='Tahsilat'?3:0;
          if(c.rentColors){const set=p.sets.find(x=>x.name===a.setName&&c.rentColors.includes(x.name));if(set){due=(set.rents?.[Math.min(set.cards.length,set.rents.length)-1]||set.rent)+(set.buildingRent||0);if(r.doubleRentTurn===idx){due*=2;r.doubleRentTurn=null;}}}
          if(due>0){const set=c.rentColors?p.sets.find(x=>x.name===a.setName):null,request={id:crypto.randomBytes(4).toString('hex'),type:'payment-reject',actor:idx,target:1-idx,actorName:p.name,name:c.name,setName:set?.name,card:c,amount:due};r.pending=request;r.log.push(`${p.name}, ${c.name}${set?` ile ${set.name} setinden`:''} ${other.name} oyuncusundan ${due}M istedi.`);deferred=true;}
          else r.log.push(`${p.name}, ${c.name} oynadı; kira alınacak mülk seti yok.`);
        } else r.log.push(`${p.name}, ${c.name} oynadı.`);
        if(!deferred)r.discard.push(c);
      }
      }
    }
    send(res,200,view(r,idx));}catch(e){send(res,400,{error:e.message});}});return;}
  res.writeHead(404);res.end('Not found');
});
const port=Number(process.env.PORT)||3000;server.listen(port,'0.0.0.0',()=>console.log(`BDAAGSIMOLI server listening on port ${port}`));
