import {next, stage, stages, checkpointSize, checked, cards, startCard, advanceCard} from './lessons.js'
import {celebrate, enableAudio, finale, showStars, star, stopRewards} from './rewards.js'

const $ = id => document.getElementById(id)
const key = 'hviezdicky-cesta'
const state = {pace:0, sound:true, total:0, progress:0, furthest:0, game:null, selected:0, games:{}}
try {
  const saved = JSON.parse(localStorage.getItem(key))
  if (saved) Object.assign(state, saved)
  else {
    const old = JSON.parse(localStorage.getItem('hviezdicky-1'))
    if (old) {
      const {pace,sound,total,progress} = old
      Object.assign(state, {pace,sound,total,progress,furthest:progress})
      if (old.game?.level === 4 && (old.game.mode || old.game.score < 15)) state.game = old.game
      else if (old.practice?.[4]) state.game = {...old.practice[4],item:null,score:0}
    }
  }
} catch {}
function save() {
  try { localStorage.setItem(key, JSON.stringify(state)) } catch {}
}

const colors = ['#ffddc7','#e2d7ff','#ccf2de','#ffdae8','#cdeaff']
const motion = matchMedia('(prefers-reduced-motion: reduce)')
let screen, settingsReturn, timer, transition, fade, started, ready = false
let card, game
for (const entry of cards) $('reading').add(new Option(entry.label,entry.id))
$('reading').onchange = () => {
  state.selected = Number($('reading').value)
  save()
  home()
}

function show(id) {
  screen = id
  for (const page of document.querySelectorAll('main')) page.hidden = page.id !== id
  window.scrollTo(0,0)
}

function home() {
  stopRewards()
  document.body.style.backgroundColor = ''
  show('home')
  showStars('total',state.total)
  card = cards.find(entry => entry.id === state.selected)
  $('reading').value = card?.id ?? 0
  game = card ? state.games[card.id] : state.game
  if (card) {
    $('start').firstElementChild.textContent = !game ? 'Začať čítať' : game.item ? 'Pokračovať v čítaní' : 'Čítať znova'
    $('path').replaceChildren(...card.parts.map(({name,start:offset,size}) => {
      const li = document.createElement('li'), button = document.createElement('button')
      const done = game?.completed.slice(offset,offset + size).filter(Boolean).length ?? 0
      const current = game?.pending[0] ?? 0
      if ((!game || game.item) && current >= offset && current < offset + size) button.setAttribute('aria-current','step')
      button.className = 'checkpoint'
      const sample = card.items[offset].text.split(' ')[0]
      button.innerHTML = `<span class="checkpoint-icon card-sample" aria-hidden="true">${sample}</span>
        <span class="checkpoint-label">${name}<small>Čítať odtiaľto</small></span>
        <span class="checkpoint-stars">${done} / ${size}</span>`
      button.onclick = () => start(offset)
      li.append(button)
      return li
    }))
    return
  }
  $('start').firstElementChild.textContent = game?.item || state.progress ? 'Pokračovať v čítaní' : 'Začať čítať'
  const unlocked = stage(state.furthest), current = stage(state.progress)
  $('path').replaceChildren(...stages.map((name,i) => {
    const li = document.createElement('li'), button = document.createElement('button')
    li.append(button)
    button.className = 'checkpoint'
    button.disabled = i > unlocked
    if (i === current) button.setAttribute('aria-current','step')
    button.innerHTML = `<span class="checkpoint-icon" aria-hidden="true">${['Aa','Ma','má','Eva','Aa.'][i]}</span>
      <span class="checkpoint-label">${name}${button.disabled ? '' : `<small>${i === current
        ? 'Čítať od začiatku úseku' : 'Čítať odtiaľto'}</small>`}</span>
      <span class="checkpoint-stars" aria-hidden="true"></span>`
    const done = Math.max(0, Math.min(checkpointSize, state.furthest - i * checkpointSize))
    const badge = button.lastElementChild
    if (button.disabled) badge.innerHTML = '<svg><use href="#lock"/></svg>'
    else if (done === checkpointSize) badge.append(star('gold'))
    else for (let n=0; n<checkpointSize; n++) badge.append(star(n<done ? 'silver' : 'empty'))
    button.onclick = () => start(i)
    return li
  }))
}

// Measure once per layout change. Keep whole words and balance the two lines.
const ctx = document.createElement('canvas').getContext('2d')
function fit() {
  if (screen !== 'play') return
  const field = $('field'), task = $('task')
  const width = field.clientWidth * .94, height = field.clientHeight * .93
  const words = task.textContent.split(/\s+/)
  ctx.font = '100px Reading, Georgia, serif'
  const measure = line => ctx.measureText(line).width
  let lines = [words.join(' ')]
  if (words.length > 1 && measure(lines[0]) > width * 100 / Math.min(86, height/3)) {
    const splits = words.slice(1).map((_,i) => [words.slice(0,i+1).join(' '),words.slice(i+1).join(' ')])
    const widest = pair => Math.max(...pair.map(measure))
    lines = splits.sort((a,b) => widest(a)-widest(b))[0]
  }
  const cap = [300,220,156,156,98][game.item.level]
  task.style.fontSize = `${Math.floor(Math.min(cap,height/1.46/lines.length,width*100/Math.max(...lines.map(measure))))}px`
  task.textContent = lines.join('\n')
}
new ResizeObserver(fit).observe($('field'))

