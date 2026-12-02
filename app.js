/* app.js — telas do Lookism Card Battle. Dados em Store, regras em Rules, cartas em Cards. */
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const app=()=>$('#app');
const ATTN=[['FOR','Força'],['VEL','Velocidade'],['INT','Inteligência'],['RES','Resistência']];
const MAE=[['FOR','Força'],['VEL','Velocidade'],['RES','Resistência'],['TEC','Técnica'],['OVC','Overcome']];
const setP=(o,p,v)=>{const a=p.split('.');let t=o;a.slice(0,-1).forEach(k=>t=t[k]=t[k]||{});t[a[a.length-1]]=v};
const getP=(o,p)=>p.split('.').reduce((t,k)=>t&&t[k],o);
const fichaFix=c=>{const b=Store.blank();for(const k in b)if(c[k]==null)c[k]=b[k];['att','bon','maestrias','conviccao','overcome','caminho'].forEach(k=>c[k]={...b[k],...c[k]});return c};
const hpDe=c=>Rules.hpMax(Store.tot(c,'RES'))+(+c.hpExtra||0),enDe=c=>Rules.enMax(Store.tot(c,'RES'),Store.tot(c,'INT'))+(+c.enExtra||0);

/* ---------- janelas próprias ---------- */
function modal(html,cls){const o=document.createElement('div');o.className='mdl';o.innerHTML=`<div class="mbox ${cls||''}">${html}</div>`;o.addEventListener('click',e=>{if(e.target===o||e.target.closest('[data-x]'))o.remove()});document.body.append(o);return o}
const aviso=t=>modal(`<p>${esc(t)}</p><div class="row end"><button class="btn pr" data-x>OK</button></div>`);
const confirma=t=>new Promise(ok=>{const m=modal(`<p>${esc(t)}</p><div class="row end"><button class="btn" data-n>Cancelar</button><button class="btn pr" data-s>Confirmar</button></div>`);
 m.addEventListener('click',e=>{if(e.target.closest('[data-s]')){m.remove();ok(true)}else if(e.target===m||e.target.closest('[data-n]')){m.remove();ok(false)}})});
function escolher(titulo,pool,onPick){
 let q='';const m=modal('',"wide");const draw=()=>{const k=Cards.norm(q);const L=pool.filter(x=>!k||Cards.norm(x.n+' '+x.txt).includes(k));
  m.firstChild.innerHTML=`<div class="row"><h2 class="sp">${esc(titulo)}</h2><button class="btn x" data-x>✕</button></div><input id="bq" placeholder="Buscar…" value="${esc(q)}">
  <div class="lista">${L.map(x=>`<details><summary><span class="sp"><b>${esc(x.n)}</b><br><span class="mu">${esc([x.src,...(x.tags||[]),x.pct?x.pct+'%':''].filter(Boolean).join(' · '))}</span></span><button class="btn pr" data-i="${pool.indexOf(x)}">+</button></summary><p>${esc(x.txt).replace(' ‖ Nv 3: ','<br><b>Nv 3:</b> ')}</p></details>`).join('')||'<p class="mu">Nada encontrado.</p>'}</div>`;
  const i=$('#bq',m);i.oninput=e=>{q=e.target.value;const p=e.target.selectionStart;draw();const n=$('#bq',m);n.focus();n.setSelectionRange(p,p)}};
 m.addEventListener('click',e=>{const b=e.target.closest('[data-i]');if(b){e.preventDefault();onPick(pool[+b.dataset.i]);m.remove()}});draw()}

