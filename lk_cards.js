/* cards.js — transforma as artes marciais do guia (dados extraídos do PDF) em cartas.
   Cada arte tem 4 golpes (Nv 1 a 4) com custo 3/6/10/18. Nada aqui é inventado: o texto do golpe fica na carta. */
const Cards=(()=>{
const G=typeof window!=='undefined'?window:globalThis;
const COST=[3,6,10,18],NVN=['Iniciante','Praticante','Avançado','Mestre'];
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const slug=s=>norm(s).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const sec=n=>((G.LOOK_DADOS||[]).find(s=>s.num===n)||{c:[],x:''});
const num=s=>+String(s).replace(',','.');
/* Os golpes vêm de lookism_dados.js já estruturados (campo g de cada arte): multiplicador, acerto, golpes em sequência,
   ignorar Resistência, estados, bônus por rodadas e restrições. Tudo foi lido da tabela do PDF; o que o motor não aplica
   fica em "manual" e aparece sempre na carta. */
const num2=x=>String(x).replace('.',',');
function autoLista(g){const L=[];if(g.mult&&g.mult!==1)L.push('×'+num2(g.mult)+' de dano');if(g.ac)L.push((g.ac>0?'+':'')+g.ac+' de acerto');if(g.hits>1)L.push(g.hits+' golpes seguidos');
 if(g.ign&&g.ign.flat)L.push('ignora '+g.ign.flat+' de Resistência');if(g.ign&&g.ign.pct)L.push('ignora '+g.ign.pct+'% da Resistência');
 (g.fx||[]).forEach(f=>{if(f.teste)return;const n={atordoado:'atordoa',derrubado:'derruba',preso:'prende',sangrando:'sangramento '+f.v+' por '+f.r+' rod.',perdeAcao:'alvo perde a próxima ação'}[f.k]||f.k;L.push(n+(f.chance?' ('+f.chance+'%)':'')+(f.k==='atordoado'&&f.r>1?' por '+f.r+' rod.':''))});
 (g.mods||[]).forEach(m=>L.push((m.alvo==='self'?'você ':'alvo ')+(m.v>0?'+':'')+m.v+' '+({ESQ:'Esquiva'}[m.stat]||m.stat)+' por '+m.r+' rod.'));
 (g.flags||[]).forEach(f=>{const n={semBloqueio:'não pode ser bloqueado',semEsquiva:'não pode ser esquivado'}[f];if(n)L.push(n)});return L}
const artes=()=>[...sec(8).c,...sec(9).c].filter(a=>!/^sem arte/i.test(a.n));
const arte=n=>artes().find(a=>norm(a.n)===norm(n));
const temDano=g=>/dano|×/i.test(g.e||'')||g.hits>1;
function golpes(a){
 return (a.g||[]).map((g,j)=>{const reacao=(g.flags||[]).some(f=>f.startsWith('reacao')),sd=!temDano(g)&&!reacao;
  const alvoFx=(g.fx||[]).length||(g.mods||[]).some(m=>m.alvo==='alvo');
  return {id:slug(a.n)+'-'+g.nv+'-'+j,t:reacao?'reacao':(sd&&!alvoFx?'acao':'atk'),semDano:sd,cat:'arte',arte:a.n,nv:g.nv,n:g.n,custo:g.c,tags:a.tags||[],src:a.src||'',
   mult:g.mult,ac:g.ac,hits:g.hits,ign:g.ign||{},fx:g.fx||[],mods:g.mods||[],flags:g.flags||[],manual:g.manual||[],rev:g.rev,conf:g.conf||[],desc:g.e,auto:autoLista(g)}})}
/* cartas sempre disponíveis (Seção 17): ações, golpe básico em 3 tipos, movimento */
const BASICAS=[
 {id:'normal',t:'atk',cat:'basico',n:'Ataque Normal',arte:'Golpe básico',nv:0,custo:0,mult:1,ac:0,hits:1,fx:[],auto:[],desc:'1d10 + Força, sem modificadores.'},
 {id:'rapido',t:'atk',cat:'basico',n:'Ataque Rápido',arte:'Golpe básico',nv:0,custo:0,mult:1,ac:2,hits:1,fx:[],auto:['+2 de acerto'],desc:'+2 de acerto, dano normal.'},
 {id:'pesado',t:'atk',cat:'basico',n:'Ataque Pesado',arte:'Golpe básico',nv:0,custo:0,mult:1.5,ac:-2,hits:1,fx:[],auto:['−2 de acerto','×1,5 de dano'],desc:'−2 de acerto, +50% de dano.'},
 {id:'defender',t:'acao',cat:'acao',n:'Defender',arte:'Ação',nv:0,custo:0,desc:'+3 de Defesa e −25% de dano até o próximo turno. Soma com a Esquiva.'},
 {id:'agarrar',t:'acao',cat:'acao',n:'Agarrar',arte:'Ação',nv:0,custo:0,desc:'Força contra Força (1d10 + Força): quem tirar mais segura; empate fica com quem agarra. Alvo preso.'},
 {id:'sufocar',t:'acao',cat:'acao',n:'Sufocar',arte:'Ação',nv:0,custo:0,desc:'Precisa estar agarrando. Força contra Força: se vencer, o alvo fica Sufocado (contador de 3 rodadas, depois inconsciente).'},
 {id:'escapar',t:'acao',cat:'acao',n:'Escapar',arte:'Ação',nv:0,custo:0,desc:'Quando preso ou sufocado: Força contra Força contra quem prende.'},
 {id:'levantar',t:'mov',cat:'mov',n:'Levantar',arte:'Movimento',nv:0,custo:0,desc:'Tira o estado Derrubado. Gasta o Movimento.'}];
/* baralho automático: básicas + golpes dos níveis 1 até o nível da arte */
function baralho(c){const L=BASICAS.map(x=>({...x}));
 (c.artes||[]).forEach(x=>{const a=arte(x.n);if(!a)return;golpes(a).filter(g=>g.nv<=(+x.nv||1)).forEach(g=>L.push(g))});
 return L}
/* coleção: todos os golpes de todas as artes, com a marca de bloqueado para esta ficha */
function colecao(c){const tem={};(c.artes||[]).forEach(x=>tem[norm(x.n)]=+x.nv||1);
 return artes().flatMap(a=>golpes(a).map(g=>({...g,bloq:!((tem[norm(a.n)]||0)>=g.nv)})))}
const efeitosManuais=g=>g.manual||[];
return {COST,NVN,norm,slug,sec,artes,arte,golpes,BASICAS,baralho,colecao,efeitosManuais,autoLista}
})();
if(typeof module!=='undefined')module.exports=Cards;
