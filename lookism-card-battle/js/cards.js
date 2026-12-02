/* cards.js — transforma as artes marciais do guia (dados extraídos do PDF) em cartas.
   Cada arte tem 4 golpes (Nv 1 a 4) com custo 3/6/10/18. Nada aqui é inventado: o que o texto do golpe diz fica na carta;
   só vira regra automática o que o motor entende (multiplicador, acerto, golpes em sequência, derrubar, atordoar, sangrar, prender). */
const Cards=(()=>{
const G=typeof window!=='undefined'?window:globalThis;
const COST=[3,6,10,18],NVN=['Iniciante','Praticante','Avançado','Mestre'];
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const slug=s=>norm(s).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const sec=n=>((G.LOOK_DADOS||[]).find(s=>s.num===n)||{c:[],x:''});
const num=s=>+String(s).replace(',','.');
/* lê o texto de um golpe e separa o que o motor automatiza do que fica como texto da carta */
function efeito(txt){
 const e=String(txt||'').split(' SEÇÃO')[0].trim(),auto=[],o={mult:1,ac:0,hits:1,fx:[]};
 let m=e.match(/×\s?(\d+(?:,\d+)?)/);if(m){o.mult=num(m[1]);auto.push('×'+m[1]+' de dano')}
 m=e.match(/([+-]\d+) de acerto/);if(m){o.ac=+m[1];auto.push(m[1]+' de acerto')}
 m=e.match(/(\d+)\s+\p{L}+\s+seguidos/u);if(m){o.hits=Math.min(8,+m[1]);auto.push(o.hits+' golpes seguidos')}
 if(/atordo/i.test(e)){o.fx.push({k:'atordoado'});auto.push('atordoa')}
 if(/derrub/i.test(e)){o.fx.push({k:'derrubado'});auto.push('derruba')}
 if(/(prende|imobiliza)/i.test(e)){o.fx.push({k:'preso'});auto.push('prende')}
 m=e.match(/sangr\w*[^.\d]*(\d+)/i)||e.match(/(\d+)[^.\d]*de sangr/i);if(m){o.fx.push({k:'sangrando',v:+m[1],r:2});auto.push('sangramento '+m[1])}
 o.desc=e;o.auto=auto;return o}
const artes=()=>[...sec(8).c,...sec(9).c].filter(a=>!/^sem arte/i.test(a.n));
const arte=n=>artes().find(a=>norm(a.n)===norm(n));
function golpes(a){
 return [0,1,2,3].map(j=>{const g=(a.g||[])[j];const base={id:slug(a.n)+'-'+(j+1),t:'atk',cat:'arte',arte:a.n,nv:j+1,custo:COST[j],tags:a.tags||[],src:a.src||''};
  if(!g)return {...base,n:`Golpe ${j+1} de ${a.n}`,mult:1,ac:0,hits:1,fx:[],auto:[],desc:'Golpe sem dados no guia (PENDENTE): configure em js/cards.js.',pendente:true};
  return {...base,n:g.n,...efeito(g.e)}})}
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
const efeitosManuais=g=>g.pendente?['golpe sem dados no guia']:(g.desc&&!g.auto.length?[g.desc]:[]);
return {COST,NVN,norm,slug,sec,artes,arte,golpes,BASICAS,baralho,colecao,efeito,efeitosManuais}
})();
if(typeof module!=='undefined')module.exports=Cards;
