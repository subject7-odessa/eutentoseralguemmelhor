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

/* ---------------- regras ---------------- */
const tot=(c,k)=>(+((c.att||{})[k])||0)+(+((c.bon||{})[k])||0);
const hpMax=c=>50+tot(c,'RES')*5;
const enMax=c=>20+tot(c,'RES')*2+tot(c,'INT')*2;
const calc=c=>({vida:hpMax(c),energia:enMax(c),ini:tot(c,'VEL')});
const pts=c=>ATT.reduce((a,[k])=>a+(+((c.att||{})[k])||0),0);
const blank=nome=>{const c={sys:'look',fv:2,player:(prof&&prof.name)||'',idade:'',peso:'',altura:'',att:{FOR:5,VEL:5,INT:5,RES:5},bon:{FOR:0,VEL:0,INT:0,RES:0},xp:0,cla:'',treinadores:[],desv:[],talentos:[],artes:[],notes:''};c.vidaAtual=hpMax(c);c.energiaAtual=enMax(c);return c};
const fix=c=>{c.att=c.att||{};c.bon=c.bon||{};['treinadores','desv','talentos','artes'].forEach(k=>c[k]=c[k]||[]);c.vidaAtual=clamp(+c.vidaAtual||0,0,hpMax(c));c.energiaAtual=clamp(+c.energiaAtual||0,0,enMax(c))};
const setPath=(o,p,v)=>{const a=p.split('.');let t=o;a.slice(0,-1).forEach(k=>t=t[k]=t[k]||{});t[a[a.length-1]]=v};

/* ---------------- lista de personagens ---------------- */
async function criar(nome){
 const {data,error}=await sb.from('characters').insert({campaign_id:camp.id,owner:user.id,name:nome,data:blank(nome)}).select().single();
 if(error)return alert(error.message);
 if(!chars.find(x=>x.id===data.id))chars.push(toChar(data));go('agentes',data.id)}
function cardList(app){
 const list=chars.filter(vis);
 app.innerHTML=`<div class="row"><h2 class="sp">Personagens: ${list.length}</h2></div>
 <div class="row" style="margin:8px 0"><input id="lknome" placeholder="Nome do novo personagem" style="flex:1"><button class="pr" id="lknovo">Criar personagem</button></div><br>
 <div class="grid">${list.map(c=>{fix(c);const hp=hpMax(c),en=enMax(c);return `<div class="card"><div class="row"><div class="av">${avIn(c)}</div><div class="sp"><h3 style="margin:0">${esc(c.name)}</h3><div class="mu">${esc(c.cla?'Clã '+c.cla:'Sem clã')} · Jogador: ${esc(c.player||'')}</div></div></div>
 <div class="bar"><i style="width:${clamp(100*c.vidaAtual/hp,0,100)}%"></i></div><div class="mu">HP ${c.vidaAtual} / ${hp}</div>
 <div class="bar"><i style="width:${clamp(100*c.energiaAtual/en,0,100)}%;background-color:#3b7dd8"></i></div><div class="mu">Energia ${c.energiaAtual} / ${en}</div>
 <div class="row" style="margin-top:8px"><button class="pr" data-o="${c.id}">Acessar ficha</button><span class="sp"></span>${canEdit(c)?`<button class="x" data-del="${c.id}" title="Excluir">✕</button>`:''}</div></div>`}).join('')||'<p class="mu">Nenhum personagem ainda. Crie o primeiro!</p>'}</div>`;
 const go1=()=>{const n=$('#lknome').value.trim();if(!n)return alert('Dê um nome ao personagem.');criar(n)};
 $('#lknome').onkeydown=e=>{if(e.key==='Enter')go1()};
 app.onclick=async e=>{const b=e.target.closest('[data-o],[data-del],#lknovo');if(!b)return;
  if(b.id==='lknovo')return go1();if(b.dataset.o)return go('agentes',b.dataset.o);
  if(b.dataset.del&&await ask('Excluir este personagem? Isso não pode ser desfeito.')){if(await delRow('characters',b.dataset.del)){chars=chars.filter(x=>x.id!==b.dataset.del);render()}}}}

