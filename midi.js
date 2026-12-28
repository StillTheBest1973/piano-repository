'use strict';
// Standard MIDI Files 0/1. Keep ticks until every track's tempo events are known.
function parseMidi(buffer){
 const bytes=new Uint8Array(buffer),view=new DataView(buffer)
 let pos=0,limit=bytes.length,events=0,drums=0
 function check(ok,msg='Archivo MIDI incompleto o dañado.'){if(!ok)throw Error(msg)}
 function read(n){check(n>=0&&pos+n<=limit);const start=pos;pos+=n;return start}
 const u8=()=>bytes[read(1)],u16=()=>view.getUint16(read(2)),u32=()=>view.getUint32(read(4))
 function vlq(){
  let n=0
  for(let i=0;i<4;i++){const b=u8();n=n*128+(b&127);if(b<128)return n}
  check(false)
 }
 check(u32()===0x4d546864,'Selecciona un archivo MIDI estándar (.mid o .midi).')
 const size=u32(),format=u16(),tracks=u16(),ppq=u16()
 check(size>=6&&tracks&&tracks<=256&&format<=1&&(format||tracks===1),'Solo se admiten MIDI 0 y 1 con hasta 256 pistas.')
 check(ppq>0&&ppq<32768,'Se requiere tiempo por pulsos (PPQ).')
 read(size-6)
 const notes=[],tempos=[{tick:0,us:500000}],groups=new Map()
 let unmatched=0
 for(let tr=0;tr<tracks;tr++){
  check(u32()===0x4d54726b)
  const len=u32();check(pos+len<=bytes.length);limit=pos+len
  let tick=0,running=0,name=''
  const held=new Map(),program=new Uint8Array(16)
  while(pos<limit){
   check(++events<=600000,'Demasiados eventos para esta versión.')
   tick+=vlq()
   let status=u8()
   if(status<128){check(running);status=running;pos--}
   else running=status<240?status:0
   if(status===255){
    const type=u8(),length=vlq(),i=read(length)
    if(type===81){
     check(length===3)
     const us=bytes[i]*65536+bytes[i+1]*256+bytes[i+2];check(us>0)
     tempos.push({tick,us})
    }
    if(type===3)name=new TextDecoder().decode(bytes.subarray(i,i+Math.min(length,80)))
    if(type===47)break
    continue
   }
   if(status===240||status===247){read(vlq());continue}
   check(status<240)
   const op=status>>4,ch=status&15,a=u8(),b=(op===12||op===13)?0:u8()
   check(a<128&&b<128)
   if(op===12)program[ch]=a
   if(op!==8&&op!==9)continue
   const on=op===9&&b>0
   if(ch===9){if(on)drums++;continue}
   const key=ch*128+a
   if(on){
    const group=tr+'-'+ch+'-'+program[ch]
    if(!groups.has(group)){
     check(groups.size<256,'Hay demasiadas combinaciones de pista e instrumento.')
     groups.set(group,{id:group,tr,ch,name,program:program[ch],count:0})
    }
    const queue=held.get(key)||[]
    queue.push({tick,pitch:a,velocity:b,group});held.set(key,queue)
   }else{
    const queue=held.get(key)
    if(!queue?.length){unmatched++;continue}
    const n=queue.shift()
    if(tick>n.tick){
     check(notes.length<100000,'Límite de 100 000 notas por MIDI.')
     groups.get(n.group).count++;notes.push({...n,end:tick})
    }else unmatched++
   }
  }
  for(const q of held.values())unmatched+=q.length
  pos=limit;limit=bytes.length
 }
 check(notes.length,'No hay notas completas de piano o de canales melódicos.')
 tempos.sort((a,b)=>a.tick-b.tick)
 const map=[]
 for(const t of tempos){
  const prev=map.at(-1)
  t.ms=prev?prev.ms+(t.tick-prev.tick)*prev.us/(1000*ppq):0
  if(prev?.tick===t.tick)map.pop()
  map.push(t)
 }
 function ms(tick){
  let lo=0,hi=map.length
  while(hi-lo>1){let mid=(lo+hi)>>1;if(map[mid].tick<=tick)lo=mid;else hi=mid}
  const t=map[lo];return Math.round(t.ms+(tick-t.tick)*t.us/(1000*ppq))
 }
 notes.sort((a,b)=>a.tick-b.tick||a.end-b.end||a.pitch-b.pitch)
 for(let n of notes){
  n.start=ms(n.tick);n.length=Math.max(1,ms(n.end)-n.start)
  check(n.start+n.length<2147483647,'Duración fuera del intervalo compatible con Piano TV.')
 }
 return {notes,groups:[...groups.values()].filter(g=>g.count),drums,unmatched,
  tempoMap:map.map(t=>[Math.round(t.ms),t.us]),bpm:Math.max(1,Math.round(60000000/map[0].us))}
}
function convertPtc(midi,title,author,rules,split){
 const notes=[]
 let duration=0
 for(const n of midi.notes){
  const r=rules[n.group]
  if(r==='skip')continue
  const hand=r==='left'?0:r==='right'?1:Number(n.pitch>=split)
  notes.push([n.start,n.length,n.pitch,n.velocity,hand])
  duration=Math.max(duration,n.start+n.length)
 }
 if(notes.length)duration+=Math.floor(midi.tempoMap.at(-1)[1]/1000)
 return {version:1,title,author,bpm:midi.bpm,duration,tempoMap:midi.tempoMap,notes}
}
if(typeof module!=='undefined')module.exports={parseMidi,convertPtc}
