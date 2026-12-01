/* lookism_combate.js — combate em tempo real por cartas (Lookism RPG).
   Estado compartilhado na tabela look_combate (12_lookism_combate.sql) com Supabase Realtime.
   Regras: guia, seção 17 (iniciativa vira "ritmo": cada carta tem um tempo de recuperação que depende da Velocidade). */
const LOOKC=(()=>{
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),d10=()=>1+Math.floor(Math.random()*10),RODADA=6000,now=()=>Date.now();
const sid=()=>'f'+Math.random().toString(36).slice(2,8);
let st=null,row=null,alvo=null,meId=null,root=null,timer=null,tk=null,subbed=null,erro='';
const A=window.LOOK;
/* ---------- estados (condições) ---------- */
const CD={derrubado:m=>{m.df-=2},surpreso:m=>{m.df-=3},abalado:m=>{m.ac-=2;m.df-=2},defendendo:m=>{m.df+=3;m.red*=.75},
 conviccao:m=>{m.FOR+=4;m.VEL+=4;m.RES+=4},autodesprezo:m=>{m.FOR+=2;m.VEL+=2;m.dm*=1.15;m.ac-=1;m.INT-=2},fratura:m=>{m.FOR-=2},exausto:m=>{m.FOR-=1;m.VEL-=1}};
const NOME={derrubado:'Derrubado',atordoado:'Atordoado',sangrando:'Sangrando',preso:'Preso',agarrando:'Agarrando',sufocando:'Sufocando',sufocado:'Sufocado',defendendo:'Defendendo',conviccao:'Convicção',autodesprezo:'Autodesprezo',prox2:'Próximo golpe ×2',invis:'Ataque invisível',fratura:'Fratura',inconsciente:'Inconsciente',abalado:'Abalado',surpreso:'Surpreso'};
const mods=f=>{const m={ac:0,df:0,FOR:0,VEL:0,RES:0,INT:0,dm:1,red:1};f.cond.forEach(c=>CD[c.k]&&CD[c.k](m));const p=f.hp/f.hpMax;if(p<=.25)m.ac-=2;else if(p<=.5)m.ac-=1;return m};
const E=(f,k)=>Math.max(0,f[k]+mods(f)[k]);
const tem=(f,k)=>f.cond.find(c=>c.k===k),tira=(f,k)=>{f.cond=f.cond.filter(c=>c.k!==k)};
const poe=(f,k,ms,x)=>{tira(f,k);f.cond.push({k,until:ms?now()+ms:null,...(x||{})})};
const fora=f=>f.hp<=0||!!tem(f,'inconsciente');
const log=t=>{st.log.push({t:now(),tx:t});st.log=st.log.slice(-40)};
/* ---------- combatentes ---------- */
const fromChar=c=>{A.fix(c);const T=k=>A.tot(c,k),hp=50+T('RES')*5,en=20+T('RES')*2+T('INT')*2;
 return {id:sid(),ref:c.id,own:c.owner,side:'A',n:c.name,FOR:T('FOR'),VEL:T('VEL'),INT:T('INT'),RES:T('RES'),hp:clamp(c.vidaAtual,1,hp),hpMax:hp,en:clamp(c.energiaAtual,0,en),enMax:en,
  ready:now()+2000+Math.random()*1000,rd:3000,rxAt:0,rx:'esq',cond:[],lastAtk:0,enAt:0,used:{},
  arts:(c.artes||[]).map(a=>({n:a.n,nv:+a.nv||1,g:(A.find(8,a.n)||A.find(9,a.n)||{}).g||[]})),tal:(c.talentos||[]).map(t=>({n:t.n,nv:+t.nv||1,d:((A.find(2,t.n)||A.find(3,t.n)||{}).txt||'')}))}};
const NPC={Capanga:{FOR:4,VEL:3,INT:3,RES:2,hp:20},Lutador:{FOR:6,VEL:5,INT:4,RES:4,hp:60},Executivo:{FOR:8,VEL:6,INT:6,RES:6,hp:100}};
const fromNpc=k=>{const p=NPC[k];return {id:sid(),ref:null,own:null,side:'B',n:k,FOR:p.FOR,VEL:p.VEL,INT:p.INT,RES:p.RES,hp:p.hp,hpMax:p.hp,en:30,enMax:30,ready:now()+2000+Math.random()*1000,rd:3000,rxAt:0,rx:'esq',cond:[],lastAtk:0,enAt:0,used:{},arts:[],tal:[]}};
/* ---------- cartas ---------- */
const fx=e=>{const o=[];/atordo/i.test(e)&&o.push('atordoado');/derrub/i.test(e)&&o.push('derrubado');/sangr|hemorrag/i.test(e)&&o.push('sangrando');/prend|imobil/i.test(e)&&o.push('preso');/fratur/i.test(e)&&o.push('fratura');return o};
const golpeDe=(a,g,j)=>{const e=String(g.e||'').split(' SEÇÃO')[0],m=e.match(/×\s?(\d+(?:,\d+)?)/),ac=e.match(/\+(\d) de acerto/),n=e.match(/(\d+)\s+\p{L}+\s+seguidos/u)||e.match(/^(\d+)\s+(?:golpes|cortes|socos|chutes)/u);
 return {t:'tec',id:'g'+j,n:g.n,custo:g.c,mult:m?+m[1].replace(',','.'):1,ac:ac?+ac[1]:0,hits:n?clamp(+n[1],1,8):1,fx:fx(e),desc:e,base:2600+j*700,uso:j===3}};
const GEN=[1.2,1.4,1.8,3];
function cartas(f){
 const L=[{t:'atk',id:'rap',n:'Golpe Rápido',tp:'RÁPIDO',ac:2,mult:1,custo:0,base:2200,desc:'+2 de acerto, dano normal.'},
  {t:'atk',id:'for',n:'Golpe Forte',tp:'FORTE',ac:-2,mult:1.5,custo:0,base:4600,desc:'−2 de acerto, +50% de dano.'}];
 f.arts.forEach(a=>{const gs=a.g.length?a.g:[0,1,2,3].map(j=>({n:'Golpe '+(j+1),c:[3,6,10,18][j],e:'×'+String(GEN[j]).replace('.',',')+' de dano.'}));
  gs.slice(0,a.nv).forEach((g,j)=>{const c=golpeDe(a,g,j);c.tp='TÉCNICO';c.arte=a.n;c.id='t'+a.n+j;L.push(c)})});
 L.push({t:'agarrar',id:'agr',n:'Agarrar',tp:'LUTA',base:3500,desc:'Força × Força. Empate fica com quem agarra.'},
  {t:'derrubar',id:'der',n:'Derrubar',tp:'LUTA',base:3500,desc:'Força × Força. Derrubado: −2 de Defesa.'},
  {t:'sufocar',id:'suf',n:'Sufocar',tp:'LUTA',base:3000,desc:'Precisa estar agarrando. 3 rodadas e o alvo apaga.'},
  {t:'escapar',id:'esc',n:'Escapar',tp:'LUTA',base:2500,desc:'Força × Força para se soltar.'},
  {t:'levantar',id:'lev',n:'Levantar',tp:'MOV',base:1500,desc:'Tira o estado Derrubado.'},
  {t:'defender',id:'def',n:'Defender',tp:'GUARDA',base:2500,desc:'+3 de Defesa e −25% de dano até a próxima ação.'});
 f.tal.forEach((t,i)=>L.push({t:'hab',id:'h'+i,n:t.n,tp:'HABILIDADE',base:3000,desc:String(t.d).split(' ‖ ')[0].slice(0,140)}));
 return L}
/* ---------- resolução ---------- */
function atacar(a,d,k){
 const t=now(),ma=mods(a),md=mods(d);let esq=0,blk=false,ctr=false,evita=false;const inv=tem(a,'invis'),x2=tem(a,'prox2'),L=[];
 a.en-=k.custo||0;a.lastAtk=t;
 if(d.tal.some(x=>A.norm(x.n)==='instinto selvagem')&&!d.used.is){d.used.is=1;evita=true;L.push(`${d.n} se esquiva por instinto.`)}
 else if(d.rx&&d.rxAt<=t&&d.en>=2&&!fora(d)&&!tem(d,'atordoado')){d.en-=2;d.rxAt=t+RODADA;
  if(d.rx==='esq'){esq=3;L.push(`${d.n} esquiva (−2 En).`)}else if(d.rx==='blq'){blk=!inv;L.push(`${d.n} bloqueia (−2 En).`)}
  else{const ra=d10()+E(a,'VEL')+ma.ac,rd=d10()+E(d,'VEL')+md.ac;if(rd>ra){evita=true;L.push(`${d.n} contra-ataca (${rd} × ${ra})!`);const ds=Math.max(1,d10()+E(d,'FOR')-Math.floor(E(a,'RES')/2));a.hp=Math.max(0,a.hp-ds);L.push(`Contra-ataque: ${ds} de dano em ${a.n}.`)}else L.push(`${d.n} tenta contra-atacar e falha.`)}}
 if(inv&&esq&&!evita){esq=0;const r=d10()+E(d,'VEL')-3;if(r>=5+E(a,'VEL')){evita=true;L.push('Esquiva do ataque invisível: teste passou.')}}
 const r=d10(),def=5+E(d,'VEL')+md.df+esq,ac=r+E(a,'VEL')+ma.ac+(k.ac||0),hit=!evita&&r!==1&&(r===10||ac>=def),crit=r===10&&hit;
 if(!hit){L.unshift(`${a.n} usa ${k.n} em ${d.n}: erra (${ac} × Defesa ${def}).`);tira(a,'invis');return L}
 let tot=0;for(let h=0;h<(k.hits||1);h++){let b=d10()+E(a,'FOR');b=Math.floor(b*(crit?1.5:1)*(k.mult||1)*(x2?2:1));
  const red=Math.floor(blk?E(d,'RES'):E(d,'RES')/2),dn=Math.max(1,Math.floor((b-red)*md.red*ma.dm));tot+=dn}
 d.hp=Math.max(0,d.hp-tot);
 L.unshift(`${a.n} usa ${k.n} em ${d.n}: ${crit?'CRÍTICO! ':''}acerta (${ac} × ${def}) e causa ${tot} de dano.`);
 (k.fx||[]).forEach(e=>{if(e==='atordoado'){d.ready=Math.max(d.ready,t)+4000;poe(d,'atordoado',4000)}else if(e==='sangrando')poe(d,'sangrando',RODADA*2,{v:3,nx:t+RODADA});else if(e==='preso')poe(d,'preso',RODADA*3);else poe(d,e,e==='derrubado'?0:null)});
 if(crit&&!tem(d,'fratura')&&Math.random()<.3)poe(d,'fratura',0);
 if(x2){tira(a,'prox2');const rc=Math.floor(tot*.1);a.hp=Math.max(1,a.hp-rc);L.push(`Recuo de ${rc} de HP em ${a.n}.`)}
 tira(a,'invis');if(d.hp<=0){poe(d,'inconsciente',0);L.push(`${d.n} está inconsciente!`)}
 return L}
const forca=(a,d)=>{const ra=d10()+E(a,'FOR'),rd=d10()+E(d,'FOR');return [ra>=rd,ra,rd]};
const ACT={'conviccao':(f,L)=>{poe(f,'conviccao',RODADA*3);f.hp=Math.min(f.hpMax,f.hp+15);L.push(`${f.n} ativa Convicção: +15 HP e +4 em FOR, VEL e RES por 3 rodadas.`)},
 'self-loathing':(f,L)=>{poe(f,'autodesprezo',RODADA*3,{fim:4});L.push(`${f.n} se entrega ao Autodesprezo (+2 FOR/VEL, ×1,15 de dano, −1 acerto).`)},
 'maestria de forca':(f,L)=>{f.en=Math.max(0,f.en-10);poe(f,'prox2',0);L.push(`${f.n} concentra a Força: o próximo golpe causa ×2.`)},
 'maestria de velocidade':(f,L)=>{f.en=Math.max(0,f.en-10);f.ready=now();L.push(`${f.n} age de novo na hora (Maestria de Velocidade).`)},
 'ataques invisiveis':(f,L)=>{f.en=Math.max(0,f.en-8);poe(f,'invis',0);L.push(`${f.n} prepara um Ataque Invisível: ignora Bloqueio e exige teste de esquiva.`)}};
function jogar(f,k,d){
 const t=now(),L=[];tira(f,'defendendo');
 if(k.t==='atk'||k.t==='tec'){if(!d||d.id===f.id)return null;if(tem(f,'sufocando')||tem(f,'sufocado'))return null;L.push(...atacar(f,d,k))}
 else if(k.t==='agarrar'||k.t==='derrubar'||k.t==='sufocar'){if(!d||d.id===f.id)return null;
  if(k.t==='sufocar'&&!tem(f,'agarrando'))return null;const [ok,ra,rd]=forca(f,d);f.lastAtk=t;
  if(!ok&&!(k.t==='agarrar'&&ra===rd))L.push(`${f.n} tenta ${k.n.toLowerCase()} ${d.n} e falha (${ra} × ${rd}).`);
  else if(k.t==='agarrar'){poe(d,'preso',0,{por:f.id});poe(f,'agarrando',0,{alvo:d.id});L.push(`${f.n} agarra ${d.n} (${ra} × ${rd}). Alvo preso.`)}
  else if(k.t==='derrubar'){poe(d,'derrubado',0);L.push(`${f.n} derruba ${d.n} (${ra} × ${rd}).`)}
  else{poe(d,'sufocado',0,{por:f.id,ini:t});poe(f,'sufocando',0,{alvo:d.id});L.push(`${f.n} começa a sufocar ${d.n}: sem ataque, técnica ou Energia; apaga em 3 rodadas.`)}}
 else if(k.t==='escapar'){const c=tem(f,'sufocado')||tem(f,'preso'),h=c&&st.f.find(x=>x.id===c.por);if(!c)return null;
  const [ok,ra,rd]=h?forca(f,h):[true,0,0];if(ok){tira(f,'sufocado');tira(f,'preso');if(h){tira(h,'sufocando');tira(h,'agarrando')}L.push(`${f.n} se solta (${ra} × ${rd}).`)}else L.push(`${f.n} não consegue se soltar (${ra} × ${rd}).`)}
 else if(k.t==='levantar'){if(!tem(f,'derrubado'))return null;tira(f,'derrubado');L.push(`${f.n} se levanta.`)}
 else if(k.t==='defender'){poe(f,'defendendo',0);L.push(`${f.n} se defende: +3 de Defesa e −25% de dano.`)}
 else if(k.t==='hab'){const h=f.tal[+k.id.slice(1)],n=A.norm(h.n).replace(/ç/g,'c'),a=ACT[n];if(a){if(f.used[n])return null;f.used[n]=1;a(f,L)}else L.push(`${f.n} usa a habilidade ${h.n} (aplique o efeito: ${String(h.d).split(' ‖ ')[0].slice(0,160)}).`)}
 const veloz=10/(5+E(f,'VEL')),dl=Math.round(k.base*veloz);f.rd=dl;f.ready=t+dl;
 if(k.uso)f.used['u'+k.id+k.arte]=1;
 L.forEach(log);return L}
/* ---------- relógio (o mestre cuida dos efeitos com o tempo) ---------- */
function tick(){if(!st||!isMaster())return;const t=now(),antes=JSON.stringify(st.f);
 st.f.forEach(f=>{f.cond=f.cond.filter(c=>{if(c.until&&c.until<=t){if(c.fim)f.en=Math.max(0,f.en-c.fim);return false}return true});
  const s=tem(f,'sangrando');if(s&&t>=s.nx){s.nx=t+RODADA;f.hp=Math.max(0,f.hp-s.v);log(`${f.n} sangra: −${s.v} HP.`)}
  if(t>=f.enAt&&t-f.lastAtk>=RODADA){f.enAt=t+RODADA;f.en=Math.min(f.enMax,f.en+5)}
  const su=tem(f,'sufocado');if(su&&t-su.ini>=RODADA*3){f.hp=0;tira(f,'sufocado');const h=st.f.find(x=>x.id===su.por);if(h){tira(h,'sufocando');tira(h,'agarrando')}log(`${f.n} apaga sufocado.`)}
  if(f.hp<=0&&!tem(f,'inconsciente'))poe(f,'inconsciente',0)});
 if(JSON.stringify(st.f)!==antes)push()}
/* ---------- persistência ---------- */
async function load(){const r=await sb.from('look_combate').select('*').eq('campaign_id',camp.id).limit(1);if(r.error){erro=r.error.message;return}row=(r.data||[])[0]||null;st=row?row.data:null}
async function push(){const r=row?await sb.from('look_combate').update({data:st,updated_at:new Date().toISOString()}).eq('id',row.id):await sb.from('look_combate').insert({campaign_id:camp.id,data:st}).select().single();
 if(r.error)return A.msg(r.error.message);if(!row&&r.data)row=r.data}
function assina(){if(subbed===camp.id)return;subbed=camp.id;sb.channel('lkc-'+camp.id).on('postgres_changes',{event:'*',schema:'public',table:'look_combate'},p=>{
 if(p.eventType==='DELETE'){st=null;row=null}else if(p.new&&p.new.campaign_id===camp.id){row=p.new;st=p.new.data}else return;
 if(root&&document.body.contains(root))draw()}).subscribe()}
/* ---------- tela ---------- */
const meus=()=>st?st.f.filter(f=>isMaster()||f.own===user.id):[];
const chip=c=>`<span class="tag">${NOME[c.k]||c.k}</span>`;
const barra=(v,m,cor)=>`<div class="bar"><i style="width:${clamp(100*v/m,0,100)}%;${cor?'background-color:'+cor:''}"></i></div>`;
function fcard(f){const eu=f.id===meId,al=f.id===alvo;return `<div class="card" data-f="${f.id}" style="cursor:pointer;${al?'outline:2px solid var(--rd,#e33);':''}${eu?'border-color:#3b7dd8;':''}${fora(f)?'opacity:.5;':''}">
 <b>${esc(f.n)}</b> <span class="mu">${eu?'(você)':al?'(alvo)':''}</span>${barra(f.hp,f.hpMax)}<div class="mu">HP ${f.hp}/${f.hpMax}</div>${barra(f.en,f.enMax,'#3b7dd8')}<div class="mu">Energia ${f.en}/${f.enMax}</div>
 <div class="bar"><i id="rt-${f.id}" style="width:0;background-color:#d8a13b"></i></div>
 <div style="margin-top:4px">${f.cond.map(chip).join('')}</div></div>`}
function draw(){if(!root)return;const app=root;
 if(erro){app.innerHTML=`<p>Não foi possível abrir o combate: ${esc(erro)}</p><p class="mu">Rode o arquivo 12_lookism_combate.sql no Supabase (SQL Editor) uma vez.</p>`;return}
 if(!st){app.innerHTML=`<h2>Combate</h2>${isMaster()?`<p class="mu">Escolha quem entra na luta.</p><div class="grid">${chars.filter(vis).map(c=>`<label class="card"><input type="checkbox" data-c="${c.id}" checked> ${esc(c.name)}</label>`).join('')}</div><div class="row" style="margin:8px 0;flex-wrap:wrap">${Object.keys(NPC).map(k=>`<button data-npc="${k}">+ ${k}</button>`).join('')}<span class="sp"></span><button class="pr" data-a="ini">Iniciar combate</button></div><div id="npcs" class="mu"></div>`:'<p class="mu">Aguardando o mestre iniciar o combate.</p>'}`;
  let sel=[];app.onclick=async e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.npc){sel.push(b.dataset.npc);app.querySelector('#npcs').textContent='Inimigos: '+sel.join(', ')}
   if(b.dataset.a==='ini'){const ids=[...app.querySelectorAll('[data-c]:checked')].map(x=>x.dataset.c);const f=chars.filter(c=>ids.includes(c.id)).map(fromChar).concat(sel.map(fromNpc));if(!f.length)return A.msg('Escolha ao menos um combatente.');st={f,log:[],t0:now()};log('O combate começou!');await push();draw()}};return}
 const mine=meus();if(!mine.find(f=>f.id===meId))meId=(mine[0]||{}).id;if(!st.f.find(f=>f.id===alvo))alvo=null;
 const me=st.f.find(f=>f.id===meId),lado=s=>st.f.filter(f=>f.side===s).map(fcard).join('');
 app.innerHTML=`<div class="row"><h2 class="sp">Combate em tempo real</h2>${isMaster()?`<button data-a="add">+ Inimigo</button><button class="x" data-a="fim">Encerrar</button>`:''}</div>
 <div class="grid"><div><h3>Mesa</h3>${lado('A')}</div><div><h3>Inimigos</h3>${lado('B')||'<p class="mu">Nenhum.</p>'}</div></div>
 ${me?`<h3 style="margin-top:12px">Suas cartas — ${esc(me.n)} ${mine.length>1?mine.map(f=>`<button data-me="${f.id}" class="${f.id===meId?'pr':''}">${esc(f.n)}</button>`).join(''):''}</h3>
  <div class="row mu" style="gap:6px;flex-wrap:wrap">Reação automática: ${[['esq','Esquiva'],['blq','Bloqueio'],['ctr','Contra-ataque'],['','Nenhuma']].map(([k,n])=>`<button data-rx="${k}" class="${(me.rx||'')===k?'pr':''}">${n}</button>`).join('')}<span class="sp"></span>Alvo: <b>${alvo?esc(st.f.find(f=>f.id===alvo).n):'clique em um combatente'}</b></div>
  <div class="lkh" style="display:flex;gap:8px;overflow-x:auto;padding:8px 0">${cartas(me).map(k=>`<button class="lkc" data-k="${k.id}" title="${esc(k.desc||'')}" style="min-width:132px;max-width:150px;text-align:left;white-space:normal;display:block;padding:8px;border:1px solid var(--ln);border-radius:8px"><span class="mu" style="font-size:11px">${k.tp}${k.arte?' · '+esc(k.arte):''}</span><br><b>${esc(k.n)}</b><br><span class="mu" style="font-size:12px">${k.custo?k.custo+' En. · ':''}${k.mult&&k.mult!==1?'×'+k.mult+' · ':''}${k.ac?(k.ac>0?'+':'')+k.ac+' acerto':''}</span><br><span style="font-size:12px">${esc(String(k.desc||'').slice(0,90))}</span></button>`).join('')}</div>`:''}
 <h3>Registro</h3><div id="lklog" style="max-height:180px;overflow:auto;font-size:13px">${st.log.slice().reverse().map(l=>`<div>${esc(l.tx)}</div>`).join('')}</div>`;
 app.onclick=async e=>{const b=e.target.closest('button'),c=e.target.closest('[data-f]');
  if(b){const d=b.dataset;
   if(d.me){meId=d.me;return draw()}
   if(d.rx!=null){me.rx=d.rx;await push();return draw()}
   if(d.a==='fim'){if(await ask('Encerrar o combate?')){st=null;if(row){await sb.from('look_combate').delete().eq('id',row.id);row=null}draw()}return}
   if(d.a==='add'){const k=prompt0();return}
   if(d.k){const k=cartas(me).find(x=>x.id===d.k),t=now();if(!k||fora(me))return;
    if(me.ready>t)return A.msg('Ainda recuperando o ritmo. Espere a barra amarela encher.');
    if(tem(me,'atordoado'))return A.msg('Você está atordoado.');
    if(k.custo&&me.en<k.custo)return A.msg(`Energia insuficiente (${me.en}/${k.custo}).`);
    if(k.uso&&me.used['u'+k.id+k.arte])return A.msg('Golpe de Nv 4: só uma vez por combate.');
    if((k.t==='atk'||k.t==='tec'||['agarrar','derrubar','sufocar'].includes(k.t))&&!alvo)return A.msg('Escolha um alvo: clique em um combatente.');
    if((tem(me,'sufocando')||tem(me,'sufocado'))&&(k.t==='atk'||k.t==='tec'))return A.msg('Sufocando ou sufocado: sem ataques nem técnicas.');
    const r=jogar(me,k,st.f.find(f=>f.id===alvo));if(!r)return A.msg('Essa carta não pode ser usada agora.');await push();draw()}return}
  if(c){alvo=c.dataset.f===alvo?null:c.dataset.f;draw()}};
 function prompt0(){const o=document.createElement('div');o.className='modal';o.innerHTML=`<div class="card"><h3>Adicionar inimigo</h3><div class="row" style="flex-wrap:wrap">${Object.keys(NPC).map(k=>`<button class="pr" data-n="${k}">${k}</button>`).join('')}</div></div>`;
  o.onclick=async e=>{const k=e.target.dataset.n;if(k){o.remove();st.f.push(fromNpc(k));log(k+' entra na luta.');await push();draw()}else if(e.target===o)o.remove()};document.body.append(o)}}
function raf(){if(!root||!document.body.contains(root)){clearInterval(timer);timer=null;clearInterval(tk);tk=null;return}
 if(!st)return;const t=now();st.f.forEach(f=>{const el=root.querySelector('#rt-'+f.id);if(el)el.style.width=clamp(100*(1-(f.ready-t)/f.rd),0,100)+'%'});
 const me=st.f.find(f=>f.id===meId);root.querySelectorAll('.lkc').forEach(b=>{b.style.opacity=me&&me.ready<=t&&!fora(me)?1:.45})}
function render(app){root=app;assina();draw();if(st===null&&!row&&!erro)load().then(()=>{if(root===app&&document.body.contains(app))draw()});
 if(!timer)timer=setInterval(raf,200);if(!tk)tk=setInterval(()=>{if(root&&document.body.contains(root))tick()},1000)}
return {render,_t:{atacar,mods,fromNpc,cartas,golpeDe,jogar,set:s=>{st=s}}}
})();
