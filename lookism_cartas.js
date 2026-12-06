/* lookism_cartas.js — Card Battle ligado ao Arquivo Sombrio.
   Usa as fichas do site (tabela characters), as regras da Seção 17 (lk_rules.js) e as cartas lidas do guia (lk_cards.js).
   Sincronização: tabela look_cartas (13_lookism_cartas.sql). O mestre é quem resolve as jogadas (uma só escrita no "estado");
   jogadores mandam a intenção (carta e alvo) e respondem ao pedido de reação do próprio personagem. */
const LOOKX=(()=>{
const R=Rules,C=Cards,A=LOOK; // const global não vira window.X, então lê direto
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let rows={},B=null,root=null,subbed=null,busy=false,alvoSel=null,meSel=null,tab='todas',erro='',lastLog=0,ult=0,timer=null,lastPed=0,iaPend=false;
/* ---------- estilo ---------- */
if(!document.getElementById('lkx-css')){const s=document.createElement('style');s.id='lkx-css';s.textContent=`
.lx-cartas{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}.lx-mao{display:flex;gap:10px;overflow-x:auto;padding:10px 2px}.lx-mao .lx-cd{width:140px;flex:none}
.lx-cd{position:relative;aspect-ratio:5/7.2;border-radius:10px;padding:6px;display:flex;flex-direction:column;gap:3px;background:linear-gradient(170deg,#1f1f22,#0d0d0f);border:2px solid #555;cursor:pointer;overflow:hidden;font-size:11px;color:#eee;text-align:left}
.lx-cd.n0{border-color:#6a6a72}.lx-cd.n1{border-color:#8c8c95}.lx-cd.n2{border-color:#fff}.lx-cd.n3{border-color:#ff7a1a;box-shadow:0 0 10px #ff7a1a40}.lx-cd.n4{border-color:#ff4a1a;box-shadow:0 0 16px #ff4a1a80;background:linear-gradient(170deg,#3a1708,#0d0d0f)}
.lx-cd.acao{border-style:dashed}.lx-cd.off{opacity:.38;filter:grayscale(.6)}.lx-cd.bloq{filter:grayscale(1);opacity:.5}
.lx-top{display:flex;justify-content:space-between;gap:4px}.lx-nm{font:700 12px/1.1 Impact,sans-serif;text-transform:uppercase}.lx-cost{background:#ff7a1a;color:#140a02;border-radius:50%;width:22px;height:22px;flex:none;display:flex;align-items:center;justify-content:center;font-weight:800}
.lx-art{flex:1;min-height:0;border-radius:6px;background:repeating-linear-gradient(135deg,#2a2a2e 0 6px,#222226 6px 12px);display:flex;align-items:center;justify-content:center}.lx-art i{font:700 44px Impact;color:#fff2;font-style:normal}
.lx-meta{font-size:9.5px;color:#ff9a4d;text-transform:uppercase}.lx-st{font-weight:700}.lx-tx{font-size:10px;color:#b9b9c0;max-height:3.6em;overflow:hidden}.lx-tag{position:absolute;top:30px;right:4px;background:#e2433a;border-radius:3px;padding:0 4px;font:700 9px sans-serif}.lx-tag.m{background:#6b4a14}
.lx-campo{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0}.lx-lt{position:relative;border:1px solid var(--ln,#333);border-radius:10px;padding:10px;display:flex;gap:10px;cursor:pointer}.lx-lt.al{outline:2px solid #ff7a1a}.lx-lt.me{border-color:#3b8bd8}.lx-lt.ko{opacity:.45;filter:grayscale(1)}
.lx-img{width:60px;height:78px;flex:none;border-radius:8px;background:#222 center/cover;display:flex;align-items:center;justify-content:center;font:26px Impact;color:#ff7a1a}
.lx-bar{height:8px;background:#000;border-radius:4px;overflow:hidden;margin:3px 0}.lx-bar i{display:block;height:100%;transition:width .5s}.lx-hp i{background:linear-gradient(90deg,#e2433a,#ff7a1a)}.lx-en i{background:linear-gradient(90deg,#999,#fff)}
.lx-chip{display:inline-block;background:#3a1d0a;border:1px solid #ff7a1a;border-radius:9px;padding:0 7px;margin:2px 3px 0 0;font-size:11px}
.lx-log{max-height:190px;overflow:auto;font-size:13px;border:1px solid var(--ln,#333);border-radius:8px;padding:6px}.lx-log div{padding:2px 0;border-bottom:1px solid #1a1a1d}.lx-log .crit,.lx-log .hit{color:#ffb089}.lx-log .esq,.lx-log .blq,.lx-log .ctr{color:#8fc3ff}.lx-log .miss{color:#888}.lx-log .ko{color:#e2433a;font-weight:700}
.lx-num{position:absolute;right:10px;top:4px;font:26px Impact;color:#fff;text-shadow:0 0 6px #000;animation:lxs 1.1s forwards;pointer-events:none}@keyframes lxs{to{transform:translateY(-40px);opacity:0}}@keyframes lxt{20%{transform:translateX(-6px)}40%{transform:translateX(6px)}60%{transform:translateX(-3px)}80%{transform:translateX(3px)}}.lx-tremer{animation:lxt .45s}
@media(max-width:720px){.lx-campo{grid-template-columns:1fr}}`;document.head.append(s)}
/* ---------- dados ---------- */
const dadosOk=()=>A.dados();
const charDe=id=>chars.find(c=>c.id===id);
const cartasDe=f=>f.ref&&charDe(f.ref)?C.baralho(charDe(f.ref)):(f.npc==='capanga'?R.capanga('B').cartas:[]);
function lutador(c,lado,ia,cheio){A.fix(c);const T=k=>A.tot(c,k),hp=50+T('RES')*5,en=20+T('RES')*2+T('INT')*2;
 const f=R.nova({n:c.name,lado,ia,ref:c.id,img:c.foto||'',att:{FOR:T('FOR'),VEL:T('VEL'),INT:T('INT'),RES:T('RES')},hpMax:hp,enMax:en,hp:cheio?hp:clamp(+c.vidaAtual||hp,1,hp),en:cheio?en:clamp(+c.energiaAtual||0,0,en),cartas:C.baralho(c)});f.own=c.owner;return f}
const serializa=b=>({f:b.f.map(f=>{const o={...f};delete o.cartas;delete o.hab;return o}),ordem:b.ordem.map(f=>f.id),i:b.i,round:b.round,log:b.log.slice(-60),fim:b.fim,cfg:b.cfg,salvo:!!b.salvo,nlog:b.nlog||0});
function revive(s){const b=Object.create(R.Battle.prototype);Object.assign(b,{f:s.f,cfg:{...R.CONFIG,...(s.cfg||{})},round:s.round,log:s.log||[],ev:[],fim:s.fim,i:s.i,salvo:s.salvo,nlog:s.nlog||0});
 b.f.forEach(f=>{f.cartas=cartasDe(f)});b.ordem=s.ordem.map(id=>b.f.find(x=>x.id===id));return b}
/* ---------- persistência ---------- */
async function load(){const r=await sb.from('look_cartas').select('*').eq('campaign_id',camp.id);if(r.error){erro=r.error.message;return}
 rows={};(r.data||[]).forEach(x=>rows[x.kind]=x.data);B=rows.estado?revive(rows.estado):null}
const put=async(kind,data)=>{const r=await sb.from('look_cartas').upsert({campaign_id:camp.id,kind,data,updated_at:new Date().toISOString()},{onConflict:'campaign_id,kind'});if(r.error)A.msg(r.error.message)};
const del=kind=>sb.from('look_cartas').delete().eq('campaign_id',camp.id).eq('kind',kind);
const grava=()=>put('estado',serializa(B));
function assina(){if(subbed===camp.id)return;subbed=camp.id;sb.channel('lkx-'+camp.id).on('postgres_changes',{event:'*',schema:'public',table:'look_cartas'},p=>{
 const n=p.new,o=p.old;if(p.eventType==='DELETE'){if(o&&o.kind){rows[o.kind]=null;if(o.kind==='estado')B=null}}else if(n&&n.campaign_id===camp.id){rows[n.kind]=n.data;if(n.kind==='estado')B=revive(n.data)}else return;
 if(root&&document.body.contains(root)){draw();ciclo()}}).subscribe()}
/* ---------- quem controla ---------- */
const ctl=f=>!!f&&((!f.ia&&f.own===user.id)||isMaster());
/* ---------- resolução (só o mestre) ---------- */
async function pedirReacaoLocal(d,a,g){return new Promise(ok=>{const c=R.CONFIG.reacaoCusto,k=R.CONFIG.contraCusto,rg=B.reacoes(d);
 const m=document.createElement('div');m.className='modal';m.innerHTML=`<div class="card mbox"><h2 style="font-size:20px">${esc(d.n)}: reação</h2><p>${esc(a.n)} usa <b>${esc(g.n)}</b>.</p><div style="display:flex;flex-direction:column;gap:8px">
  <button class="pr" data-r="esq" ${d.en<c?'disabled':''}>Esquiva (${c} Energia): +3 de Defesa</button><button class="pr" data-r="blq" ${d.en<c?'disabled':''}>Bloqueio (${c} Energia): Resistência inteira na Redução</button><button class="pr" data-r="ctr" ${d.en<k?'disabled':''}>Contra-ataque (${k} Energia)</button>
  ${rg.map(x=>`<button class="pr" data-r="g:${esc(x.id)}">${esc(x.n)} (${x.custo} Energia)</button>`).join('')}<button data-r="">Sem reação</button></div></div>`;
 m.onclick=e=>{const b=e.target.closest('[data-r]');if(b){m.remove();ok(b.dataset.r||null)}};document.body.append(m)})}
async function reacaoDe(d,a,g){
 if(!B.precisaReacao(d,g))return null;
 if(d.ia)return R.IA.reagir(B,d,a,g);
 if(d.own===user.id||(isMaster()&&!d.own))return pedirReacaoLocal(d,a,g);
 const t=Date.now();await put('pedido',{alvo:d.id,atk:a.id,card:g.id,ts:t});
 for(let i=0;i<60;i++){await new Promise(r=>setTimeout(r,500));if(rows.resp&&rows.resp.ts===t){const rx=rows.resp.rx||null;await del('pedido');await del('resp');rows.resp=null;return rx}}
 await del('pedido');return null}
async function resolve(it){
 if(!B||B.fim||busy)return;const a=B.atual;busy=true;
 try{
  if(it.cid==='__pass'){B.passar()}
  else{const g=a.cartas.find(x=>x.id===it.cid);const d=B.f.find(x=>x.id===it.alvo)||B.oponente(a);
   if(g&&a.id===it.fid){const er=B.usavel(a,g);if(!er){const rx=await reacaoDe(d,a,g);B.jogar(g,d,rx)}}}
  await fecha();await grava();await del('intent');rows.intent=null}
 finally{busy=false}draw()}
async function fecha(){if(!B.fim||B.salvo)return;B.salvo=true;
 B.f.forEach(f=>{const c=f.ref&&charDe(f.ref);if(c){c.vidaAtual=clamp(f.hp,0,f.hpMax);c.energiaAtual=clamp(f.en,0,f.enMax);save(c)}})}
async function turnoIA(){if(busy||!B||B.fim||!B.atual.ia)return;busy=true;const a=B.atual;
 try{if(R.tem(a,'derrubado')&&a.mov>0){const l=a.cartas.find(c=>c.id==='levantar');if(l&&!B.usavel(a,l))B.jogar(l,null)}
  if(a.acao>0){const p=R.IA.escolher(B,a);if(p){const d=B.oponente(a);const rx=await reacaoDe(d,a,p.c);B.jogar(p.c,d,rx)}}
  if(!B.fim)B.passar();await fecha();await grava()}finally{busy=false}draw()}
function ciclo(){if(!isMaster()||!B)return;
 if(rows.intent&&rows.intent.ts>ult&&!busy){ult=rows.intent.ts;resolve(rows.intent);return}
 if(B.atual&&B.atual.ia&&!busy&&!B.fim&&!iaPend){iaPend=true;setTimeout(()=>{iaPend=false;turnoIA()},1000)}}
/* ---------- cartas e telas ---------- */
const imgFoto=c=>c&&c.foto?`background-image:url(${c.foto})`:'';
function cartaHTML(g,o={}){const st=(g.auto||[]).join(' · ')||(g.mult&&g.mult!==1?'×'+String(g.mult).replace('.',','):''),man=(g.manual||[]).length;
 return `<div class="lx-cd n${g.nv||0} ${g.cat}${o.bloq?' bloq':''}${o.off?' off':''}" data-c="${esc(g.id)}" title="${esc(o.off||g.desc||'')}"><div class="lx-top"><span class="lx-nm">${esc(g.n)}</span><span class="lx-cost">${g.custo||0}</span></div>
 <div class="lx-art"><i>${esc((g.arte||'?')[0])}</i></div><div class="lx-meta">${esc(g.arte)}${g.nv?' · Nv '+g.nv:''}${g.t==='reacao'?' · Reação':''}</div><div class="lx-st">${esc(st)||'&nbsp;'}</div><div class="lx-tx">${esc(String(g.desc||'').slice(0,150))}</div>${g.rev==='conferir'?'<div class="lx-tag">CONFERIR</div>':man?'<div class="lx-tag m">MANUAL</div>':''}</div>`}
function detalhe(g){const o=document.createElement('div');o.className='modal';o.innerHTML=`<div class="card mbox"><div class="row"><h2 class="sp" style="font-size:20px">${esc(g.n)}</h2><button class="x" data-x>✕</button></div><p class="mu">${esc(g.arte)}${g.nv?' · Nv '+g.nv:''} · custo ${g.custo||0} de Energia</p><p>${esc(g.desc)}</p>
 ${(g.auto||[]).length?`<p class="mu">Automático: ${esc(g.auto.join(' · '))}</p>`:''}${(g.manual||[]).length?`<p style="border-left:3px solid #ff7a1a;padding-left:8px">Aplicar à mão: ${esc(g.manual.join(' '))}</p>`:''}${(g.conf||[]).length?`<p style="border-left:3px solid #e2433a;padding-left:8px">Conferir: ${esc(g.conf.join('; '))}</p>`:''}</div>`;
 o.onclick=e=>{if(e.target===o||e.target.closest('[data-x]'))o.remove()};document.body.append(o)}
/* coleção da ficha (botão "Ver cartas" no lookism.js) */
async function colecao(c){await dadosOk();A.fix(c);const todas=C.colecao(c);let fa='';const o=document.createElement('div');o.className='modal';
 const draw1=()=>{const L=todas.filter(g=>!fa||g.arte===fa);o.innerHTML=`<div class="card mbox" style="max-width:900px"><div class="row"><h2 class="sp" style="font-size:20px">Cartas de ${esc(c.name)}</h2><button class="x" data-x>✕</button></div>
  <div class="row"><select id="lxfa"><option value="">Todas as artes</option>${[...new Set(todas.map(g=>g.arte))].map(n=>`<option${n===fa?' selected':''}>${esc(n)}</option>`).join('')}</select></div>
  <p class="mu">${L.filter(g=>!g.bloq).length} desbloqueadas de ${L.length}. As cartas liberam sozinhas quando a arte sobe de nível na ficha.</p><div class="lx-cartas">${L.map(g=>cartaHTML(g,{bloq:g.bloq})).join('')}</div></div>`;
  o.querySelector('#lxfa').onchange=e=>{fa=e.target.value;draw1()}};
 o.onclick=e=>{if(e.target===o||e.target.closest('[data-x]'))return o.remove();const k=e.target.closest('[data-c]');if(k){const g=todas.find(x=>x.id===k.dataset.c);if(g)detalhe(g)}};draw1();document.body.append(o)}
const pct=(v,m)=>clamp(100*v/Math.max(1,m),0,100);
function painel(f){return `<div class="lx-lt${f.id===alvoSel?' al':''}${f.id===meSel?' me':''}${R.fora(f)?' ko':''}" data-f="${f.id}"><div class="lx-img" style="${imgFoto(charDe(f.ref))}">${imgFoto(charDe(f.ref))?'':esc(f.n[0])}</div><div class="sp" style="flex:1"><b>${esc(f.n)}</b> <span class="mu">${f.lado==='A'?'Mesa':'Inimigos'}${f.ia?' · IA':''}</span>
 <div class="lx-bar lx-hp"><i style="width:${pct(f.hp,f.hpMax)}%"></i></div><small>HP ${f.hp}/${f.hpMax}${f.defendendo?' · Defendendo':''}</small>${f.fixo?'':`<div class="lx-bar lx-en"><i style="width:${pct(f.en,f.enMax)}%"></i></div><small>Energia ${f.en}/${f.enMax} · Reação ${f.reacao?'pronta':'usada'}</small>`}
 <div>${f.estados.map(e=>`<span class="lx-chip">${R.NOME[e.k]||e.k}${e.k==='sufocando'?' '+e.c+'/3':''}${e.k==='sangrando'?' −'+e.v:''}${e.k==='mod'?' '+(e.v>0?'+':'')+e.v+' '+(e.stat==='ESQ'?'Esq':e.stat)+' ('+e.r+')':''}</span>`).join('')}</div></div></div>`}
function lobby(app){
 if(!isMaster()){app.innerHTML='<h2>Cartas</h2><p class="mu">Aguardando o mestre iniciar a luta de cartas.</p>';return}
 const L=chars.filter(vis);
 app.innerHTML=`<h2>Cartas</h2><p class="mu">O mestre monta a luta. Cada personagem entra com as cartas da própria ficha (artes marciais e níveis). Ao fim, HP e Energia voltam para a ficha.</p>
 <div class="grid">${L.map(c=>`<div class="card"><b>${esc(c.name)}</b><div class="row" style="gap:6px;margin-top:6px"><select data-lado="${c.id}"><option value="">Fora</option><option value="A">Mesa</option><option value="B">Inimigo</option></select><label class="mu"><input type="checkbox" data-ia="${c.id}"> IA</label></div></div>`).join('')}</div>
 <div class="row" style="margin:10px 0"><label class=\"mu\"><input type=\"checkbox\" id=\"lxfull\" checked> Começar com HP e Energia cheios</label><button data-npc>+ Capanga (inimigo)</button><span class="sp"></span><button class="pr" data-ini>Iniciar luta</button></div><div id="lxn" class="mu"></div>`;
 let capangas=0;
 app.onclick=async e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.npc!=null){capangas++;$('#lxn').textContent='Capangas: '+capangas;return}
  if(b.dataset.ini!=null){const fs=[],cheio=app.querySelector('#lxfull').checked;L.forEach(c=>{const l=app.querySelector(`[data-lado="${c.id}"]`).value;if(l)fs.push(lutador(c,l,app.querySelector(`[data-ia="${c.id}"]`).checked,cheio))});
   for(let i=0;i<capangas;i++){const k=R.capanga('B');k.npc='capanga';k.n='Capanga'+(capangas>1?' '+(i+1):'');fs.push(k)}
   if(!fs.some(f=>f.lado==='A')||!fs.some(f=>f.lado==='B'))return A.msg('Coloque ao menos um personagem de cada lado.');
   B=new R.Battle(fs);lastLog=B.nlog||0;await grava();draw();ciclo()}}}
