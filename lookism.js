/* lookism.js — Sistema Lookism RPG para o Arquivo Sombrio.
   Usa as globais do index.html (sb, camp, user, prof, chars, view, open, $, esc, save, vis, canEdit, isMaster, post, go, ask, delRow, toChar, fotoResize, avIn).
   Os textos do guia ficam em lookism_dados.js (gerado do PDF "Guia das Roletas v7"), carregado só quando preciso. */
const LOOK=(()=>{
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const d10=()=>1+Math.floor(Math.random()*10);
const ATT=[['FOR','Força'],['VEL','Velocidade'],['INT','Inteligência'],['RES','Resistência']];
const COST=[3,6,10,18],NVN=['Iniciante','Praticante','Avançado','Mestre'];
let secSel=2,q='';

/* ---------------- dados do guia ---------------- */
const dados=()=>window.LOOK_DADOS?Promise.resolve(window.LOOK_DADOS):new Promise((ok,er)=>{const s=document.createElement('script');s.src='lookism_dados.js';s.onload=()=>ok(window.LOOK_DADOS);s.onerror=()=>er(new Error('Não foi possível carregar o guia (lookism_dados.js).'));document.head.append(s)});
const sec=n=>(window.LOOK_DADOS||[]).find(s=>s.num===n)||{c:[],x:''};
const names=n=>sec(n).c.map(x=>x.n);
const find=(n,nome)=>{const k=norm(nome);return sec(n).c.find(x=>norm(x.n)===k)};
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();

/* ---------------- janelas próprias (HUD) ---------------- */
const msg=t=>{const o=document.createElement('div');o.className='modal';o.innerHTML=`<div class="card"><p>${esc(t)}</p><div class="row"><span class="sp"></span><button class="pr">OK</button></div></div>`;o.onclick=e=>{if(e.target===o||e.target.closest('button'))o.remove()};document.body.append(o)};
const POOL={talentos:[2,3],artes:[8,9],treinadores:[7],desv:[5],cla:[6]};
const TIT={talentos:'Adicionar talentos (habilidades)',artes:'Adicionar artes marciais',treinadores:'Adicionar treinadores',desv:'Adicionar desvantagens',cla:'Escolher clã'};
function pick(c,key,after){
 let tab='Do guia',qq='';const o=document.createElement('div');o.className='modal';const pool=POOL[key].flatMap(n=>sec(n).c);
 const add=(n,x)=>{
  if(key==='cla'){c.cla=n;return true}
  if(c[key].some(y=>norm(y.n)===norm(n))){
   if(key==='artes'){const y=c[key].find(y=>norm(y.n)===norm(n));if((+y.nv||1)>=4){msg('Essa arte já está no Nv 4.');return false}y.nv=(+y.nv||1)+1;msg(n+' já estava na ficha: sobe para o Nv '+y.nv+'.');return true}
   msg('Esse item já está na ficha.');return false}
  const it={n};if(key==='talentos'||key==='artes')it.nv=1;if(x&&x.src)it.src=x.src;if(x&&x.d)it.d=x.d;c[key].push(it);return true};
 const draw=()=>{const k=norm(qq);
  const body=tab==='Do guia'?`<div class="row" style="margin:8px 0"><input id="pq" placeholder="Buscar…" value="${esc(qq)}" style="flex:1"></div>`+(pool.map((x,i)=>({x,i})).filter(({x})=>!k||norm(x.n+' '+x.txt).includes(k)).map(({x,i})=>`<details class="xc"><summary><span class="sp"><b>${esc(x.n)}</b><br><span class="mu">${esc([x.src,...(x.tags||[]),x.pct?x.pct+'%':''].filter(Boolean).join(' · '))}</span></span><button class="pr" data-i="${i}">+</button></summary><div class="xb"><p>${esc(x.txt).replace(' ‖ Nv 3: ','<br><b>Nv 3:</b> ')}</p></div></details>`).join('')||'<p class="mu">Nada encontrado.</p>')
  :`<p class="mu">Item livre, fora do guia.</p><input id="fn" placeholder="Nome" style="width:100%"><textarea id="fd" rows="4" placeholder="Descrição" style="width:100%;margin-top:6px"></textarea><br><button class="pr" id="fadd" style="margin-top:6px">Adicionar</button>`;
  o.innerHTML=`<div class="card mbox"><div class="row"><h2 class="sp" style="font-size:20px">${TIT[key]}</h2><button class="x" data-x="1">✕</button></div><div class="tabs" style="margin-top:8px">${['Do guia','Livre'].map(t=>`<a data-tab="${t}" class="${t===tab?'on':''}">${t}</a>`).join('')}</div>${body}</div>`;
  const pq=o.querySelector('#pq');if(pq)pq.oninput=e=>{qq=e.target.value;const p=e.target.selectionStart;draw();const n=o.querySelector('#pq');n.focus();n.setSelectionRange(p,p)}};
 o.onclick=e=>{const d=e.target.dataset,b=e.target.closest('button');
  if(d.x||e.target===o)return o.remove();if(d.tab){tab=d.tab;qq='';return draw()}
  if(b&&b.dataset.i!=null){e.preventDefault();const x=pool[+b.dataset.i];if(add(x.n,x)){after();if(key==='cla')o.remove()}}
  if(b&&b.id==='fadd'){const n=o.querySelector('#fn').value.trim();if(!n)return msg('Dê um nome ao item.');if(add(n,{d:o.querySelector('#fd').value.trim()})){after();o.remove()}}};
 draw();document.body.append(o)}
/* treino: Seção 13, patch V7 (Progresso, Desgaste e XP pago só ao fechar o nível) */
const BAND=[[5,2,30],[10,3,50],[15,5,100],[20,7,150],[25,9,250],[30,11,400],[35,13,600],[40,15,900],[44,18,1300]];
const TAB={artes:[[3,100],[5,300],[8,600]],talentos:[[4,150],[6,400],[10,800]]};
const metaAt=(c,k)=>{const b=BAND.find(b=>(+c.att[k]||0)<=b[0]);return b?{p:b[1],xp:b[2]}:null};
const metaIt=(c,key,x)=>{const t=TAB[key][(+x.nv||1)-1];if(!t)return null;let [p,xp]=t;
 if(key==='talentos'){const g=POOL[key].map(n=>find(n,x.n)).find(Boolean);if(g&&(g.tags||[]).includes('Genética')){p=Math.ceil(p*1.5);xp=Math.ceil(xp*1.5)}}
 if(key==='artes'&&norm(c.cla)==='hwang')xp=Math.ceil(xp*2/3);return {p,xp}};
function treinar(c,tipo,ref,intenso){
 const at=tipo==='att',[key,i]=at?[ref]:ref.split(':'),x=at?null:c[key][+i],m=at?metaAt(c,key):metaIt(c,key,x);
 if(!m)return msg(at?'Em 45 o atributo não evolui mais por treino comum.':'Nível máximo.');
 let cur=at?(+c.pa[key]||0):(+x.pg||0);
 if(cur<m.p){
  if((+c.acoes||0)>=2)return msg('Sem ações de treino nesta sessão (2 por sessão).');
  let add=1+(!at&&key==='artes'&&x.tr?1:0);
  if(intenso){if(!at)return msg('Treino intenso só vale para atributos.');if(c.intenso)return msg('Treino intenso: no máximo 1 por sessão.');add=2;c.desg=(+c.desg||0)+1;c.intenso=1;if(c.desg>=5)c.les[key]=1}
  c.acoes=(+c.acoes||0)+1;cur+=add}
 if(cur>=m.p){if((+c.xp||0)<m.xp){cur=m.p;msg(`Meta cumprida. Falta XP para fechar o nível: ${m.xp-(+c.xp||0)}.`)}
  else{c.xp-=m.xp;cur-=m.p;if(at)c.att[key]=(+c.att[key]||0)+1;else x.nv=(+x.nv||1)+1;if(!at)delete x.pg}}
 if(at)c.pa[key]=cur;else if(x.pg!==undefined||cur)x.pg=cur}

/* ---------------- regras ---------------- */
const tot=(c,k)=>(+((c.att||{})[k])||0)+(+((c.bon||{})[k])||0)-((+c.desg||0)>=3?1:0)-((c.les||{})[k]?2:0);
const hpMax=c=>50+tot(c,'RES')*5;
const enMax=c=>20+tot(c,'RES')*2+tot(c,'INT')*2;
const calc=c=>({vida:hpMax(c),energia:enMax(c),ini:tot(c,'VEL')});
const pts=c=>ATT.reduce((a,[k])=>a+(+((c.att||{})[k])||0),0);
const blank=nome=>{const c={sys:'look',fv:2,player:(prof&&prof.name)||'',idade:'',peso:'',altura:'',att:{FOR:5,VEL:5,INT:5,RES:5},bon:{FOR:0,VEL:0,INT:0,RES:0},xp:0,cla:'',treinadores:[],desv:[],talentos:[],artes:[],notes:''};c.vidaAtual=hpMax(c);c.energiaAtual=enMax(c);return c};
const fix=c=>{c.pa=c.pa||{};c.les=c.les||{};c.att=c.att||{};c.bon=c.bon||{};['treinadores','desv','talentos','artes'].forEach(k=>c[k]=c[k]||[]);c.vidaAtual=clamp(+c.vidaAtual||0,0,hpMax(c));c.energiaAtual=clamp(+c.energiaAtual||0,0,enMax(c))};
const setPath=(o,p,v)=>{const a=p.split('.');let t=o;a.slice(0,-1).forEach(k=>t=t[k]=t[k]||{});t[a[a.length-1]]=v};

/* ---------------- lista de personagens ---------------- */
async function criar(nome){
 const {data,error}=await sb.from('characters').insert({campaign_id:camp.id,owner:user.id,name:nome,data:blank(nome)}).select().single();
 if(error)return msg(error.message);
 if(!chars.find(x=>x.id===data.id))chars.push(toChar(data));go('agentes',data.id)}
function cardList(app){
 const list=chars.filter(vis);
 app.innerHTML=`<div class="row"><h2 class="sp">Personagens: ${list.length}</h2></div>
 <div class="row" style="margin:8px 0"><input id="lknome" placeholder="Nome do novo personagem" style="flex:1"><button class="pr" id="lknovo">Criar personagem</button></div><br>
 <div class="grid">${list.map(c=>{fix(c);const hp=hpMax(c),en=enMax(c);return `<div class="card"><div class="row"><div class="av">${avIn(c)}</div><div class="sp"><h3 style="margin:0">${esc(c.name)}</h3><div class="mu">${esc(c.cla?'Clã '+c.cla:'Sem clã')} · Jogador: ${esc(c.player||'')}</div></div></div>
 <div class="bar"><i style="width:${clamp(100*c.vidaAtual/hp,0,100)}%"></i></div><div class="mu">HP ${c.vidaAtual} / ${hp}</div>
 <div class="bar"><i style="width:${clamp(100*c.energiaAtual/en,0,100)}%;background-color:#3b7dd8"></i></div><div class="mu">Energia ${c.energiaAtual} / ${en}</div>
 <div class="row" style="margin-top:8px"><button class="pr" data-o="${c.id}">Acessar ficha</button><span class="sp"></span>${canEdit(c)?`<button class="x" data-del="${c.id}" title="Excluir">✕</button>`:''}</div></div>`}).join('')||'<p class="mu">Nenhum personagem ainda. Crie o primeiro!</p>'}</div>`;
 const go1=()=>{const n=$('#lknome').value.trim();if(!n)return msg('Dê um nome ao personagem.');criar(n)};
 $('#lknome').onkeydown=e=>{if(e.key==='Enter')go1()};
 app.onclick=async e=>{const b=e.target.closest('[data-o],[data-del],#lknovo');if(!b)return;
  if(b.id==='lknovo')return go1();if(b.dataset.o)return go('agentes',b.dataset.o);
  if(b.dataset.del&&await ask('Excluir este personagem? Isso não pode ser desfeito.')){if(await delRow('characters',b.dataset.del)){chars=chars.filter(x=>x.id!==b.dataset.del);render()}}}}

/* ---------------- ficha ---------------- */
function listBox(c,key,titulo,secN,ed,nv){
 return `<div class="card"><div class="row"><h3 class="sp">${titulo}</h3>${ed?`<button class="pr" data-pick="${key}">+ Adicionar</button>`:''}</div>${c[key].map((x,i)=>{const g=POOL[key].map(n=>find(n,x.n)).find(Boolean),N=+x.nv||1;return `<div style="margin:8px 0;border-bottom:1px solid var(--ln);padding-bottom:6px"><div class="row"><b class="sp">${esc(x.n)}</b>${nv?`<span class="row" style="gap:4px"><button data-nvd="${key}:${i}:-1"${ed&&N>1?'':' disabled'}>−</button><b>Nv ${N}${key==='artes'?' · '+NVN[N-1]:''}</b><button data-nvd="${key}:${i}:1"${ed&&N<4?'':' disabled'}>+</button></span>`:''}${ed?`<button class="x" data-rm="${key}:${i}">✕</button>`:''}</div>
 ${g?`<details class="xc"><summary><span class="mu">${esc([g.src,...(g.tags||[])].filter(Boolean).join(' · ')||'Descrição')}</span></summary><div class="xb"><p>${esc(g.txt).replace(' ‖ Nv 3: ','<br><b>Nv 3:</b> ')}</p></div></details>`:x.d?`<div class="mu" style="font-size:13px">${esc(x.d)}</div>`:''}
 ${nv&&ed?(()=>{const m=key==='artes'||key==='talentos'?metaIt(c,key,x):null;return `<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:4px">${key==='artes'?`<label class="mu"><input type="checkbox" data-tr="${key}:${i}"${x.tr?' checked':''}> treinador da arte (+1 Progresso)</label>`:''}<span class="sp"></span>${m?`<span class="mu">Progresso ${+x.pg||0}/${m.p} · XP ${m.xp}</span><button data-train="${key}:${i}">${(+x.pg||0)>=m.p?'Fechar nível':'Treinar (1 ação)'}</button>`:'<span class="mu">Nível máximo</span>'}</div>`})():''}
 ${key==='artes'?`<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:4px">${COST.slice(0,N).map((p,j)=>`<button data-gp="${i}:${j}">Golpe ${j+1} · ${p} En.</button>`).join('')}</div>`:''}</div>`}).join('')||'<p class="mu">Nenhum.</p>'}</div>`}
function sheet(app){
 const c=chars.find(x=>x.id===open);if(!c||!vis(c)){open=null;return cardList(app)}
 if(!window.LOOK_DADOS){app.innerHTML='<p class="mu">Carregando…</p>';return dados().then(()=>{if(open===c.id&&view==='agentes')sheet(app)}).catch(e=>{app.innerHTML=`<p>${esc(e.message)}</p>`})}
 fix(c);const ed=canEdit(c),dis=ed?'':' disabled',hp=hpMax(c),en=enMax(c),p=pts(c);
 const num=(f,v,x)=>`<input type="number" data-f="${f}" value="${esc(v)}"${dis} ${x||''}>`,txt=(f,v,ph)=>`<input data-f="${f}" value="${esc(v||'')}" placeholder="${ph||''}"${dis}>`;
 app.innerHTML=`<div class="row"><button data-a="voltar">← Personagens</button><span class="sp"></span><button data-a="cartas">Ver cartas</button><button data-a="print">PDF da ficha</button></div><br>
 <div class="card"><div class="row"><div class="av">${avIn(c)}</div><div class="sp"><input data-f="name" value="${esc(c.name)}"${dis} style="font-size:20px;width:100%"><div class="row" style="margin-top:6px">${txt('player',c.player,'Jogador')}${txt('idade',c.idade,'Idade')}${txt('peso',c.peso,'Peso')}${txt('altura',c.altura,'Altura')}</div></div></div>${ed?'<div style="margin-top:6px"><label class="pr" style="display:inline-block;padding:6px 12px;cursor:pointer">Trocar foto<input type="file" id="lkfoto" accept="image/*" hidden></label></div>':''}</div>
 <div class="grid" style="margin-top:10px"><div class="card"><h3>HP</h3><div class="bar"><i style="width:${clamp(100*c.vidaAtual/hp,0,100)}%"></i></div><div class="row">${num('vidaAtual',c.vidaAtual,'min="0" max="'+hp+'"')}<span class="mu">/ ${hp} (50 + Resistência × 5)</span></div></div>
 <div class="card"><h3>Energia</h3><div class="bar"><i style="width:${clamp(100*c.energiaAtual/en,0,100)}%;background-color:#3b7dd8"></i></div><div class="row">${num('energiaAtual',c.energiaAtual,'min="0" max="'+en+'"')}<span class="mu">/ ${en} (20 + RES × 2 + INT × 2)</span></div></div>
 <div class="card"><h3>Experiência</h3>${num('xp',c.xp,'min="0"')}<div class="mu">Custos de XP: Guia, seção 23.</div></div></div>
 <div class="card" style="margin-top:10px"><h3>Atributos</h3><div class="mu">Distribua 20 pontos (mín. 2, máx. 8 cada). Distribuídos: <b${p!==20?' style="color:var(--rd)"':''}>${p}/20</b> · bônus de clã, treinador, habilidade e desvantagem entram na coluna Bônus.</div>
 <div class="grid" style="margin-top:8px">${ATT.map(([k,n])=>`<div class="card" style="text-align:center"><b>${n}</b><div class="row"><label class="mu">Base ${num('att.'+k,(c.att[k]||0),'min="2" max="8"')}</label><label class="mu">Bônus ${num('bon.'+k,(c.bon[k]||0))}</label></div><div style="font-size:28px">${tot(c,k)}</div><button data-rs="${k}">🎲 Teste de ${n}</button>${ed?(()=>{const m=metaAt(c,k),pr=+c.pa[k]||0;return m?`<div class="mu" style="margin-top:4px">Progresso ${pr}/${m.p} · XP ${m.xp}</div><button data-ta="${k}">${pr>=m.p?'Fechar nível':'Treinar'}</button><button data-ti="${k}">Intenso</button>`:'<div class="mu">45: sem treino comum</div>'})():''}</div>`).join('')}</div><div class="row mu" style="margin-top:6px;flex-wrap:wrap"><span class="sp">Treino (patch V7): 2 ações por sessão, Intenso 1 por sessão (2 Progressos e 1 Desgaste). Ações usadas: <b>${+c.acoes||0}/2</b> · Desgaste: <b>${+c.desg||0}</b>${(+c.desg||0)>=3?' · Fadiga (−1 em todos)':''}${Object.keys(c.les).length?' · Lesão em '+Object.keys(c.les).join(', ')+' (−2)':''}</span>${ed?'<button data-a="descanso1">Ação de descanso (−2 Desgaste)</button><button data-a="descansoT">Sessão inteira de descanso</button><button data-a="sessao">Nova sessão de tempo livre</button>':''}</div>
 <div class="row" style="margin-top:8px;flex-wrap:wrap"><button class="pr" data-a="basico">Golpe básico (1d10 + Força)</button><button data-a="rodada">+5 Energia (rodada sem atacar)</button><button data-a="descanso">Descanso longo</button></div></div>
 <div class="card" style="margin-top:10px"><div class="row"><h3 class="sp">Clã: ${esc(c.cla||'Sem clã')}</h3>${ed?`<button class="pr" data-pick="cla">Escolher clã</button>${c.cla?'<button class="x" data-rm="cla:0">✕</button>':''}`:''}</div>${(()=>{const g=find(6,c.cla);return g?`<div class="mu" style="margin-top:6px">${esc(String(g.txt).replace(' ‖ Nv 3: ',' · ')).slice(0,700)}</div>`:''})()}</div>
 <div class="grid" style="margin-top:10px">${listBox(c,'talentos','Talentos (habilidades)',2,ed,1)}${listBox(c,'artes','Artes marciais',8,ed,1)}${listBox(c,'treinadores','Treinadores',7,ed,0)}${listBox(c,'desv','Desvantagens',5,ed,0)}</div>
 <div class="card" style="margin-top:10px"><h3>Anotações</h3><textarea data-f="notes" rows="6" style="width:100%"${dis}>${esc(c.notes||'')}</textarea></div>`;
 const done=()=>{save(c);sheet(app)};
 app.onchange=async e=>{const t=e.target;
  if(t.dataset.tr){const [k,i]=t.dataset.tr.split(':');c[k][+i].tr=t.checked;return done()}
  if(t.id==='lkfoto'&&t.files[0]){try{c.foto=await fotoResize(t.files[0]);done()}catch(er){msg(er.message)}return}
  if(t.dataset.f){let v=t.type==='number'?(t.value===''?0:+t.value):t.value;setPath(c,t.dataset.f,v);if(t.dataset.f==='name')c.name=String(v);done();return}
  };
 app.onclick=async e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.a==='voltar')return go('agentes');
  if(d.a==='cartas')return LOOKX.colecao(c);
  if(d.a==='print')return printFichas([c]);
  if(d.rs){const k=d.rs,r=d10(),t=tot(c,k);return post(c,'Teste de '+ATT.find(a=>a[0]===k)[1],{kind:'red',total:r+t,res:'',cls:'',expr:`1d10 [${r}] + ${k} ${t}`,note:''})}
  if(d.a==='basico'){const r=d10(),f=tot(c,'FOR');return post(c,'Golpe básico (dano)',{kind:'red',total:r+f,res:'',cls:'',expr:`1d10 [${r}] + FOR ${f}`,note:'Multiplicadores valem sobre o dano base do golpe.'})}
  if(d.a==='rodada'){c.energiaAtual=clamp(c.energiaAtual+5,0,en);return done()}
  if(d.a==='descanso'){c.energiaAtual=en;c.vidaAtual=clamp(c.vidaAtual+Math.floor(hp*.25),0,hp);return done()}
  if(d.rm){const [k,i]=d.rm.split(':');if(k==='cla')c.cla='';else c[k].splice(+i,1);return done()}
  if(d.pick)return pick(c,d.pick,done);
  if(d.nvd){const [k,i,s]=d.nvd.split(':');const x=c[k][+i];x.nv=clamp((+x.nv||1)+(+s),1,4);return done()}
  if(d.a==='sessao'){c.acoes=0;c.intenso=0;return done()}
  if(d.a==='descanso1'){if((+c.acoes||0)>=2)return msg('Sem ações de treino nesta sessão.');c.acoes++;c.desg=Math.max(0,(+c.desg||0)-2);if(c.desg<5)c.les={};return done()}
  if(d.a==='descansoT'){c.desg=0;c.les={};c.acoes=2;return done()}
  if(d.ta||d.ti)return treinar(c,'att',d.ta||d.ti,!!d.ti),done();
  if(d.train)return treinar(c,'item',d.train,false),done();
  
  if(d.gp){const [i,j]=d.gp.split(':').map(Number),a=c.artes[i],custo=COST[j];if(c.energiaAtual<custo)return msg(`Energia insuficiente (${c.energiaAtual}/${custo}).`);c.energiaAtual-=custo;save(c);
   await post(c,`${a.n}: golpe ${j+1}`,{kind:'red',total:custo,res:'',cls:'',expr:`Gasta ${custo} de Energia`,note:j===3?'Golpe de Nv 4: só uma vez por combate.':''});return sheet(app)}}}