/* ---------- carta ---------- */
const imgDe=(c,g)=>c&&c.cartaImg&&(c.cartaImg[g.id]||c.cartaImg['arte:'+Cards.slug(g.arte)])||'';
function cartaHTML(g,c,o={}){const img=imgDe(c,g),st=[g.mult&&g.mult!==1?'×'+String(g.mult).replace('.',','):'',g.ac?(g.ac>0?'+':'')+g.ac+' acerto':'',g.hits>1?g.hits+' golpes':'',...(g.fx||[]).map(f=>f.k)].filter(Boolean).join(' · ');
 return `<div class="cd nv${g.nv} ${g.cat}${o.bloq?' bloq':''}${o.off?' off':''}" data-c="${esc(g.id)}" title="${esc(o.off||'')}"><div class="cd-top"><span class="cd-nm">${esc(g.n)}</span><span class="cd-cost">${g.custo||0}</span></div>
 <div class="cd-art" style="${img?`background-image:url(${img})`:''}">${img?'':`<i>${esc((g.arte||'?')[0])}</i>`}</div><div class="cd-meta">${esc(g.arte)}${g.nv?' · Nv '+g.nv+' '+Cards.NVN[g.nv-1]:''}</div>
 <div class="cd-st">${esc(st)||'&nbsp;'}</div><div class="cd-tx">${esc(String(g.desc||'').slice(0,150))}</div>${g.pendente?'<div class="cd-tag">PENDENTE</div>':''}${o.bloq?'<div class="cd-lock">BLOQUEADA</div>':''}</div>`}
function detalheCarta(g,c,onImg){const m=modal(`<div class="row"><h2 class="sp">${esc(g.n)}</h2><button class="btn x" data-x>✕</button></div><div class="detc">${cartaHTML(g,c)}<div><p class="mu">${esc(g.arte)}${g.nv?' · Nv '+g.nv:''} · custo ${g.custo||0} de Energia</p><p>${esc(g.desc)}</p>
 ${(g.auto||[]).length?`<p class="mu">Automático no combate: ${esc(g.auto.join(', '))}.</p>`:''}${Cards.efeitosManuais(g).length?`<p class="aviso">Efeito aplicado à mão (o motor ainda não automatiza): ${esc(Cards.efeitosManuais(g).join(' '))}</p>`:''}
 ${onImg?`<label class="btn pr">Imagem desta carta<input type="file" id="ci" accept="image/*" hidden></label> <button class="btn" id="cia">Usar na arte toda</button>`:''}</div></div>`,'wide');
 if(onImg){let last='';$('#ci',m).onchange=async e=>{try{last=await Store.imagem(e.target.files[0]);onImg(g.id,last);m.remove()}catch(er){aviso(er.message)}};$('#cia',m).onclick=()=>{if(!last)return aviso('Escolha primeiro uma imagem.');onImg('arte:'+Cards.slug(g.arte),last);m.remove()}}}

/* ---------- navegação ---------- */
const NAV=[['#/','Início'],['#/chars','Personagens'],['#/arena','Arena'],['#/historico','Histórico'],['#/biblioteca','Biblioteca']];
function rota(){const h=location.hash||'#/',p=h.slice(2).split('/'),v=p[0]||'inicio';
 $('#nav').innerHTML=NAV.map(([a,n])=>`<a href="${a}" class="${(h===a||(a!=='#/'&&h.startsWith(a)))?'on':''}">${n}</a>`).join('');
 const T={inicio:telaInicio,chars:telaChars,ficha:()=>telaFicha(p[1]),colecao:()=>telaColecao(p[1]),baralho:()=>telaBaralho(p[1]),arena:()=>telaArena(p[1]),historico:telaHist,biblioteca:telaBib}[v]||telaInicio;
 window.scrollTo(0,0);app().onclick=null;app().onchange=null;T()}
window.addEventListener('hashchange',rota);

function telaInicio(){const n=Store.chars.all().length,h=Store.hist.all().length;
 app().innerHTML=`<section class="hero"><div class="logo">LOOKISM RPG</div><h1>CARD BATTLE</h1><p>Cada golpe que o seu lutador aprendeu é uma carta. Gaste Energia, leia o adversário e vença.</p><div class="row c"><a class="btn pr" href="#/arena">Entrar na arena</a><a class="btn" href="#/chars">Meus personagens</a></div></section>
 <div class="grid3"><a class="painel" href="#/chars"><b>${n}</b><span>Personagens</span></a><a class="painel" href="#/biblioteca"><b>${Cards.artes().length}</b><span>Artes marciais</span></a><a class="painel" href="#/historico"><b>${h}</b><span>Partidas</span></a></div>
 <div class="painel row"><span class="sp mu">Backup dos personagens, baralhos e histórico (arquivo .json)</span><button class="btn" id="exp">Exportar</button><label class="btn">Importar<input type="file" id="imp" accept=".json" hidden></label></div>`;
 $('#exp').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([Store.exportar()],{type:'application/json'}));a.download='lookism-card-battle.json';a.click()};
 $('#imp').onchange=async e=>{try{Store.importar(await e.target.files[0].text());rota()}catch(er){aviso('Arquivo inválido.')}}}

