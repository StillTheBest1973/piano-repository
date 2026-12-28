'use strict'
const repoApi='https://api.github.com/repos/StillTheBest1973/piano-repository'
async function describeChart(c){
 if(!c.title.trim()||!c.notes.length)throw Error('Completa el título e incluye notas.')
 if(c.duration>3600000||c.bpm<1||c.bpm>999||c.notes.length>30000||c.tempoMap?.length>10000)
  throw Error('Para el TV usa hasta una hora, 30 000 notas, 10 000 cambios de tempo y 999 BPM.')
 const content=JSON.stringify(c),bytes=new TextEncoder().encode(content)
 if(bytes.length>2000000)throw Error('El PTC supera 2 MB.')
 const hash=await crypto.subtle.digest('SHA-256',bytes)
 const id=Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')
 const {title,author,bpm,duration}=c
 return {content,item:{id,title,author,bpm,duration,notes:c.notes.length}}
}
async function publishChart(c,token,request=fetch){
 const {content,item}=await describeChart(c)
 async function api(path,method='GET',data){
  const r=await request(repoApi+path,{method,cache:'no-store',redirect:'error',credentials:'omit',
   headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json',...(data?{'Content-Type':'application/json'}:{})},
   body:data?JSON.stringify(data):undefined})
  if(!r.ok)throw Error(({401:'Token inválido o vencido.',403:'Revisa los permisos de escritura o el límite de GitHub.',404:'Repositorio o índice inaccesible. Revisa el acceso del token.',409:'La rama cambió. Vuelve a intentar.',422:'GitHub rechazó el cambio. Actualiza la página y vuelve a intentar.'})[r.status]||'GitHub respondió HTTP '+r.status)
  return r.json()
 }
 const head=await api('/git/ref/heads/main'),sha=head.object.sha
 const parent=await api('/git/commits/'+sha)
 const raw=await api('/contents/playable.json?ref='+sha)
 if(raw.encoding!=='base64')throw Error('El índice supera la capacidad del editor.')
 const index=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(raw.content),x=>x.charCodeAt(0))))
 if(index.version!==1||!Array.isArray(index.items))throw Error('Índice incompatible.')
 if(index.items.some(x=>x.id===item.id))return 'Este PTC ya está publicado.'
 index.items.unshift(item)
 const updated=JSON.stringify(index,null,2)
 if(new TextEncoder().encode(updated).length>950000)throw Error('Se alcanzó el límite de tamaño del índice.')
 const entry=(path,content)=>({path,mode:'100644',type:'blob',content})
 const tree=await api('/git/trees','POST',{base_tree:parent.tree.sha,tree:[entry(item.id+'.ptc',content),entry('playable.json',updated)]})
 const commit=await api('/git/commits','POST',{message:'Publicar ejercicio de piano '+item.id.slice(0,12),parents:[sha],tree:tree.sha})
 await api('/git/refs/heads/main','PATCH',{sha:commit.sha,force:false})
 return 'Publicado en GitHub. Cuando Pages termine el despliegue, vuelve a entrar en Buscar canciones en el TV.'
}
if(typeof module!=='undefined')module.exports={describeChart,publishChart}
else{
 const button=$('publish'),dialog=$('github'),input=$('ghkey'),send=$('send'),state=$('result')
 let snapshot
 button.onclick=async()=>{
  preview()
  try{
   snapshot=JSON.parse(JSON.stringify(chart))
   const {item}=await describeChart(snapshot)
   $('summary').textContent=item.title+' · '+item.notes+' notas · '+item.bpm+' BPM'
   state.textContent='';send.hidden=false;input.value='';dialog.showModal()
  }catch(e){say(e.message);$('notice').scrollIntoView()}
 }
 dialog.onclose=()=>{input.value='';snapshot=null}
 dialog.oncancel=e=>{if(send.disabled)e.preventDefault()}
 $('cancel').onclick=()=>dialog.close()
 send.onclick=async()=>{
  const key=input.value.trim()
  if(!key.startsWith('github_pat_')){state.textContent='Usa un token de acceso detallado de GitHub.';return}
  input.value='';send.disabled=$('cancel').disabled=true;state.textContent='Publicando en GitHub…'
  try{state.textContent=await publishChart(snapshot,key);send.hidden=true}
  catch(e){state.textContent=e instanceof TypeError?'No se confirmó la publicación. Comprueba la conexión y vuelve a intentar.':e.message}
  finally{send.disabled=$('cancel').disabled=false}
 }
}