const $ = id => document.getElementById(id)
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const perGold = 5, perDiamond = 5
let audio, voice, effects
const pending = new Set()

export function collection(total) {
  const gold = Math.floor(total / perGold)
  return {diamond: Math.floor(gold / perDiamond), gold: gold % perDiamond, silver: total % perGold}
}

export function star(kind) {
  const el = $('medal').cloneNode(true)
  el.removeAttribute('id')
  el.setAttribute('class',kind)
  return el
}

// The silver row always shows the five places needed for the next exchange.
export function showStars(id, total, counts = collection(total)) {
  const area = $(id)
  const {diamond,gold,silver} = counts
  area.setAttribute('role','img')
  area.setAttribute('aria-label',`Diamantové hviezdičky: ${diamond}, zlaté: ${gold}, strieborné: ${silver}`)
  const rows = []
  for (const [kind,count] of Object.entries(counts)) {
    if (!count && kind !== 'silver') continue
    const row = document.createElement('span')
    row.className = `star-row ${kind}-row`
    const slots = kind === 'silver' ? perGold : count
    for (let i=0; i<slots; i++) row.append(star(i < count ? kind : 'empty'))
    rows.push(row)
  }
  area.replaceChildren(...rows)
  area.scrollLeft = area.scrollWidth
  const gems = area.querySelector('.diamond-row')
  if (gems) gems.scrollLeft = gems.scrollWidth
}

export function enableAudio(sound) {
  if (!sound || !window.AudioContext) return
  try {
    audio ??= new AudioContext()
    audio.resume().catch(() => {})
  } catch {}
}

function melody(kind) {
  if (!voice) return
  const notes = {
    silver: [[0,659],[.10,880]],
    gold: [[0,523],[.08,659],[.16,784],[.34,1047],[.38,1319]],
    diamond: [[0,587],[.07,740],[.14,880],[.22,1175],[.36,1480],[.5,1760],[.5,880]]
  }
  // Soft mallet attack, with a quieter overtone that fades before the fundamental.
  for (const [offset,frequency] of notes[kind]) {
    const t = audio.currentTime + offset
    for (const [ratio,amplitude,length] of [[1,.075,kind === 'silver' ? .34 : .58],[2.01,.014,.16]]) {
      const oscillator = audio.createOscillator(), envelope = audio.createGain()
      oscillator.frequency.value = frequency * ratio
      envelope.gain.setValueAtTime(0,t)
      envelope.gain.linearRampToValueAtTime(amplitude,t+.012)
      envelope.gain.exponentialRampToValueAtTime(.0001,t+length)
      oscillator.connect(envelope).connect(voice)
      oscillator.start(t)
      oscillator.stop(t+length)
    }
  }
}

function later(ms, action) {
  const timer = setTimeout(() => { pending.delete(timer); action() }, ms)
  pending.add(timer)
}

export function stopRewards() {
  for (const timer of pending) clearTimeout(timer)
  pending.clear()
  effects?.remove()
  voice?.disconnect()
  voice = null
}

function layer() {
  effects = document.createElement('div')
  effects.className = 'effects'
  effects.setAttribute('aria-hidden','true')
  document.body.append(effects)
}

function fly(kind, size, frames, duration, delay = 0) {
  const el = star(kind)
  el.style.width = el.style.height = `${size}px`
  effects.append(el)
  el.animate(frames.map(([x,y,scale,rotate,opacity = 1,offset]) => ({
    transform:`translate3d(${x-size/2}px,${y-size/2}px,0) rotate(${rotate}deg) scale(${scale})`,
    opacity,offset
  })),{duration,delay,fill:'both',easing:'ease-in-out'}).onfinish = () => el.remove()
}

function center(el) {
  const r = el.getBoundingClientRect()
  return [r.left+r.width/2,r.top+r.height/2]
}

function glitter(x,y,kind,large = false) {
  const count = large ? 15 : 7
  for (let i=0; i<count; i++) {
    const a = (i+Math.random()*.45)*2*Math.PI/count
    const radius = (large ? 95 : 45)+Math.random()*55
    fly(kind,12+Math.random()*12,[[x,y,.2,0],[x+Math.cos(a)*radius*.6,y+Math.sin(a)*radius*.6,1,75],
      [x+Math.cos(a)*radius,y+Math.sin(a)*radius,.35,150,0]],large ? 525 : 390)
  }
}

function pop(target) {
  target.animate({transform:['scale(.5)','scale(1.38) rotate(10deg)','scale(1)']},{duration:240})
}

function merge(counts,from,to,total) {
  $('task').hidden = true
  const diamond = to === 'diamond'
  const x = innerWidth/2, y = innerHeight/2
  const size = diamond ? 118 : 93
  const radius = Math.min(diamond ? 114 : 92,innerWidth*.34,innerHeight*.31)
  const sources = [...document.querySelectorAll(`#counter .${from}`)]
  melody(to)
  for (const [i,el] of sources.entries()) {
    const angle = i*2*Math.PI/sources.length-Math.PI/2
    const [sx,sy] = center(el)
    el.style.visibility = 'hidden'
    fly(from,37,[[sx,sy,.66,0],[x+Math.cos(angle)*radius,y+Math.sin(angle)*radius,1,32,1,.55],
      [x+Math.cos(angle+.36)*radius*.92,y+Math.sin(angle+.36)*radius*.92,1.1,55,1,.78],
      [x,y,.35,105,0]],410)
  }
  later(365, () => {
    counts[from] = 0
    counts[to]++
    showStars('counter',total,counts)
    const slot = document.querySelector(`#counter .${to}-row > :last-child`)
    const [tx,ty] = center(slot)
    slot.style.visibility = 'hidden'
    glitter(x,y,to,true)
    fly(to,size,[[x,y,.16,-38],[x,y,1.25,12,1,.24],[x,y,1,-6,1,.49],
      [x,y,1,0,1,.68],[tx,ty,slot.clientWidth/size,0]],diamond ? 900 : 660)
    later(diamond ? 890 : 650, () => {
      slot.style.visibility = ''
      pop(slot)
    })
  })
}

export function celebrate(total,x,y,sound) {
  stopRewards()
  if (audio && sound) voice = audio.createGain()
  voice?.connect(audio.destination)
  const counts = collection(total-1)
  const gold = ++counts.silver === perGold
  const diamond = gold && counts.gold === perDiamond-1
  if (motion.matches) {
    showStars('counter',total)
    melody(diamond ? 'diamond' : gold ? 'gold' : 'silver')
    return 500
  }
  layer()
  const area = $('counter')
  area.scrollLeft = area.scrollWidth
  const slot = area.querySelector('.empty')
  const [tx,ty] = center(slot)
  melody('silver')
  glitter(x,y,'silver')
  fly('silver',46,[[x,y,.35,-30],[x,y-22,1.12,12,1,.3],
    [(x+tx)/2+25,(y+ty)/2-42,.83,-15,1,.68],[tx,ty,slot.clientWidth/46,0]],335)
  later(325, () => {
    slot.setAttribute('class','silver')
    pop(slot)
  })
  if (gold) later(535, () => merge(counts,'silver','gold',total))
  if (diamond) later(1740, () => merge(counts,'gold','diamond',total))
  return diamond ? 3180 : gold ? 1740 : 545
}

export function finale(total,earned) {
  stopRewards()
  const kind = total >= perGold*perDiamond ? 'diamond' : total >= perGold ? 'gold' : 'silver'
  $('medal').setAttribute('class',kind)
  if (earned && !motion.matches) {
    layer()
    glitter(...center($('medal')),kind,true)
  }
}