function telaChars(){const L=Store.chars.all();
 app().innerHTML=`<div class="row"><h2 class="sp">Personagens</h2><button class="btn pr" id="novo">+ Novo personagem</button></div><div class="grid">${L.map(c=>{fichaFix(c);return `<div class="painel pj"><div class="pj-img" style="${c.img?`background-image:url(${c.img})`:''}">${c.img?'':esc(c.name[0]||'?')}</div><div class="sp"><h3>${esc(c.name)}</h3><div class="mu">${esc(c.cla?'Clã '+c.cla:'Sem clã')} · HP ${hpDe(c)} · Energia ${enDe(c)}</div><div class="mu">${c.artes.map(a=>esc(a.n)+' Nv '+a.nv).join(', ')||'Sem artes marciais'}</div>
 <div class="row wrap"><a class="btn" href="#/ficha/${c.id}">Ficha</a><a class="btn" href="#/colecao/${c.id}">Coleção</a><a class="btn" href="#/baralho/${c.id}">Baralho</a><a class="btn pr" href="#/arena/${c.id}">Lutar</a><button class="btn x" data-del="${c.id}">✕</button></div></div></div>`}).join('')||'<p class="mu">Nenhum personagem. Crie o primeiro.</p>'}</div>`;
 $('#novo').onclick=()=>{const c=Store.blank();Store.chars.save(c);location.hash='#/ficha/'+c.id};
 app().onclick=async e=>{const b=e.target.closest('[data-del]');if(b&&await confirma('Excluir este personagem?')){Store.chars.del(b.dataset.del);rota()}}}