/* ---------------- biblioteca (guia) ---------------- */
const cardHTML=(x,sn)=>`<div class="card" style="margin-bottom:8px"><div class="row"><b class="sp">${esc(x.n)}</b>${x.pct?`<span class="tag">${esc(x.pct)}%</span>`:''}${(x.tags||[]).map(t=>`<span class="tag">${esc(t)}</span>`).join('')}${sn?`<span class="mu">${esc(sn)}</span>`:''}</div><div style="margin-top:6px;font-size:14px">${esc(x.txt).replace(' ‖ Nv 3: ','<br><b>Nv 3 (descrição base):</b> ')}</div></div>`;
function libBody(){
 const k=norm(q),o=[];
 if(k){(window.LOOK_DADOS||[]).forEach(s=>{s.c.filter(x=>norm(x.n+' '+x.txt).includes(k)).forEach(x=>o.push(cardHTML(x,s.t)));
   s.x.split(/\n{2,}/).filter(p=>norm(p).includes(k)).slice(0,6).forEach(p=>o.push(`<div class="card" style="margin-bottom:8px"><div class="mu">${esc(s.t)}</div><div style="white-space:pre-wrap;font-size:14px">${esc(p)}</div></div>`))});
  return o.join('')||'<p class="mu">Nada encontrado.</p>'}
 const s=sec(secSel);
 return `<h3>${secSel}. ${esc(s.t||'')} <span class="mu">(págs. ${(s.pg||[]).join('–')})</span></h3>${s.c.map(x=>cardHTML(x)).join('')}${s.x?`<div class="card" style="white-space:pre-wrap;font-size:14px">${esc(s.x)}</div>`:''}`}