/* ---------------- ficha ---------------- */
function listBox(c,key,titulo,secN,ed,nv){
 const cat=names(secN);
 return `<div class="card"><h3>${titulo}</h3>${c[key].map((x,i)=>{const g=find(secN,x.n);return `<div style="margin:8px 0;border-bottom:1px solid var(--ln);padding-bottom:6px"><div class="row"><b class="sp">${esc(x.n)}</b>${nv?`<select data-nv="${key}:${i}"${ed?'':' disabled'}>${[1,2,3,4].map(n=>`<option value="${n}"${(+x.nv||1)===n?' selected':''}>Nv ${n}${key==='artes'?' · '+NVN[n-1]:''}</option>`).join('')}</select>`:''}${ed?`<button class="x" data-rm="${key}:${i}">✕</button>`:''}</div>
 ${g?`<div class="mu" style="font-size:13px">${esc(String(g.txt||'').split(' ‖ ')[0]).slice(0,420)}</div>`:''}
 ${key==='artes'?`<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:4px">${COST.slice(0,+x.nv||1).map((p,j)=>`<button data-gp="${i}:${j}">Golpe ${j+1} · ${p} En.</button>`).join('')}</div>`:''}</div>`}).join('')||'<p class="mu">Nenhum.</p>'}
 ${ed?`<div class="row"><input list="dl-${key}" data-add="${key}" placeholder="Nome (escolha ou digite)" style="flex:1"><button data-addb="${key}">Adicionar</button></div><datalist id="dl-${key}">${cat.map(n=>`<option value="${esc(n)}">`).join('')}</datalist>`:''}</div>`}
