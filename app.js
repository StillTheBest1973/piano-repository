'use strict';
const $=s=>document.getElementById(s)
const icon=(d,fill='none')=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="'+fill+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>'
const bookmark='M6 4q0-1 1-1h10q1 0 1 1v17l-6-4-6 4z'
const music=icon('M9 17V5l11-2v12M9 17a3.5 2.7 0 1 1-7 0 3.5 2.7 0 1 1 7 0M20 15a3.5 2.7 0 1 1-7 0 3.5 2.7 0 1 1 7 0')
$('q').parentNode.insertAdjacentHTML('afterbegin',icon('M17 10a7 7 0 1 0-14 0 7 7 0 1 0 14 0M15 15l6 6'))
$('export').insertAdjacentHTML('afterbegin',icon('M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5'))
$('backup').innerHTML=icon('M12 16V3m-5 5 5-5 5 5M3 15v5h18v-5')
let art='<g fill="none" stroke="#92eac7" opacity=".35">'
for(let n=0;n<12;n++)art+='<path d="M0 '+(133+n*6)+' Q 130 '+(-37+n*8)+' 240 '+(91+n*8)+' T 560 '+(24+n*7)+'"/>'
art+='</g><g transform="translate(148 75) rotate(-19)"><rect width="520" height="184" y="-7" rx="7" fill="#092622"/>'
for(let i=0;i<17;i++)art+='<rect x="'+(2+i*30)+'" y="1" width="28" height="162" rx="4" fill="'+([3,9,10].includes(i)?'#82e6bc':'#ecf5e9')+'"/>'
for(let i=1;i<17;i++)if(![0,3].includes(i%7))art+='<rect x="'+(i*30-8)+'" width="18" height="99" rx="3" fill="#102c2b"/><rect x="'+(i*30-5)+'" width="12" height="89" rx="2" fill="#1d413c"/>'
$('drawing').innerHTML=art+'</g>'
const key='piano.repository.selection.v1',num=n=>n.toLocaleString('es-PE'),norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
const duration=n=>n?Math.floor(n/60)+':'+String(n%60).padStart(2,'0'):'—'
const text=(id,v)=>$(id).textContent=v
let items=[],byId=new Map(),selected=new Set(),only=false,page=1,list=[],current,timeout
const size=20,compare=new Intl.Collator('es',{sensitivity:'base',numeric:true})
function notify(s){text('toast',s);$('toast').hidden=false;clearTimeout(timeout);timeout=setTimeout(()=>$('toast').hidden=true,4200)}
function persist(){
 try{localStorage.setItem(key,JSON.stringify([...selected]))}
 catch{notify('No se pudo guardar en el navegador. Exporta tu selección antes de salir.')}
}
function filter(){
 const query=norm($('q').value.trim()),id=query.match(/\/scores\/(\d+)/)?.[1]||(/^\d+$/.test(query)?query:null)
 const d=$('duration').value,k=$('sort').value
 $('clear').hidden=!query&&!d
 list=items.filter(r=>(!only||selected.has(r.id))&&(!query||(id?String(r.id)===id:r.search.includes(query)))&&
 (!d||d==='1'&&r.seconds>0&&r.seconds<60||d==='2'&&r.seconds>=60&&r.seconds<=180||d==='3'&&r.seconds>180))
 if(k!=='views')list.sort((a,b)=>k==='title'||k==='author'?compare.compare(a[k],b[k]):k==='long'?b.seconds-a.seconds:a[k]-b[k])
 render()
}
function render(){
 const pages=Math.max(1,Math.ceil(list.length/size));page=Math.max(1,Math.min(page,pages))
 const start=(page-1)*size,rows=$('rows');rows.replaceChildren()
 text('badge',num(selected.size));text('count',num(list.length)+(list.length===1?' partitura':' partituras'))
 text('heading',only?'Mi selección':'Catálogo de piano')
 text('subtitle',only?'Guarda tus candidatas para Piano TV y exporta la lista en JSON.':num(items.length)+' fichas de piano solo · Busca y guarda tu repertorio.')
 $('all').setAttribute('aria-pressed',!only);$('saved').setAttribute('aria-pressed',only)
 $('empty').hidden=!!list.length;$('paging').hidden=!list.length
 text('empty',only&&!selected.size?'Aún no guardaste partituras. Usa el marcador a la derecha de cada título.':'Sin resultados. Prueba otro título o cambia los filtros.')
 for(const r of list.slice(start,start+size)){
  const tr=rows.insertRow(),btn=document.createElement('button'),active=selected.has(r.id)
  btn.className='name';btn.title=r.title;btn.innerHTML='<i class="art">'+music+'</i><span></span><small hidden></small>'
  btn.querySelector('span').textContent=r.title;btn.querySelector('small').textContent=r.author;btn.onclick=()=>show(r)
  tr.insertCell().append(btn)
  for(const v of [r.author,duration(r.seconds),num(r.notes)]){let c=tr.insertCell();c.textContent=v;c.title=v}
  let star=document.createElement('button');star.className='star';star.setAttribute('aria-pressed',active)
  star.innerHTML=icon(bookmark,active?'currentColor':'none');star.title=(active?'Quitar de guardadas: ':'Guardar: ')+r.title
  star.setAttribute('aria-label',star.title);star.onclick=()=>toggle(r.id);tr.insertCell().append(star)
 }
 text('range',num(start+1)+'–'+num(Math.min(list.length,start+size))+' de '+num(list.length))
 $('pg').max=pages;$('pg').value=page;text('last','de '+num(pages))
 $('prev').disabled=page<=1;$('next').disabled=page>=pages
}
function show(r){
 current=r;text('title',r.title);text('author',r.author);text('id','MuseScore  /  '+r.id)
 $('facts').replaceChildren()
 for(const [k,v] of [['Duración',duration(r.seconds)],['Notas',num(r.notes)],['Vistas históricas',num(r.views)],['Instrumento','Piano solo']]){
  let cell=document.createElement('div');cell.innerHTML='<dt></dt><dd></dd>';cell.firstChild.textContent=k;cell.lastChild.textContent=v;$('facts').append(cell)
 }
 $('source').href=r.source;text('toggle',selected.has(r.id)?'Quitar de guardadas':'Guardar partitura');$('detail').showModal()
}
function toggle(id){if(selected.has(id))selected.delete(id);else selected.add(id);persist();if(only)filter();else render()}
$('toggle').onclick=()=>{$('detail').close();toggle(current.id)}
$('close').onclick=()=>$('detail').close()
function reset(){page=1;$('q').value='';$('duration').value='';filter()}
$('all').onclick=()=>{only=false;reset()};$('saved').onclick=()=>{only=true;reset()};$('clear').onclick=reset
$('duration').onchange=$('sort').onchange=$('q').oninput=()=>{page=1;filter()}
function move(n){page=n;render();$('count').scrollIntoView({block:'start'})}
$('prev').onclick=()=>move(page-1);$('next').onclick=()=>move(page+1)
$('pg').onchange=()=>move(parseInt($('pg').value,10)||1)
$('pg').onkeydown=e=>{if(e.key==='Enter')e.target.blur()}
$('export').onclick=()=>{
 if(!selected.size)return notify('Guarda al menos una partitura con el marcador para exportar.')
 const entries=[...selected].map(id=>{const {search,...r}=byId.get(id);return r})
 const url=URL.createObjectURL(new Blob([JSON.stringify({version:1,dataset:'https://doi.org/10.5281/zenodo.15571083',license:'CC BY 4.0',items:entries},null,2)],{type:'application/json'}))
 let a=document.createElement('a');a.href=url;a.download='piano-seleccion.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)
}
$('backup').onclick=()=>$('file').click()
$('file').onchange=async e=>{
 let f=e.target.files[0];if(!f)return
 try{
  if(f.size>32000000)throw Error()
  let j=JSON.parse(await f.text());if(!Array.isArray(j.items)||j.version!==1)throw Error()
  let matches=j.items.map(i=>i.id).filter(id=>byId.has(id))
  if(!matches.length)throw Error()
  const before=selected.size;for(let id of matches)selected.add(id)
  persist();only=true;reset();notify('Añadidas: '+(selected.size-before)+' · Fuera del catálogo: '+(j.items.length-matches.length))
 }catch{notify('Usa un archivo JSON de selección exportado desde Piano Repository.')}
 e.target.value=''
}
async function init(){
 try{
 const data=window.PIANO_DATA||await (await fetch('catalog.json')).json()
 items=data.items;for(const r of items){r.search=norm(r.title+' '+r.author);byId.set(r.id,r)}
 try{selected=new Set(JSON.parse(localStorage.getItem(key)||'[]').filter(id=>byId.has(id)))}catch{notify('El almacenamiento local no está disponible. Exporta tus selecciones.')}
 filter()
 }catch{ text('subtitle','No se pudo cargar el catálogo.');text('empty','Comprueba tu conexión y vuelve a cargar la página.');$('empty').hidden=false;$('paging').hidden=true }
}
init()