function draw(){if(!root)return;const app=root;
 if(erro){app.innerHTML=`<p>Não foi possível abrir as cartas: ${esc(erro)}</p><p class="mu">Rode o arquivo 13_lookism_cartas.sql no Supabase (SQL Editor) uma vez.</p>`;return}
 if(!B)return lobby(app);
 const a=B.atual,mine=B.f.filter(f=>ctl(f)&&!f.ia);if(!mine.find(f=>f.id===meSel))meSel=null;
 const vez=!B.fim&&!a.ia&&ctl(a);if(vez)meSel=a.id;else if(!meSel&&mine[0])meSel=mine[0].id;
 const me=B.f.find(f=>f.id===meSel),inim=B.f.filter(f=>f.lado!==(me||a).lado&&!R.fora(f));if(!B.f.find(f=>f.id===alvoSel&&!R.fora(f)))alvoSel=(inim[0]||{}).id;
 const mao=vez?a.cartas.filter(c=>tab==='todas'||(tab==='arte'?c.cat==='arte':tab==='basico'?c.cat==='basico':c.cat==='acao'||c.cat==='mov')):[];
 app.innerHTML=`<div class="row"><b class="sp">Rodada ${B.round} · Vez de ${esc(a.n)}</b>${isMaster()?'<button class="x" data-fim>Encerrar</button>':''}</div><div class="mu">Iniciativa: ${B.ordem.map(f=>esc(f.n)).join(' › ')}</div>
 <div class="lx-campo">${B.f.map(painel).join('')}</div>
 ${B.fim?`<div class="card"><b>${esc((B.f.find(f=>f.lado===B.fim.vencedor)||{}).n||'')} venceu em ${B.fim.rodadas} rodada(s).</b> HP e Energia foram salvos nas fichas.</div>`:vez?`<div class="row" style="flex-wrap:wrap">${[['todas','Todas'],['arte','Golpes de arte'],['basico','Básicas'],['acao','Ações']].map(([k,n])=>`<button data-tab="${k}" class="${tab===k?'pr':''}">${n}</button>`).join('')}<span class="sp"></span><span class="mu">Ação ${a.acao}/1 · Movimento ${a.mov}/1 · Alvo: ${esc((B.f.find(f=>f.id===alvoSel)||{}).n||'—')}</span><button data-pass>Passar turno</button></div>
 <div class="lx-mao">${mao.map(g=>cartaHTML(g,{off:B.usavel(a,g)})).join('')}</div>`:`<p class="mu">${a.ia?'Turno de '+esc(a.n)+'…':'Aguardando '+esc(a.n)+'.'}</p>`}
 <div class="lx-log">${B.log.slice(-40).reverse().map(e=>`<div class="${e.k}">${esc(e.tx)}</div>`).join('')}</div>`;
 anima();pedido();
 app.onclick=async e=>{
  if(e.target.closest('[data-fim]')){if(await ask('Encerrar a luta de cartas?')){B=null;rows={};await del('estado');await del('intent');await del('pedido');await del('resp');draw()}return}
  const t=e.target.closest('[data-tab]');if(t){tab=t.dataset.tab;return draw()}
  if(e.target.closest('[data-pass]'))return enviar({cid:'__pass'});
  const k=e.target.closest('.lx-cd');if(k){const g=a.cartas.find(x=>x.id===k.dataset.c);if(!g)return;const er=B.usavel(a,g);if(er)return A.msg(er);
   if(g.t==='atk'||['agarrar','sufocar'].includes(g.id))if(!alvoSel)return A.msg('Escolha um alvo clicando em um inimigo.');return enviar({cid:g.id,alvo:alvoSel})}
  const p=e.target.closest('[data-f]');if(p){alvoSel=p.dataset.f;draw()}}}