function telaFicha(id){const c=Store.chars.get(id);if(!c){location.hash='#/chars';return}fichaFix(c);const save=()=>Store.chars.save(c);
 const inp=(f,ph,t)=>`<input data-f="${f}" ${t==='n'?'type="number"':''} value="${esc(getP(c,f)??'')}" placeholder="${ph||''}">`;
 const lista=(k,tit,fn)=>`<div class="painel"><div class="row"><h3 class="sp">${tit}</h3><button class="btn pr" data-add="${k}">+ Adicionar</button></div>${c[k].map((x,i)=>`<div class="item"><b class="sp">${esc(x.n)}</b>${x.nv!=null?`<button class="btn" data-nv="${k}:${i}:-1">−</button><b>Nv ${x.nv}</b><button class="btn" data-nv="${k}:${i}:1">+</button>`:''}<button class="btn x" data-rm="${k}:${i}">✕</button></div>`).join('')||'<p class="mu">Nenhum.</p>'}</div>`;
 const hp=hpDe(c),en=enDe(c),pts=Object.values(c.att).reduce((a,b)=>a+(+b||0),0);
 app().innerHTML=`<div class="row"><a class="btn" href="#/chars">← Personagens</a><span class="sp"></span><a class="btn" href="#/colecao/${c.id}">Coleção</a><a class="btn" href="#/baralho/${c.id}">Baralho</a><a class="btn pr" href="#/arena/${c.id}">Lutar</a></div>
 <div class="painel pj"><label class="pj-img" style="${c.img?`background-image:url(${c.img})`:''}">${c.img?'':'Foto'}<input type="file" id="foto" accept="image/*" hidden></label><div class="sp"><input class="big" data-f="name" value="${esc(c.name)}"><div class="row wrap">${inp('idade','Idade')}${inp('altura','Altura')}${inp('peso','Peso')}${inp('cla','Clã')}<button class="btn" data-add="cla">Escolher clã</button></div></div></div>
 <div class="grid3"><div class="painel"><b class="big">${hp}</b><span class="mu">HP = 50 + Resistência × 5${c.hpExtra?' + '+c.hpExtra:''}</span><label class="mu">Bônus de HP ${inp('hpExtra','0','n')}</label></div><div class="painel"><b class="big">${en}</b><span class="mu">Energia = 20 + RES × 2 + INT × 2${c.enExtra?' + '+c.enExtra:''}</span><label class="mu">Bônus de Energia ${inp('enExtra','0','n')}</label></div><div class="painel"><b class="big">${c.xp||0}</b><span class="mu">Experiência</span>${inp('xp','0','n')}</div></div>
 <div class="painel"><h3>Atributos</h3><p class="mu">Distribua 20 pontos (mín. 2, máx. 8). Distribuídos: <b${pts!==20?' class="al"':''}>${pts}/20</b>. Bônus de clã, treinador, habilidade e desvantagem entram em Bônus.</p><div class="grid4">${ATTN.map(([k,n])=>`<div class="at"><b>${n}</b><div class="row c"><label class="mu">Base${inp('att.'+k,'','n')}</label><label class="mu">Bônus${inp('bon.'+k,'','n')}</label></div><span class="big">${Store.tot(c,k)}</span></div>`).join('')}</div></div>
 <div class="grid">${lista('artes','Artes marciais')}${lista('habilidades','Habilidades')}${lista('treinadores','Treinadores')}${lista('desvantagens','Desvantagens')}</div>
 <div class="painel"><h3>Maestrias</h3><div class="grid4">${MAE.map(([k,n])=>`<div class="at"><b>${n}</b><div class="row c"><button class="btn" data-m="${k}:-1">−</button><b>Nv ${c.maestrias[k]||0}</b><button class="btn" data-m="${k}:1">+</button></div></div>`).join('')}</div></div>
 <div class="grid"><div class="painel"><h3>Convicção</h3><label class="mu">Nível ${inp('conviccao.nv','','n')}</label>${inp('conviccao.frase','No que acredita')}${inp('conviccao.alvo','Alvo (quem ou o que protege)')}${inp('conviccao.foco','Foco')}</div>
 <div class="painel"><h3>Overcome</h3><label class="mu">Nível ${inp('overcome.nv','','n')}</label>${inp('overcome.obs','Observações')}</div>
 <div class="painel"><h3>Caminho</h3>${inp('caminho.nome','Nome')}<select data-f="caminho.rumo">${['','Proteger','Tomar','Provar'].map(r=>`<option${c.caminho.rumo===r?' selected':''}>${r}</option>`).join('')}</select>${inp('caminho.essencia','Essência')}</div></div>
 <div class="painel"><h3>Anotações</h3><textarea data-f="notas" rows="5">${esc(c.notas)}</textarea></div>
 <p class="mu">Maestrias, Convicção, Overcome e Caminho ficam registrados na ficha. O efeito automático deles no combate entra no módulo de habilidades (pendente).</p>`;
 const a=app();
 a.onchange=async e=>{const t=e.target;if(t.id==='foto'){try{c.img=await Store.imagem(t.files[0]);save();rota()}catch(er){aviso(er.message)}return}
  if(t.dataset.f){setP(c,t.dataset.f,t.type==='number'?(t.value===''?0:+t.value):t.value);save();if(/^(att|bon|hpExtra|enExtra|xp)/.test(t.dataset.f))rota()}};
 a.onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.rm){const [k,i]=d.rm.split(':');c[k].splice(+i,1);save();rota()}
  if(d.nv){const [k,i,s]=d.nv.split(':'),x=c[k][+i];x.nv=Math.max(1,Math.min(4,x.nv+(+s)));save();rota()}
  if(d.m){const [k,s]=d.m.split(':');c.maestrias[k]=Math.max(0,Math.min(4,(c.maestrias[k]||0)+(+s)));save();rota()}
  if(d.add){const k=d.add,P={artes:[8,9],habilidades:[2,3],treinadores:[7],desvantagens:[5],cla:[6]}[k],pool=P.flatMap(n=>Cards.sec(n).c).filter(x=>!/^sem arte/i.test(x.n));
   escolher({artes:'Adicionar arte marcial',habilidades:'Adicionar habilidade',treinadores:'Adicionar treinador',desvantagens:'Adicionar desvantagem',cla:'Escolher clã'}[k],pool,x=>{
    if(k==='cla')c.cla=x.n;else{const ja=c[k].find(y=>Cards.norm(y.n)===Cards.norm(x.n));
     if(ja){if(k==='artes'&&ja.nv<4){ja.nv++;aviso(`${x.n} já estava na ficha: sobe para o Nv ${ja.nv}.`)}else aviso('Esse item já está na ficha.')}
     else c[k].push(k==='artes'||k==='habilidades'?{n:x.n,nv:1}:{n:x.n})}save();rota()})}}}