function stopClock() {
  if (started != null) game.elapsed += performance.now() - started
  started = null
  if (fade) {
    document.body.style.backgroundColor = getComputedStyle(document.body).backgroundColor
    fade.cancel()
    fade = null
  }
}
function play() {
  if (document.hidden) return pause()
  stopRewards()
  transition?.cancel()
  transition = null
  show('play')
  showStars('counter',state.total)
  $('task').hidden = false
  $('task').textContent = checked(game.item.text)
  fit()
  const color = colors[(game.turn-1)%colors.length]
  document.body.style.backgroundColor = color
  const duration = [20,25,35,35,50][game.item.level] * 1000 * [1,.75,.5,0][state.pace]
  if (duration) {
    fade = document.body.animate({backgroundColor:[color,'#e6e6e6']},{duration,fill:'forwards'})
    fade.currentTime = game.elapsed
  }
  started = performance.now()
  ready = true
}
function start(checkpoint) {
  enableAudio(state.sound)
  if (card) {
    if (checkpoint !== undefined || !game?.item) state.games[card.id] = game = startCard(card,checkpoint,game)
  } else {
    state.game = game ??= {score:0, turn:0, queue:[], seen:{}}
    if (checkpoint !== undefined) {
      state.progress = checkpoint * checkpointSize
      next(game,state.progress,false,true)
    } else if (!game.item) next(game,state.progress)
  }
  save()
  play()
}
function pause() {
  ready = false
  clearTimeout(timer)
  stopRewards()
  transition?.cancel()
  transition = null
  stopClock()
  if (!game.item) return finish()
  save()
  show('paused')
  showStars('summary',state.total)
}
function finish() {
  const earned = game.score
  show('result')
  showStars('earned',state.total)
  game.score = 0
  save()
  finale(state.total,earned)
}

function answer(event, skipped) {
  if (!ready || screen !== 'play') return
  ready = false
  stopClock()
  let duration = 500
  if (!skipped) {
    game.score++
    state.total++
    if (!card) {
      state.progress++
      state.furthest = Math.max(state.furthest,state.progress)
    }
  }
  if (card) advanceCard(card,game,skipped)
  else next(game,state.progress,skipped)
  save()
  if (!skipped) {
    const x = event.detail ? event.clientX : innerWidth/2, y = event.detail ? event.clientY : innerHeight/2
    duration = celebrate(state.total,x,y,state.sound)
  }
  if (game.item && !motion.matches) transition = document.body.animate({backgroundColor:[getComputedStyle(document.body).backgroundColor,colors[(game.turn-1)%colors.length]]},{duration,fill:'forwards'})
  timer = setTimeout(game.item ? play : finish,duration)
}

// A press begun during feedback cannot count, even if released on the next task.
let press = null
const held = new Set()
document.addEventListener('pointerdown', e => {
  held.add(e.pointerId)
  press = ready && held.size === 1 ? e.target.closest('button') : null
})
document.addEventListener('pointerup', e => held.delete(e.pointerId))
document.addEventListener('pointercancel', e => {held.delete(e.pointerId); press = null})
for (const id of ['field','skip']) {
  $(id).onclick = e => {
    if (held.size || (e.detail && press !== $(id))) return
    press = null
    answer(e,id === 'skip')
  }
  $(id).onkeydown = e => { if (e.repeat) e.preventDefault() }
}
$('start').onclick = () => start()
$('pause').onclick = pause
$('resume').onclick = () => { enableAudio(state.sound); play() }
$('end').onclick = finish
$('done').onclick = $('route').onclick = home

const fullscreen = $('fullscreen')
const root = document.documentElement
const fullscreenElement = () => document.fullscreenElement || document.webkitFullscreenElement
const syncFullscreen = () => fullscreen.setAttribute('aria-pressed',Boolean(fullscreenElement()))
document.addEventListener('fullscreenchange',syncFullscreen)
document.addEventListener('webkitfullscreenchange',syncFullscreen)
fullscreen.hidden = navigator.standalone === true
fullscreen.onclick = async () => {
  try {
    if (fullscreenElement()) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen
      await exit.call(document)
    } else {
      const enter = root.requestFullscreen || root.webkitRequestFullscreen
      if (!enter) throw new Error('Fullscreen unavailable')
      await enter.call(root)
    }
  } catch {
    alert('Celá obrazovka tu nie je dostupná. V ponuke prehliadača môžeš hru pridať na plochu a otvoriť ju odtiaľ.')
  }
}

function suspend() {
  held.clear()
  press = null
  if (screen === 'play') pause()
}
document.addEventListener('visibilitychange', () => { if (document.hidden) suspend() })
window.addEventListener('pagehide',suspend)

function options() {
  settingsReturn = screen
  $('sound').checked = state.sound
  $('pace').selectedIndex = state.pace
  show('options')
}
for (const button of document.querySelectorAll('.settings')) button.onclick = options
$('sound').onchange = e => {state.sound = e.target.checked; save()}
$('pace').onchange = e => {state.pace = e.target.selectedIndex; save()}
function reset(clearStars) {
  if (!confirm(clearStars ? 'Vymazať celý postup aj všetky hviezdičky? Túto zmenu nemožno vrátiť.' :
    'Začať vybrané čítanie odznova? Nazbierané hviezdičky zostanú.')) return
  if (clearStars) {
    state.total = 0
    state.games = {}
    try { localStorage.removeItem('hviezdicky-1') } catch {}
  }
  if (card) delete state.games[card.id]
  if (!card || clearStars) {
    state.progress = 0
    state.furthest = 0
    state.game = null
  }
  save()
  home()
}
$('reset').onclick = () => reset(false)
$('resetAll').onclick = () => reset(true)
$('back').onclick = () => settingsReturn === 'paused' ? pause() : home()

document.fonts.load('100px Reading','Aá').then(fit).catch(() => {})
home()
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js')