async function enviar(it){const a=B.atual;it={...it,fid:a.id,ts:Date.now()};if(isMaster()){ult=it.ts;return resolve(it)}await put('intent',it)}
function pedido(){const p=rows.pedido;if(!p||p.ts===lastPed)return;const d=B&&B.f.find(f=>f.id===p.alvo);if(!d||d.own!==user.id||isMaster())return;lastPed=p.ts;
 const a=B.f.find(f=>f.id===p.atk),g=a&&a.cartas.find(c=>c.id===p.card);if(!a||!g)return;
 const c=R.CONFIG.reacaoCusto,k=R.CONFIG.contraCusto,rg=B.reacoes(d);const m=document.createElement('div');m.className='modal';
 m.innerHTML=`<div class="card mbox"><h2 style="font-size:20px">${esc(d.n)}: reação</h2><p>${esc(a.n)} usa <b>${esc(g.n)}</b>. Você tem uma Reação por rodada.</p><div style="display:flex;flex-direction:column;gap:8px">
  <button class="pr" data-r="esq" ${d.en<c?'disabled':''}>Esquiva (${c} Energia): +3 de Defesa</button><button class="pr" data-r="blq" ${d.en<c?'disabled':''}>Bloqueio (${c} Energia): Resistência inteira na Redução</button><button class="pr" data-r="ctr" ${d.en<k?'disabled':''}>Contra-ataque (${k} Energia)</button>
  ${rg.map(x=>`<button class="pr" data-r="g:${esc(x.id)}">${esc(x.n)} (${x.custo} Energia)</button>`).join('')}<button data-r="">Sem reação</button></div></div>`;
 m.onclick=e=>{const b=e.target.closest('[data-r]');if(b){m.remove();put('resp',{ts:p.ts,rx:b.dataset.r||null})}};document.body.append(m)}
function anima(){if(!B)return;const novos=lastLog?B.log.filter(e=>e.n>lastLog):[];lastLog=B.nlog||0;
 novos.forEach(e=>{if(!e.alvo||!root)return;const el=root.querySelector(`[data-f="${e.alvo}"]`);if(!el)return;if(e.v){const n=document.createElement('span');n.className='lx-num';n.textContent='−'+e.v;el.append(n);setTimeout(()=>n.remove(),1100)}
  el.classList.add('lx-tremer');setTimeout(()=>el.classList.remove('lx-tremer'),500)})}
function render(app){root=app;assina();draw();dadosOk().then(()=>load()).then(()=>{if(root===app&&document.body.contains(app)){draw();ciclo()}}).catch(e=>{erro=e.message;draw()});
 if(!timer)timer=setInterval(()=>{if(root&&document.body.contains(root))ciclo()},2500)}
return {render,colecao,_t:{serializa,revive,lutador,set:b=>{B=b},get:()=>B,rows:()=>rows,enviar}}
})();