function telaColecao(id){const c=Store.chars.get(id);if(!c){location.hash='#/chars';return}fichaFix(c);
 let fa='',fn='',q='';const todas=Cards.colecao(c),nomes=[...new Set(todas.map(g=>g.arte))];
 const draw=()=>{const L=todas.filter(g=>(!fa||g.arte===fa)&&(!fn||g.nv===+fn)&&(!q||Cards.norm(g.n+' '+g.arte+' '+g.desc).includes(Cards.norm(q))));const des=L.filter(g=>!g.bloq).length;
  $('#cl').innerHTML=`<p class="mu">${des} desbloqueadas de ${L.length} nesta lista. Se a arte subir de nível, as novas cartas liberam sozinhas.</p><div class="cartas">${L.map(g=>cartaHTML(g,c,{bloq:g.bloq})).join('')}</div>`};
 app().innerHTML=`<div class="row"><a class="btn" href="#/chars">← Personagens</a><h2 class="sp">Coleção de ${esc(c.name)}</h2><a class="btn" href="#/baralho/${c.id}">Baralho</a></div><div class="row wrap"><input id="q" placeholder="Buscar carta…"><select id="fa"><option value="">Todas as artes</option>${nomes.map(n=>`<option>${esc(n)}</option>`).join('')}</select><select id="fn"><option value="">Todos os níveis</option>${[1,2,3,4].map(n=>`<option value="${n}">Nv ${n}</option>`).join('')}</select></div><div id="cl"></div>`;
 $('#q').oninput=e=>{q=e.target.value;draw()};$('#fa').onchange=e=>{fa=e.target.value;draw()};$('#fn').onchange=e=>{fn=e.target.value;draw()};draw();
 $('#cl').onclick=e=>{const k=e.target.closest('[data-c]');if(!k)return;const g=todas.find(x=>x.id===k.dataset.c);detalheCarta(g,c,(key,img)=>{c.cartaImg[key]=img;Store.chars.save(c);draw()})}}

function telaBaralho(id){const c=Store.chars.get(id);if(!c){location.hash='#/chars';return}fichaFix(c);
 const dk=Store.decks.get(id)||{id,charId:id,excl:[]},auto=Cards.baralho(c);
 const draw=()=>{$('#dk').innerHTML=`<div class="cartas">${auto.map(g=>{const off=dk.excl.includes(g.id);return `<div class="slot${off?' off':''}" data-c="${esc(g.id)}">${cartaHTML(g,c,{off:off?'Fora do baralho':''})}<label class="mu"><input type="checkbox" data-t="${esc(g.id)}"${off?'':' checked'}> no baralho</label></div>`}).join('')}</div>`};
 app().innerHTML=`<div class="row"><a class="btn" href="#/chars">← Personagens</a><h2 class="sp">Baralho de ${esc(c.name)}</h2><a class="btn pr" href="#/arena/${c.id}">Lutar</a></div>
 <p class="mu">O baralho é montado pela ficha: cartas básicas e os golpes dos níveis 1 até o nível de cada arte. Desmarque uma carta para deixá-la fora do combate. PENDENTE: o guia não define tamanho de baralho nem de mão; por enquanto todas as cartas marcadas ficam disponíveis a cada turno.</p><div id="dk"></div>`;draw();
 $('#dk').onchange=e=>{const t=e.target.dataset.t;if(!t)return;dk.excl=e.target.checked?dk.excl.filter(x=>x!==t):[...dk.excl,t];Store.decks.save(dk);draw()}}