function lib(app){
 if(!window.LOOK_DADOS){app.innerHTML='<p class="mu">Carregando o guia…</p>';return dados().then(()=>{if(view==='biblioteca')lib(app)}).catch(e=>{app.innerHTML=`<p>${esc(e.message)}</p>`})}
 app.innerHTML=`<div class="row"><h2 class="sp">Guia das Roletas</h2></div><div class="row" style="margin:8px 0"><input id="lkq" placeholder="Buscar no guia (habilidade, clã, treinador, regra…)" value="${esc(q)}" style="flex:1"></div>
 <div class="row" style="flex-wrap:wrap;gap:6px;margin-bottom:10px">${window.LOOK_DADOS.map(s=>`<button class="${s.num===secSel&&!q?'pr':''}" data-s="${s.num}">${s.num} ${esc(s.t)}</button>`).join('')}</div><div id="lkb">${libBody()}</div>`;
 $('#lkq').oninput=e=>{q=e.target.value;$('#lkb').innerHTML=libBody()};
 app.onclick=e=>{const b=e.target.closest('[data-s]');if(!b)return;secSel=+b.dataset.s;q='';lib(app)}}

/* ---------------- impressão ---------------- */
function printHTML(c){fix(c);const e=esc,L=a=>a.map(x=>e(x.n)+(x.nv?' (Nv '+x.nv+')':'')).join(', ')||'—';
 return `<section class="pf-doc"><div class="pf-page"><div class="pf-top"><div class="pf-id"><h1>${e(c.name)}</h1><div>${e(c.cla?'Clã '+c.cla:'Sem clã')} · Jogador: ${e(c.player||'')} · ${e(c.idade||'')} ${e(c.peso||'')} ${e(c.altura||'')}</div></div></div>
 <div class="pf-att">${ATT.map(([k,n])=>`<div><b>${n}</b><span>${tot(c,k)}</span></div>`).join('')}</div>
 <div class="pf-vit"><div><b>HP</b> ${c.vidaAtual} / ${hpMax(c)}</div><div><b>Energia</b> ${c.energiaAtual} / ${enMax(c)}</div><div><b>XP</b> ${+c.xp||0}</div></div>
 <h3>Talentos</h3><p class="pf-it">${L(c.talentos)}</p><h3>Artes marciais</h3><p class="pf-it">${L(c.artes)}</p><h3>Treinadores</h3><p class="pf-it">${L(c.treinadores)}</p><h3>Desvantagens</h3><p class="pf-it">${L(c.desv)}</p>
 <h3>Anotações</h3><p class="pf-it" style="white-space:pre-wrap">${e(c.notes||'')}</p></div></section>`}

const agentes=app=>open?sheet(app):cardList(app);
return {is:()=>!!camp&&camp.system==='lookism',agentes,lib,calc,printHTML,tot,find,sec,msg,norm,fix,dados,
 nav:[['agentes','Personagens'],['cartas','Cartas'],['biblioteca','Guia'],['mesa','Mesa'],['tabuleiro','Tabuleiro']]}
})();
