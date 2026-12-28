'use strict'
const $=id=>document.getElementById(id),say=s=>$('notice').textContent=s
const pitch=i=>'C C# D D# E F F# G G# A A# B'.split(' ')[i%12]+(Math.floor(i/12)-1)
let doc,midi,chart,db,loading=0,dirty=false
for(let i=0;i<128;i++)$('split').add(new Option(pitch(i),i))
const defaults='También puedes arrastrar un archivo aquí.'
function closeEditor(){
 loading++;doc=midi=chart=null;dirty=false;$('editor').hidden=true;$('filename').textContent=defaults
}
function discard(){return !dirty||confirm('¿Descartar los cambios sin guardar?')}
$('reset').onclick=()=>{if(discard()){closeEditor();say('')}}
function openDraft(d){
 const parsed=parseMidi(d.buffer)
 doc=d;midi=parsed;dirty=false
 $('title').value=d.title;$('author').value=d.author;$('split').value=d.split
 $('filename').textContent=d.filename;$('tracks').replaceChildren()
 for(const g of midi.groups){
  const row=document.createElement('label'),desc=document.createElement('span'),select=document.createElement('select')
  row.className='track'
  desc.textContent='Pista '+(g.tr+1)+' · Canal '+(g.ch+1)+(g.name?' · '+g.name:'')+' · '+g.count+' notas'+(g.program>7?' · Programa GM '+(g.program+1):'')
  for(const [k,v] of Object.entries({split:'Dividir por nota',left:'Izquierda',right:'Derecha',skip:'Excluir'}))select.add(new Option(v,k))
  select.value=d.rules[g.id]??(g.program>7?'skip':'split')
  d.rules[g.id]=select.value
  select.onchange=()=>{d.rules[g.id]=select.value;dirty=true;preview()}
  row.append(desc,select);$('tracks').append(row)
 }
 $('editor').hidden=false;say('');preview();$('editor').scrollIntoView({block:'start'})
}
function preview(){
 const title=$('title').value.trim(),author=$('author').value.trim(),split=Number($('split').value)
 Object.assign(doc,{title,author,split})
 chart=convertPtc(midi,title,author,doc.rules,split)
 const {notes,duration,bpm}=chart
 $('save').disabled=!db||!notes.length||!title
 $('export').disabled=!notes.length||!title
 $('save').textContent=doc.id?'Actualizar borrador':'Guardar borrador'
 $('stats').textContent=notes.length+' notas  ·  '+(duration/1000).toFixed(2)+' s  ·  '+bpm+' BPM iniciales  ·  '+(midi.tempoMap.length-1)+' cambios de tempo'
 const ctx=document.querySelector('canvas').getContext('2d')
 ctx.clearRect(0,0,1800,240)
 let lo=127,hi=0,left=0
 for(const n of notes){lo=Math.min(lo,n[2]);hi=Math.max(hi,n[2]);if(!n[4])left++}
 ctx.fillStyle='#ffffff23'
 for(let i=0;i<1800;i+=225)ctx.fillRect(i,0,2,240)
 for(const [start,len,p,,h] of notes){
  ctx.fillStyle=h?'#70efbb':'#72c6ff'
  ctx.fillRect(start*1800/duration,115+(hi+lo-2*p)*104/Math.max(1,hi-lo),Math.max(2,len*1800/duration-1),8)
 }
 $('left').textContent='● Izquierda · '+left;$('right').textContent='● Derecha · '+(notes.length-left)
 $('info').textContent=notes.length?'Registro '+pitch(lo)+' – '+pitch(hi)+' · La duración sigue las teclas, sin prolongación por pedal.':'Incluye al menos un canal.'
 $('warning').textContent=[!title?'Escribe un título.':'',notes.length&&(lo<36||hi>96)?'Hay notas fuera del rango C2–C7.':'',midi.drums?'Se omitió el canal 10 de percusión.':'',midi.unmatched?'Eventos sin pareja o sin duración omitidos: '+midi.unmatched:'',midi.groups.some(g=>g.program>7)?'Revisa los instrumentos distintos de piano.':''].filter(Boolean).join(' ')
}
for(const id of ['title','author'])$(id).oninput=()=>{dirty=true;doc[id]=$(id).value.trim();chart[id]=doc[id];$('export').disabled=!chart.title||!chart.notes.length;$('save').disabled=!db||$('export').disabled}
$('title').onchange=()=>{if(doc)preview()}
$('split').onchange=()=>{dirty=true;preview()}
async function importFile(file){
 if(!file||!discard())return
 const ticket=++loading
 try{
  if(file.size>8000000)throw Error('El archivo supera 8 MB.')
  const buffer=await file.arrayBuffer()
  if(ticket!==loading)return
  openDraft({buffer,title:file.name.replace(/\.midi?$/i,'').slice(0,150),author:'',split:60,rules:{},filename:file.name})
  dirty=true
 }catch(e){say(e.message);$('notice').scrollIntoView()}
}
$('choose').onclick=()=>$('file').click()
$('file').onchange=e=>{importFile(e.target.files[0]);e.target.value=''}
$('drop').ondragover=e=>{e.preventDefault();$('drop').classList.add('over')}
$('drop').ondragleave=()=>$('drop').classList.remove('over')
$('drop').ondrop=e=>{e.preventDefault();$('drop').classList.remove('over');importFile(e.dataTransfer.files[0])}
$('export').onclick=()=>{
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(chart)],{type:'application/json'}))
 a.download=chart.title.replace(/[^\p{L}\p{N}_. -]/gu,'_')+'.ptc'
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function transact(method,arg){
 return new Promise((ok,fail)=>{
  const tx=db.transaction('drafts',method==='get'?'readonly':'readwrite')
  const req=tx.objectStore('drafts')[method](arg)
  tx.oncomplete=()=>ok(req.result);tx.onabort=()=>fail(tx.error)
 })
}
function errorDB(){say('No se pudo acceder a la biblioteca local. Puedes descargar el PTC.');$('notice').scrollIntoView()}
$('save').onclick=async()=>{
 const current=doc
 try{
  preview();$('save').disabled=true
  const id=await transact('put',current)
  if(doc===current){current.id=id;dirty=false;preview();$('save').textContent='Guardado ✓'}
  refresh()
 }catch{errorDB();$('save').disabled=false}
}
function refresh(){
 const items=[]
 const cursor=db.transaction('drafts').objectStore('drafts').openCursor(null,'prev')
 cursor.onerror=errorDB
 cursor.onsuccess=()=>{
  const c=cursor.result
  if(c){
   const {id,title,author,filename}=c.value
   items.push({id,title,author,filename});c.continue();return
  }
  $('library').replaceChildren();$('count').textContent=items.length+' guardados'
  for(const item of items){
   const row=document.createElement('article'),desc=document.createElement('div'),buttons=document.createElement('div')
   row.className='row';buttons.className='buttons'
   desc.textContent=item.title+' · '+(item.author||item.filename)
   for(const label of ['Editar','Eliminar']){
    const b=document.createElement('button');b.textContent=label
    if(label==='Eliminar')b.className='danger'
    b.onclick=async()=>{
     try{
      if(label==='Editar'){if(discard())openDraft(await transact('get',item.id))}
      else if(confirm('¿Eliminar el borrador local «'+item.title+'»?')){
       await transact('delete',item.id);if(doc?.id===item.id)closeEditor();refresh()
      }
     }catch{errorDB()}
    }
    buttons.append(b)
   }
   row.append(desc,buttons);$('library').append(row)
  }
 }
}
try{
 const request=indexedDB.open('piano-repository-local',1)
 request.onupgradeneeded=()=>request.result.createObjectStore('drafts',{keyPath:'id',autoIncrement:true})
 request.onsuccess=()=>{db=request.result;refresh();if(doc)preview()}
 request.onerror=errorDB
}catch{errorDB()}