/* ---------- arena ---------- */
let S=null;
const lutador=(c,lado,ia)=>{fichaFix(c);const dk=Store.decks.get(c.id)||{excl:[]};const T=k=>Store.tot(c,k);
 return Rules.nova({n:c.name,lado,ia,ref:c.id,img:c.img,att:{FOR:T('FOR'),VEL:T('VEL'),INT:T('INT'),RES:T('RES')},hpMax:hpDe(c),enMax:enDe(c),cartas:Cards.baralho(c).filter(g=>!dk.excl.includes(g.id)),hab:c.habilidades.map(h=>({...h}))})};
function telaArena(pre){const L=Store.chars.all();
 if(!L.length){app().innerHTML=`<div class="painel"><h2>Arena</h2><p>Crie um personagem antes de lutar.</p><a class="btn pr" href="#/chars">Personagens</a></div>`;return}
 app().innerHTML=`<h2>Arena</h2><div class="painel"><div class="grid"><label>Seu lutador<select id="p1">${L.map(c=>`<option value="${c.id}"${c.id===pre?' selected':''}>${esc(c.name)}</option>`).join('')}</select></label>
 <label>Adversário<select id="p2"><option value="capanga">Capanga (IA)</option>${L.map(c=>`<option value="ia:${c.id}">${esc(c.name)} (IA)</option><option value="hs:${c.id}">${esc(c.name)} (segundo jogador)</option>`).join('')}</select></label></div>
 <p class="mu">Combate não letal: 0 HP é inconsciente. Regras da Seção 17. Capanga: HP 20, Defesa 8, acerto +3, dano 1d6+2.</p><button class="btn pr" id="go">Começar luta</button></div>`;
 $('#go').onclick=()=>{const a=lutador(Store.chars.get($('#p1').value),'A',false),v=$('#p2').value;
  const b=v==='capanga'?Rules.capanga('B'):v.startsWith('ia:')?lutador(Store.chars.get(v.slice(3)),'B',true):lutador(Store.chars.get(v.slice(3)),'B',false);
  if(b.ref&&b.ref===a.ref)b.n+=' (2)';S={B:new Rules.Battle([a,b]),a,b,fase:'todas',busy:false,salvo:false};luta()}}
const pj=f=>{const pct=(v,m)=>Math.max(0,Math.min(100,100*v/Math.max(1,m)));
 return `<div class="lt${Rules.fora(f)?' ko':''}" data-f="${f.id}"><div class="lt-img" style="${f.img?`background-image:url(${f.img})`:''}">${f.img?'':esc(f.n[0])}</div><div class="sp"><b>${esc(f.n)}</b><div class="bar hp"><i style="width:${pct(f.hp,f.hpMax)}%"></i></div><small>HP ${f.hp}/${f.hpMax}${f.defendendo?' · Defendendo':''}</small>
 ${f.fixo?'':`<div class="bar en"><i style="width:${pct(f.en,f.enMax)}%"></i></div><small>Energia ${f.en}/${f.enMax} · Reação ${f.reacao?'pronta':'usada'}</small>`}<div class="chips">${f.estados.map(e=>`<span class="chip">${Rules.NOME[e.k]||e.k}${e.k==='sufocando'?' '+e.c+'/3':''}${e.k==='sangrando'?' −'+e.v:''}</span>`).join('')}</div></div></div>`};
