/* store.js — salva personagens, baralhos e histórico no navegador (localStorage), com exportar e importar. */
const Store=(()=>{
const K={chars:'lkcb:chars',decks:'lkcb:decks',hist:'lkcb:hist'};
const ler=k=>{try{return JSON.parse(localStorage.getItem(K[k])||'[]')}catch(e){return []}};
const gravar=(k,v)=>{try{localStorage.setItem(K[k],JSON.stringify(v));return true}catch(e){alert('Sem espaço para salvar. Exporte um backup e remova imagens grandes.');return false}};
const uid=()=>Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4);
const api=k=>({all:()=>ler(k),get:id=>ler(k).find(x=>x.id===id),
 save(o){const L=ler(k),i=L.findIndex(x=>x.id===o.id);if(i<0)L.push(o);else L[i]=o;return gravar(k,L)},
 del(id){return gravar(k,ler(k).filter(x=>x.id!==id))}});
const blank=()=>({id:uid(),name:'Novo lutador',idade:'',altura:'',peso:'',img:'',att:{FOR:5,VEL:5,INT:5,RES:5},bon:{FOR:0,VEL:0,INT:0,RES:0},hpExtra:0,enExtra:0,xp:0,cla:'',
 habilidades:[],artes:[],treinadores:[],desvantagens:[],maestrias:{FOR:0,VEL:0,RES:0,TEC:0,OVC:0},conviccao:{nv:0,frase:'',alvo:'',foco:''},overcome:{nv:0,obs:''},caminho:{nome:'',rumo:'',essencia:''},cartaImg:{},notas:''});
const tot=(c,k)=>(+c.att[k]||0)+(+c.bon[k]||0);
/* redimensiona imagens para caber no localStorage */
const imagem=(file,max=420)=>new Promise((ok,er)=>{const r=new FileReader();r.onerror=()=>er(new Error('Não foi possível ler a imagem.'));r.onload=()=>{const i=new Image();i.onerror=()=>er(new Error('Imagem inválida.'));
 i.onload=()=>{const s=Math.min(1,max/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=Math.round(i.width*s);c.height=Math.round(i.height*s);c.getContext('2d').drawImage(i,0,0,c.width,c.height);ok(c.toDataURL('image/jpeg',.82))};i.src=r.result};r.readAsDataURL(file)});
const exportar=()=>JSON.stringify({v:1,chars:ler('chars'),decks:ler('decks'),hist:ler('hist')});
const importar=t=>{const o=JSON.parse(t);['chars','decks','hist'].forEach(k=>{if(Array.isArray(o[k])){const m=new Map(ler(k).map(x=>[x.id,x]));o[k].forEach(x=>m.set(x.id,x));gravar(k,[...m.values()])}})};
return {chars:api('chars'),decks:api('decks'),hist:api('hist'),blank,tot,uid,imagem,exportar,importar}
})();
