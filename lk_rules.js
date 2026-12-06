/* rules.js — motor de regras do Lookism Card Battle (sem DOM).
   Fonte: Guia das Roletas v7 (revisão de 02/12/2026), Seção 01 (atributos, HP, Energia), Seção 17 (combate) e Seção 15 (Pendências).
   Tudo que o PDF deixa em aberto fica em CONFIG, marcado como PENDENTE, para você trocar depois. */
const Rules=(()=>{
const CONFIG={
 reacaoCusto:2,            // Seção 17: Esquiva e Bloqueio custam 2 Energia
 contraCusto:2,            // Seção 15, D23 (decidido no guia): Contra-ataque custa 2 Energia
 contraEmpate:'defensor',  // Seção 15, D23: empate no Contra-ataque fica com o defensor
 contraSemTesteDeAcerto:true, // Seção 15, D23: dano do contra-ataque sem teste de acerto
 escaparSolta:false,       // Seção 17: escapar do sufocamento não solta o agarre
 agarreContaComoAtaque:true, // PENDENTE: o guia não diz se Agarrar/Sufocar impede a recuperação de Energia
 lutaLetal:false,          // Seção 17: luta não letal, 0 HP é inconsciente
 /* PENDENTE: interpretações que o guia não escreve (ajuste em Battle): golpe de reação (ex.: Esquiva e Contra) esquiva sozinho ou bloqueia e depois contra-ataca
    com o multiplicador do golpe, sem teste de acerto; bônus próprios "por N rodadas" valem desde o uso, mesmo se o golpe errar;
    golpe sem dano faz teste de acerto para aplicar efeitos no alvo; 'ignora guarda' e testes de Resistência do alvo ficam como efeito manual. */
 energiaRodada:5           // Seção 01/17: quem não atacou recupera 5 Energia no fim da rodada
};
const d10=()=>1+Math.floor(Math.random()*10);
const hpMax=RES=>50+RES*5, enMax=(RES,INT)=>20+RES*2+INT*2;
const NOME={perdeAcao:'Perde a Ação',mod:'Bônus',derrubado:'Derrubado',atordoado:'Atordoado',sangrando:'Sangrando',preso:'Preso',surpreso:'Surpreso',abalado:'Abalado',sufocando:'Sufocado',inconsciente:'Inconsciente'};
const tem=(f,k)=>f.estados.find(e=>e.k===k);
const tira=(f,k)=>{f.estados=f.estados.filter(e=>e.k!==k)};
const modSum=(f,k)=>f.estados.filter(e=>e.k==='mod'&&e.stat===k).reduce((s,e)=>s+e.v,0);
const A=(f,k)=>Math.max(0,f.att[k]+modSum(f,k));

function nova(o){
 const f={id:o.id||'f'+Math.random().toString(36).slice(2,8),n:o.n,lado:o.lado||'A',att:{FOR:0,VEL:0,INT:0,RES:0,...o.att},img:o.img||'',ia:!!o.ia,cartas:o.cartas||[],hab:o.hab||[],fixo:o.fixo||null,
  estados:[],reacao:true,acao:0,mov:0,atacou:false,usados:{},agarrando:null,defendendo:false,ini:0,ref:o.ref||null};
 f.hpMax=f.fixo?f.fixo.hp:(o.hpMax||hpMax(f.att.RES));f.hp=Math.min(o.hp==null?f.hpMax:o.hp,f.hpMax);
 f.enMax=f.fixo?0:(o.enMax||enMax(f.att.RES,f.att.INT));f.en=f.fixo?0:Math.min(o.en==null?f.enMax:o.en,f.enMax);
 return f}
/* Capanga sem gangue: HP 20, Defesa 8, acerto +3, dano 1d6+2, Disciplina 2 (Seção 17). */
const capanga=lado=>nova({n:'Capanga',lado,att:{VEL:3},ia:true,fixo:{hp:20,def:8,ac:3,dano:[1,6,2],red:1,disc:2},
 cartas:[{id:'capanga-soco',t:'atk',n:'Soco',arte:'Capanga',nv:0,custo:0,mult:1,ac:0,hits:1,fx:[],desc:'Dano 1d6+2.',cat:'basico'}]});

function mods(f){const m={ac:0,df:0,pct:0};const p=f.hp/f.hpMax;if(p<=.25)m.ac-=2;else if(p<=.5)m.ac-=1;
 f.estados.forEach(e=>{if(e.k==='derrubado')m.df-=2;if(e.k==='surpreso')m.df-=3;if(e.k==='abalado'){m.ac-=2;m.df-=2}});
 if(f.defendendo){m.df+=3;m.pct+=25}m.df+=modSum(f,'ESQ');return m}
const vel=f=>f.fixo?0:A(f,'VEL');
const defesa=f=>(f.fixo?f.fixo.def:5+A(f,'VEL'))+mods(f).df;
/* 'Ignora N de Resistência' subtrai N antes de dividir; 'ignora X%' reduz a Resistência nessa proporção (Seção 17, passo 4). */
const reducao=(f,inteira,ign)=>{if(f.fixo)return f.fixo.red;let r=A(f,'RES');if(ign){r=Math.max(0,r-(ign.flat||0));r=r*(1-(ign.pct||0)/100)}return Math.floor(r/(inteira?1:2))};
const fora=f=>f.hp<=0||!!tem(f,'inconsciente');

class Battle{
 constructor(fs,opt={}){this.f=fs;this.cfg={...CONFIG,...(opt.cfg||{})};this.round=1;this.log=[];this.ev=[];this.fim=null;
  fs.forEach(f=>{f.ini=d10()+(f.fixo?f.fixo.disc:f.att.VEL)});
  this.ordem=[...fs].sort((a,b)=>b.ini-a.ini||b.att.INT-a.att.INT||b.att.VEL-a.att.VEL||(Math.random()<.5?-1:1));this.i=0;
  this.say('Iniciativa: '+this.ordem.map(f=>`${f.n} ${f.ini}`).join(' · '),'sys');this.say('Rodada 1','sys');this.iniciarTurno()}
 get atual(){return this.ordem[this.i]}
 oponente(f){return this.f.find(x=>x.lado!==f.lado&&!fora(x))||this.f.find(x=>x.lado!==f.lado)}
 say(tx,k,x){const e={tx,k:k||'sys',n:(this.nlog=(this.nlog||0)+1),...(x||{})};this.log.push(e);this.ev.push(e)}
 iniciarTurno(){const a=this.atual;a.defendendo=false;a.acao=1;a.mov=1;
  if(fora(a))return this.passar();
  const s=tem(a,'atordoado');if(s){s.usado=true;s.n=(s.n||1)-1;a.acao=0;this.say(`${a.n} está atordoado e perde a Ação.`,'estado',{alvo:a.id})}
  const pa=tem(a,'perdeAcao');if(pa){pa.usado=true;a.acao=0;this.say(`${a.n} perde a Ação deste turno.`,'estado',{alvo:a.id})}}
 /* ---------- o que o combatente pode usar ---------- */
 usavel(f,c){
  if(this.fim||fora(f)||f!==this.atual)return 'Não é o seu turno.';
  if(c.t==='mov'){if(f.mov<1)return 'Sem Movimento.';if(c.id==='levantar'){const d=tem(f,'derrubado');if(!d)return 'Você não está derrubado.';if(d.trava>0)return `Mantido no chão por mais ${d.trava} rodada(s).`}return ''}
  if(c.t==='reacao')return 'Só pode ser usada como Reação a um ataque.';
  if(f.acao<1)return 'Sem Ação neste turno.';
  if(c.t==='atk'&&tem(f,'sufocando'))return 'Sufocado: sem ataque, técnica ou recuperação de Energia.';
  if(c.cat==='arte'){if(f.en<c.custo)return `Energia insuficiente (${f.en}/${c.custo}).`;if(c.nv===4&&f.usados[c.id])return 'Golpe de Nv 4: só uma vez por combate.'}
  if(c.id==='sufocar'&&!(f.agarrando&&tem(this.f.find(x=>x.id===f.agarrando)||{estados:[]},'preso')))return 'Precisa estar agarrando o alvo.';
  if(c.id==='escapar'&&!(tem(f,'preso')||tem(f,'sufocando')))return 'Você não está preso.';
  if(c.id==='agarrar'&&f.agarrando)return 'Você já está agarrando.';
  return ''}
 reacoes(d){return d.cartas.filter(c=>c.t==='reacao'&&d.en>=c.custo&&!(c.nv===4&&d.usados[c.id]))}
 precisaReacao(d,c){return c.t==='atk'&&d.reacao&&!d.fixo&&d.en>=this.cfg.reacaoCusto&&!fora(d)&&!tem(d,'atordoado')&&!tem(d,'surpreso')}
 /* ---------- jogar uma carta ---------- */
 jogar(c,alvo,rx){
  const a=this.atual,err=this.usavel(a,c);if(err)return {erro:err};
  const d=alvo||this.oponente(a);
  if(c.t==='mov'){a.mov--;tira(a,'derrubado');this.say(`${a.n} se levanta.`,'estado',{alvo:a.id});return {ok:1}}
  a.acao--;
  if(c.cat==='arte'&&c.custo>0){a.en-=c.custo;if(c.nv===4)a.usados[c.id]=1}
  if(c.t==='atk'){a.atacou=true;this.modsPropios(a,c);this.ataque(a,d,c,rx)}
  else if(c.cat==='arte'&&c.t==='acao'){a.atacou=true;this.say(`${a.n} usa ${c.n}.`,'estado',{alvo:a.id});this.modsPropios(a,c)}
  else if(c.id==='defender'){a.defendendo=true;this.say(`${a.n} se defende: +3 de Defesa e −25% de dano até o próximo turno.`,'estado',{alvo:a.id})}
  else if(c.id==='agarrar'||c.id==='sufocar'){if(this.cfg.agarreContaComoAtaque)a.atacou=true;this.luta(a,d,c)}
  else if(c.id==='escapar')this.escapar(a);
  if(c.manual&&c.manual.length)this.say(`Efeito para aplicar à mão (${c.n}): ${c.manual.join(' ')}`,'sys');
  this.checaFim();return {ok:1}}
 addMod(f,m){f.estados.push({k:'mod',stat:m.stat,v:m.v,r:m.r});this.say(`${f.n}: ${m.v>0?'+':''}${m.v} ${m.stat==='ESQ'?'de Esquiva':m.stat} por ${m.r} rodada(s).`,'estado',{alvo:f.id})}
 modsPropios(a,c){(c.mods||[]).filter(m=>m.alvo==='self').forEach(m=>this.addMod(a,m))}
 forca(a,d){const ra=d10()+A(a,'FOR'),rd=d10()+A(d,'FOR');return [ra,rd]}
 luta(a,d,c){const [ra,rd]=this.forca(a,d);
  if(c.id==='agarrar'){if(ra>=rd){d.estados.push({k:'preso',r:99,por:a.id});a.agarrando=d.id;this.say(`${a.n} agarra ${d.n} (${ra} × ${rd}). ${d.n} está preso.`,'estado',{alvo:d.id})}
   else this.say(`${a.n} tenta agarrar ${d.n} e falha (${ra} × ${rd}).`,'miss',{alvo:d.id})}
  else{if(ra>rd||false){tira(d,'sufocando');d.estados.push({k:'sufocando',r:99,c:0,por:a.id});this.say(`${a.n} começa a sufocar ${d.n} (${ra} × ${rd}). Contador de 3 rodadas.`,'estado',{alvo:d.id})}
   else this.say(`${a.n} falha ao sufocar ${d.n} (${ra} × ${rd}).`,'miss',{alvo:d.id})}}
 escapar(a){const s=tem(a,'sufocando'),p=tem(a,'preso'),h=this.f.find(x=>x.id===((s||p)||{}).por);if(!h)return;
  const [ra,rd]=this.forca(a,h);
  if(ra>rd){if(s){tira(a,'sufocando');this.say(`${a.n} escapa do sufocamento (${ra} × ${rd}). O contador zera.`,'estado',{alvo:a.id});
    if(this.cfg.escaparSolta){tira(a,'preso');h.agarrando=null}}
   else{tira(a,'preso');h.agarrando=null;this.say(`${a.n} se solta (${ra} × ${rd}).`,'estado',{alvo:a.id})}}
  else this.say(`${a.n} não consegue escapar (${ra} × ${rd}).`,'miss',{alvo:a.id})}
 /* ---------- ataque: acerto, reação, dano (ordem da Seção 17) ---------- */
 ataque(a,d,c,rx){
  const ma=mods(a),md=mods(d);let esq=0,blq=false,auto=false,cg=null;const P=`${a.n} usa ${c.n} em ${d.n}`;
  const semB=(c.flags||[]).includes('semBloqueio'),semE=(c.flags||[]).includes('semEsquiva');
  if(rx&&this.precisaReacao(d,c)){
   if(String(rx).startsWith('g:')){cg=this.reacoes(d).find(x=>x.id===rx.slice(2));if(!cg)rx=null}
   if(rx){d.reacao=false;d.en-=(cg?cg.custo:rx==='ctr'?this.cfg.contraCusto:this.cfg.reacaoCusto);if(cg&&cg.nv===4)d.usados[cg.id]=1}
   if(cg){const eq=cg.flags.includes('reacaoEsquivaContra');this.say(`${d.n} usa ${cg.n} (−${cg.custo} Energia).`,eq?'esq':'blq',{alvo:d.id});
    if(eq){if(semE)this.say('Não pode ser esquivado: a esquiva não vale.','sys');else auto=true}else{if(semB)this.say('Não pode ser bloqueado: o bloqueio não vale.','sys');else blq=true}}
   else if(rx==='esq'){if(semE)this.say(`${d.n} esquiva (−${this.cfg.reacaoCusto} Energia), mas o golpe não pode ser esquivado.`,'sys');else{esq=3;this.say(`${d.n} esquiva (−${this.cfg.reacaoCusto} Energia): +3 de Defesa.`,'esq',{alvo:d.id})}}
   else if(rx==='blq'){if(semB)this.say(`${d.n} bloqueia (−${this.cfg.reacaoCusto} Energia), mas o golpe não pode ser bloqueado.`,'sys');else{blq=true;this.say(`${d.n} bloqueia (−${this.cfg.reacaoCusto} Energia): Redução com a Resistência inteira.`,'blq',{alvo:d.id})}}
   else if(rx==='ctr'){const ra=d10()+vel(a)+ma.ac,rd=d10()+vel(d)+md.ac;
    if(rd>ra||(rd===ra&&this.cfg.contraEmpate==='defensor')){this.say(`${d.n} contra-ataca (${rd} × ${ra}) e evita o golpe!`,'ctr',{alvo:d.id});
     const b=this.rolaBase(d,{});const dn=this.dano(d,a,b,false,{mult:1},false,1);a.hp=Math.max(0,a.hp-dn);this.say(`Contra-ataque: ${dn} de dano em ${a.n}.`,'hit',{alvo:a.id,v:dn});this.verifica(a);return}
    this.say(`${d.n} tenta contra-atacar e perde (${rd} × ${ra}).`,'miss',{alvo:d.id})}}
  const contra=()=>{if(!cg||fora(d)||fora(a))return;const b=this.rolaBase(d,{});const dn=this.dano(d,a,b,false,{mult:cg.mult,ign:cg.ign},false,mods(a).pct);a.hp=Math.max(0,a.hp-dn);this.say(`${cg.n}: contra-ataque de ${dn} de dano em ${a.n}.`,'hit',{alvo:a.id,v:dn});this.verifica(a)};
  if(auto){this.say(`${P}: o golpe é esquivado.`,'miss',{alvo:d.id});contra();return}
  const r=d10(),ac=r+(a.fixo?a.fixo.ac:vel(a))+ma.ac+(c.ac||0),df=defesa(d)+esq,hit=r===10||(r!==1&&ac>=df),crit=r===10;
  if(!hit){this.say(`${P}: erra (${r===1?'1 natural':ac+' × Defesa '+df}).`,'miss',{alvo:d.id});contra();return}
  let tot=0;const partes=[];
  if(!c.semDano)for(let h=0;h<(c.hits||1);h++){const b=this.rolaBase(a,c);const dn=this.dano(a,d,b,crit,c,blq,md.pct);tot+=dn;partes.push(dn)}
  d.hp=Math.max(0,d.hp-tot);
  this.say(c.semDano?`${P}: acerta (${ac} × ${df}).`:`${P}: ${crit?'CRÍTICO! ':''}acerta (${ac} × ${df}) e causa ${tot} de dano${partes.length>1?' ('+partes.join(' + ')+')':''}.`,crit?'crit':'hit',{alvo:d.id,v:tot||undefined});
  (c.fx||[]).forEach(e=>this.aplica(d,a,e));(c.mods||[]).filter(m=>m.alvo==='alvo').forEach(m=>this.addMod(d,m));
  this.verifica(d);contra()}
 rolaBase(a,c){if(a.fixo){const [n,l,k]=a.fixo.dano;let s=k;for(let i=0;i<n;i++)s+=1+Math.floor(Math.random()*l);return s}return d10()+A(a,'FOR')+(c.fixo||0)}
 dano(a,d,base,crit,c,blq,pct){let b=base;if(crit)b=Math.floor(b*1.5);b=Math.floor(b*(c.mult||1));
  b-=reducao(d,blq,c.ign);return Math.max(1,Math.floor(b*(1-(pct||0)/100)))}
 aplica(d,a,e){
  if(e.teste){this.say(`${d.n} faz teste de Resistência contra ${NOME[e.k].toLowerCase()} (aplique à mão: o guia não fixa a dificuldade).`,'sys');return}
  if(e.chance&&Math.random()*100>=e.chance){this.say(`${d.n} escapa do efeito (${e.chance}% de chance).`,'miss',{alvo:d.id});return}
  if(e.k==='derrubado'&&!tem(d,'derrubado'))d.estados.push({k:'derrubado',r:99,trava:e.r||0});
  else if(e.k==='atordoado'&&!tem(d,'atordoado'))d.estados.push({k:'atordoado',r:1,n:e.r||1,usado:false});
  else if(e.k==='perdeAcao'&&!tem(d,'perdeAcao'))d.estados.push({k:'perdeAcao',usado:false});
  else if(e.k==='preso'&&!tem(d,'preso')){d.estados.push({k:'preso',r:99,por:a.id});a.agarrando=d.id}
  else if(e.k==='sangrando'){const o=tem(d,'sangrando');if(!o||e.v>o.v){tira(d,'sangrando');d.estados.push({k:'sangrando',v:e.v,r:e.r||2})}}
  else return;
  this.say(`${d.n} fica ${NOME[e.k].toLowerCase()}.`,'estado',{alvo:d.id})}
 verifica(f){if(f.hp<=0&&!tem(f,'inconsciente')){f.estados.push({k:'inconsciente',r:99});this.say(`${f.n} está inconsciente!`,'ko',{alvo:f.id})}}
 checaFim(){const vivos=['A','B'].map(l=>this.f.some(f=>f.lado===l&&!fora(f)));
  if(!vivos[0]||!vivos[1]){this.fim={vencedor:vivos[0]?'A':'B',rodadas:this.round};this.say(`Fim do combate em ${this.round} rodada(s).`,'sys')}}
 /* ---------- turnos e rodadas ---------- */
 passar(){if(this.fim)return;this.i++;if(this.i>=this.ordem.length){this.fimRodada();if(this.fim)return;this.i=0}this.iniciarTurno()}
 fimRodada(){
  this.f.forEach(f=>{if(fora(f))return;
   const s=tem(f,'sangrando');if(s){f.hp=Math.max(0,f.hp-s.v);this.say(`${f.n} sangra: −${s.v} HP.`,'hit',{alvo:f.id,v:s.v});this.verifica(f);s.r--;if(s.r<=0)tira(f,'sangrando')}
   const su=tem(f,'sufocando');if(su&&!fora(f)){su.c++;this.say(`${f.n} sufocado: contador ${su.c}/3.`,'estado',{alvo:f.id});
    if(su.c>=3){f.estados.push({k:'inconsciente',r:99});this.say(`${f.n} apaga sufocado.`+(this.cfg.lutaLetal?' (Se o sufocamento continuar por mais 2 rodadas, ele morre.)':''),'ko',{alvo:f.id})}}
   f.estados=f.estados.filter(e=>{if(e.k==='mod'){e.r--;return e.r>0}if(e.k==='perdeAcao')return !e.usado;if(e.k==='atordoado'){if(e.usado){e.usado=false;return e.n>0}return true}if(e.k==='derrubado'&&e.trava>0)e.trava--;return !((e.k==='surpreso'||e.k==='abalado')&&this.round>=1)});
   if(!f.atacou&&!tem(f,'sufocando')&&!f.fixo)f.en=Math.min(f.enMax,f.en+this.cfg.energiaRodada);
   f.atacou=false;f.reacao=true});
  this.checaFim();this.round++;if(!this.fim)this.say('Rodada '+this.round,'sys')}
}
/* ---------- IA simples (usa só as regras do guia) ---------- */
const IA={
 reagir(B,d,a,c){if(!B.precisaReacao(d,c))return null;
  const rg=B.reacoes(d);if(rg.length&&Math.random()<.4)return 'g:'+rg[Math.floor(Math.random()*rg.length)].id;
  const r=Math.random();if(vel(d)>=vel(a)&&r<.25)return 'ctr';if(r<.6)return 'esq';if(r<.85&&d.att.RES>=4)return 'blq';return 'esq'},
 escolher(B,f){const o=B.oponente(f),ok=f.cartas.filter(c=>!B.usavel(f,c));
  const atk=ok.filter(c=>c.t==='atk'),art=atk.filter(c=>c.custo>0);
  if(tem(f,'sufocando')||tem(f,'preso')&&Math.random()<.5){const e=ok.find(c=>c.id==='escapar');if(e)return {c:e,alvo:o}}
  const buf=ok.filter(c=>c.cat==='arte'&&c.t==='acao');if(buf.length&&Math.random()<.2)return {c:buf[Math.floor(Math.random()*buf.length)],alvo:o};
  const s=ok.find(c=>c.id==='sufocar');if(s&&Math.random()<.8)return {c:s,alvo:o};
  if(f.hp/f.hpMax<.35&&Math.random()<.3){const d=ok.find(c=>c.id==='defender');if(d)return {c:d,alvo:o}}
  if(art.length&&Math.random()<.65){const w=art.map(c=>({c,w:c.custo}));let t=w.reduce((x,y)=>x+y.w,0)*Math.random();for(const x of w){t-=x.w;if(t<=0)return {c:x.c,alvo:o}}}
  const g=ok.find(c=>c.id==='agarrar');if(g&&Math.random()<.12)return {c:g,alvo:o};
  const bas=atk.filter(c=>c.cat==='basico');return bas.length?{c:bas[Math.floor(Math.random()*bas.length)],alvo:o}:null}
};
return {CONFIG,d10,hpMax,enMax,nova,capanga,Battle,IA,tem,fora,mods,defesa,NOME}
})();
if(typeof module!=='undefined')module.exports=Rules;