function luta(){const B=S.B,a=B.atual,human=!a.ia&&!B.fim;
 const mao=S.a&&B.f.find(f=>f===a&&!f.ia)?a.cartas.filter(c=>S.fase==='todas'||(S.fase==='arte'?c.cat==='arte':S.fase==='basico'?c.cat==='basico':c.cat==='acao'||c.cat==='mov')):[];
 app().innerHTML=`<div class="arena"><div class="row"><b class="sp">Rodada ${B.round} · Vez de ${esc(a.n)}</b><span class="mu">Iniciativa: ${B.ordem.map(f=>esc(f.n)).join(' › ')}</span></div>
 <div class="campo">${pj(B.f[0])}<div class="vs">VS</div>${pj(B.f[1])}</div><div id="fx"></div>
 ${human?`<div class="row wrap tabs">${[['todas','Todas'],['arte','Golpes de arte'],['basico','Básicas'],['acao','Ações']].map(([k,n])=>`<button class="btn${S.fase===k?' pr':''}" data-fase="${k}">${n}</button>`).join('')}<span class="sp"></span><span class="mu">Ação ${a.acao}/1 · Movimento ${a.mov}/1</span><button class="btn" data-pass>Passar turno</button></div>
 <div class="mao">${mao.map(g=>{const er=B.usavel(a,g);return cartaHTML(g,Store.chars.get(a.ref),{off:er})}).join('')}</div>`:`<p class="mu c">${B.fim?'':'Turno de '+esc(a.n)+'…'}</p>`}
 <div class="log">${B.log.slice(-40).reverse().map(e=>`<div class="l-${e.k}">${esc(e.tx)}</div>`).join('')}</div></div>`;
 anima();
 if(B.fim)return fimLuta();
 if(a.ia&&!S.busy){S.busy=true;setTimeout(()=>turnoIA(),950)}
 app().onclick=async e=>{if(S.busy)return;const B=S.B,a=B.atual;if(a.ia||B.fim)return;
  if(e.target.closest('[data-fase]')){S.fase=e.target.closest('[data-fase]').dataset.fase;return luta()}
  if(e.target.closest('[data-pass]')){B.passar();return luta()}
  const k=e.target.closest('.cd');if(!k)return;const g=a.cartas.find(x=>x.id===k.dataset.c);if(!g)return;const er=B.usavel(a,g);if(er)return aviso(er);
  S.busy=true;await jogaCarta(a,g);S.busy=false;luta()}}
async function jogaCarta(a,g){const B=S.B,d=B.oponente(a);let rx=null;
 if(B.precisaReacao(d,g)){rx=d.ia?Rules.IA.reagir(B,d,a,g):await pedirReacao(d,a,g)}
 const r=B.jogar(g,d,rx);if(r.erro)aviso(r.erro);
 const f=$('#fx');if(f&&!r.erro&&g.t==='atk')f.innerHTML=`<div class="voo">${cartaHTML(g,Store.chars.get(a.ref))}</div>`}
function pedirReacao(d,a,g){return new Promise(ok=>{const c=Rules.CONFIG.reacaoCusto,k=Rules.CONFIG.contraCusto;
 const m=modal(`<h2>${esc(d.n)}: reação</h2><p>${esc(a.n)} usa <b>${esc(g.n)}</b>. Você tem uma Reação por rodada.</p><div class="col"><button class="btn pr" data-r="esq" ${d.en<c?'disabled':''}>Esquiva (${c} Energia): +3 de Defesa</button><button class="btn pr" data-r="blq" ${d.en<c?'disabled':''}>Bloqueio (${c} Energia): Redução com a Resistência inteira</button><button class="btn pr" data-r="ctr" ${d.en<k?'disabled':''}>Contra-ataque (${k} Energia): Velocidade contra Velocidade</button><button class="btn" data-r="">Sem reação</button></div>`);
 m.addEventListener('click',e=>{const b=e.target.closest('[data-r]');if(b){m.remove();ok(b.dataset.r||null)}})})}
async function turnoIA(){const B=S.B,a=B.atual;if(B.fim||!a.ia){S.busy=false;return luta()}
 if(Rules.tem(a,'derrubado')&&a.mov>0)B.jogar(a.cartas.length?{id:'levantar',t:'mov',custo:0}:null,null);
 if(a.acao>0){const p=Rules.IA.escolher(B,a);if(p){const d=B.oponente(a);let rx=null;if(B.precisaReacao(d,p.c))rx=d.ia?Rules.IA.reagir(B,d,a,p.c):await pedirReacao(d,a,p.c);B.jogar(p.c,d,rx)}}
 if(!B.fim)B.passar();S.busy=false;luta()}