function sheet(app){
 const c=chars.find(x=>x.id===open);if(!c||!vis(c)){open=null;return cardList(app)}
 if(!window.LOOK_DADOS){app.innerHTML='<p class="mu">Carregando…</p>';return dados().then(()=>{if(open===c.id&&view==='agentes')sheet(app)}).catch(e=>{app.innerHTML=`<p>${esc(e.message)}</p>`})}
 fix(c);const ed=canEdit(c),dis=ed?'':' disabled',hp=hpMax(c),en=enMax(c),p=pts(c);
 const num=(f,v,x)=>`<input type="number" data-f="${f}" value="${esc(v)}"${dis} ${x||''}>`,txt=(f,v,ph)=>`<input data-f="${f}" value="${esc(v||'')}" placeholder="${ph||''}"${dis}>`;
 app.innerHTML=`<div class="row"><button data-a="voltar">← Personagens</button><span class="sp"></span><button data-a="print">PDF da ficha</button></div><br>
 <div class="card"><div class="row"><div class="av">${avIn(c)}</div><div class="sp"><input data-f="name" value="${esc(c.name)}"${dis} style="font-size:20px;width:100%"><div class="row" style="margin-top:6px">${txt('player',c.player,'Jogador')}${txt('idade',c.idade,'Idade')}${txt('peso',c.peso,'Peso')}${txt('altura',c.altura,'Altura')}</div></div></div>${ed?'<div style="margin-top:6px"><input type="file" id="lkfoto" accept="image/*"></div>':''}</div>
 <div class="grid" style="margin-top:10px"><div class="card"><h3>HP</h3><div class="bar"><i style="width:${clamp(100*c.vidaAtual/hp,0,100)}%"></i></div><div class="row">${num('vidaAtual',c.vidaAtual,'min="0" max="'+hp+'"')}<span class="mu">/ ${hp} (50 + Resistência × 5)</span></div></div>
 <div class="card"><h3>Energia</h3><div class="bar"><i style="width:${clamp(100*c.energiaAtual/en,0,100)}%;background-color:#3b7dd8"></i></div><div class="row">${num('energiaAtual',c.energiaAtual,'min="0" max="'+en+'"')}<span class="mu">/ ${en} (20 + RES × 2 + INT × 2)</span></div></div>
 <div class="card"><h3>Experiência</h3>${num('xp',c.xp,'min="0"')}<div class="mu">Custos de XP: Guia, seção 23.</div></div></div>
 <div class="card" style="margin-top:10px"><h3>Atributos</h3><div class="mu">Distribua 20 pontos (mín. 2, máx. 8 cada). Distribuídos: <b${p!==20?' style="color:var(--rd)"':''}>${p}/20</b> · bônus de clã, treinador, habilidade e desvantagem entram na coluna Bônus.</div>
 <div class="grid" style="margin-top:8px">${ATT.map(([k,n])=>`<div class="card" style="text-align:center"><b>${n}</b><div class="row"><label class="mu">Base ${num('att.'+k,(c.att[k]||0),'min="2" max="8"')}</label><label class="mu">Bônus ${num('bon.'+k,(c.bon[k]||0))}</label></div><div style="font-size:28px">${tot(c,k)}</div><button data-rs="${k}">🎲 Teste de ${n}</button></div>`).join('')}</div>
 <div class="row" style="margin-top:8px;flex-wrap:wrap"><button class="pr" data-a="basico">Golpe básico (1d10 + Força)</button><button data-a="rodada">+5 Energia (rodada sem atacar)</button><button data-a="descanso">Descanso longo</button></div></div>
 <div class="card" style="margin-top:10px"><h3>Clã</h3><input list="dl-cla" data-f="cla" value="${esc(c.cla||'')}" placeholder="Sem clã"${dis}><datalist id="dl-cla">${names(6).map(n=>`<option value="${esc(n)}">`).join('')}</datalist>${(()=>{const g=find(6,c.cla);return g?`<div class="mu" style="margin-top:6px">${esc(String(g.txt).replace(' ‖ Nv 3: ',' · ')).slice(0,500)}</div>`:''})()}</div>
 <div class="grid" style="margin-top:10px">${listBox(c,'talentos','Talentos (habilidades)',2,ed,1)}${listBox(c,'artes','Artes marciais',8,ed,1)}${listBox(c,'treinadores','Treinadores',7,ed,0)}${listBox(c,'desv','Desvantagens',5,ed,0)}</div>
 <div class="card" style="margin-top:10px"><h3>Anotações</h3><textarea data-f="notes" rows="6" style="width:100%"${dis}>${esc(c.notes||'')}</textarea></div>`;
 const done=()=>{save(c);sheet(app)};
 app.onchange=async e=>{const t=e.target;
  if(t.id==='lkfoto'&&t.files[0]){try{c.foto=await fotoResize(t.files[0]);done()}catch(er){alert(er.message)}return}
  if(t.dataset.f){let v=t.type==='number'?(t.value===''?0:+t.value):t.value;setPath(c,t.dataset.f,v);if(t.dataset.f==='name')c.name=String(v);done();return}
  if(t.dataset.nv){const [k,i]=t.dataset.nv.split(':');c[k][+i].nv=+t.value;done()}};
 app.onclick=async e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.a==='voltar')return go('agentes');
  if(d.a==='print')return printFichas([c]);
  if(d.rs){const k=d.rs,r=d10(),t=tot(c,k);return post(c,'Teste de '+ATT.find(a=>a[0]===k)[1],{kind:'red',total:r+t,res:'',cls:'',expr:`1d10 [${r}] + ${k} ${t}`,note:''})}
  if(d.a==='basico'){const r=d10(),f=tot(c,'FOR');return post(c,'Golpe básico (dano)',{kind:'red',total:r+f,res:'',cls:'',expr:`1d10 [${r}] + FOR ${f}`,note:'Multiplicadores valem sobre o dano base do golpe.'})}
  if(d.a==='rodada'){c.energiaAtual=clamp(c.energiaAtual+5,0,en);return done()}
  if(d.a==='descanso'){c.energiaAtual=en;c.vidaAtual=clamp(c.vidaAtual+Math.floor(hp*.25),0,hp);return done()}
  if(d.rm){const [k,i]=d.rm.split(':');c[k].splice(+i,1);return done()}
  if(d.addb){const inp=app.querySelector(`[data-add="${d.addb}"]`),n=inp.value.trim();if(!n)return;const o={n};if(d.addb==='talentos'||d.addb==='artes')o.nv=1;c[d.addb].push(o);return done()}
  if(d.gp){const [i,j]=d.gp.split(':').map(Number),a=c.artes[i],custo=COST[j];if(c.energiaAtual<custo)return alert(`Energia insuficiente (${c.energiaAtual}/${custo}).`);c.energiaAtual-=custo;save(c);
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
return {is:()=>!!camp&&camp.system==='lookism',agentes,lib,calc,printHTML,
 nav:[['agentes','Personagens'],['biblioteca','Guia'],['mesa','Mesa'],['tabuleiro','Tabuleiro']]}
})();