function anima(){const B=S.B;B.ev.splice(0).forEach(e=>{if(!e.alvo)return;const el=$(`[data-f="${e.alvo}"]`);if(!el)return;
 if(e.v){const n=document.createElement('span');n.className='num '+e.k;n.textContent='−'+e.v;el.append(n);setTimeout(()=>n.remove(),1100)}
 el.classList.add('f-'+e.k);setTimeout(()=>el.classList.remove('f-'+e.k),600)})}
function fimLuta(){if(S.salvo)return;S.salvo=true;const B=S.B,w=B.f.find(f=>f.lado===B.fim.vencedor);
 Store.hist.save({id:Store.uid(),quando:Date.now(),a:S.a.n,b:S.b.n,vencedor:w.n,rodadas:B.fim.rodadas,log:B.log.map(e=>e.tx)});
 const m=modal(`<h2>${esc(w.n)} venceu</h2><p>Em ${B.fim.rodadas} rodada(s). A luta foi salva no histórico.</p><div class="row end"><a class="btn" href="#/historico" data-x>Histórico</a><button class="btn pr" id="rv">Revanche</button></div>`);
 $('#rv',m).onclick=()=>{m.remove();const c1=Store.chars.get(S.a.ref),a=lutador(c1,'A',false),b=S.b.ref?lutador(Store.chars.get(S.b.ref),'B',S.b.ia):Rules.capanga('B');S={B:new Rules.Battle([a,b]),a,b,fase:'todas',busy:false,salvo:false};luta()}}

function telaHist(){const L=Store.hist.all().sort((x,y)=>y.quando-x.quando);
 app().innerHTML=`<h2>Histórico de partidas</h2>${L.map(h=>`<div class="painel row"><div class="sp"><b>${esc(h.a)} × ${esc(h.b)}</b><div class="mu">${new Date(h.quando).toLocaleString('pt-BR')} · vencedor: ${esc(h.vencedor)} · ${h.rodadas} rodada(s)</div></div><button class="btn" data-h="${h.id}">Registro</button><button class="btn x" data-d="${h.id}">✕</button></div>`).join('')||'<p class="mu">Nenhuma luta ainda.</p>'}`;
 app().onclick=async e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.h){const h=Store.hist.get(b.dataset.h);modal(`<div class="row"><h2 class="sp">${esc(h.a)} × ${esc(h.b)}</h2><button class="btn x" data-x>✕</button></div><div class="log tall">${h.log.map(l=>`<div>${esc(l)}</div>`).join('')}</div>`,'wide')}
  if(b.dataset.d&&await confirma('Apagar esta partida do histórico?')){Store.hist.del(b.dataset.d);rota()}}}

function telaBib(){let q='';const todas=Cards.artes();
 const draw=()=>{const L=todas.filter(a=>!q||Cards.norm(a.n+' '+a.txt+' '+(a.g||[]).map(g=>g.n).join(' ')).includes(Cards.norm(q)));
  $('#bl').innerHTML=L.map(a=>`<div class="painel"><div class="row"><h3 class="sp">${esc(a.n)}</h3><span class="mu">${esc([a.src,...(a.tags||[])].filter(Boolean).join(' · '))}</span></div><p class="mu">${esc(a.txt.split(' NV ')[0].slice(0,260))}</p><div class="cartas peq">${Cards.golpes(a).map(g=>cartaHTML(g,null)).join('')}</div></div>`).join('')||'<p class="mu">Nada encontrado.</p>'};
 app().innerHTML=`<h2>Biblioteca de artes marciais e golpes</h2><input id="q" placeholder="Buscar arte ou golpe…"><div id="bl"></div>`;
 $('#q').oninput=e=>{q=e.target.value;draw()};draw();
 $('#bl').onclick=e=>{const k=e.target.closest('[data-c]');if(!k)return;for(const a of todas){const g=Cards.golpes(a).find(x=>x.id===k.dataset.c);if(g)return detalheCarta(g,null,null)}}}
document.addEventListener('DOMContentLoaded',rota);
