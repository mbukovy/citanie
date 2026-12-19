export function checked(text) {
  const clean = text.normalize('NFC')
  if (!clean || /[^\p{L} .,!?]/u.test(clean)) throw Error(`Neplatné zadanie: ${text}`)
  return clean
}

function card(id, letters, syllables, words, sentences) {
  const sections = [
    ['Písmenká', letters.split(' '), 0],
    ['Slabiky', syllables ? syllables.split(' ') : [], 1],
    ['Slová', words.split(' '), 2],
    ['Vety', sentences.match(/[^.!?]+[.!?]/g).map(text => text.trim()), 4]
  ].filter(([,list]) => list.length)
  const items = [], parts = []
  for (const [name,list,level] of sections) {
    parts.push({name, start:items.length, size:list.length})
    for (const text of list) {
      const short = /^[a-záéíó]{1,3}$/.test(text) || text === 'sama' || text === 'sami'
      items.push({text:checked(text), level:level === 2 && !short ? 3 : level})
    }
  }
  return {id, label:`Kartička ${id} · ${letters}`, parts, items}
}

export const cards = [
  card(1, 'M m',
    'ma Má mi mí Mi má Mí Má mi Mi MA MI MÁ MÍ',
    'mama má mám sám Sima misa sami sama Sisa mám sám mami sami Sima misa',
    'Mama má Sama. Sima má M. Má i A. Má i Sisa M? Asi má. Sima má Sama. Má Sima A? Sima má i S.'),
  card(2, 'O o Ó ó',
    'so mo So Mó só ma Mo sa Si Só mó Mi mi Ma si Mo',
    'osa Samo som mimo Sisa misa Sima sám asi sami mama Samo mimo misa osa',
    'Samo má O. Mám i S. Som mimo? Má mama Sama? Má. Som sama? Asi. Sima má S. Som sám?'),
  card(3, 'V v',
    'vo va vi Vá Vo vó Vi Va Ví Va so sa vi mo vo ví sa',
    'sova máva visí sivá Ivo Iva Sisa Samo Sima asi mimo',
    'Ivo máva. Máva i Iva? Iva máva Samovi. Mama asi máva Ivovi. Visí i Samo s Ivom? Iva visí a máva. Samo máva.'),
  card(4, 'E e É é',
    'me Se vé Me vo mi Sé va Ve vi Ma sá me Se mé Ma mi',
    'Ema Eva máme osem samé sivé Eme Eve Ive Samo visí',
    'Sme sami? Máme Sama? Samo máva Eve a mame. Ivo máva Eme a Samovi. Visíme? Máme Sama v mise? Má mama osem mís? Asi má.'),
  card(5, 'J j', '',
    'Majo jama Maja jeme sója veje vije moje seje svoje máj jem jaj joj jej aj ej ja jéj',
    'Je osa v jame? Je misa sivá? Osa je v mise. Misa je moja. Mama seje ovos. Je máj? Aj ja som sám. Je osa v jame? Moja mama je sama. Asi je. Ivo má svoje jojo. Jeme sami? Maja jasá a máva. Je sama?')
]

// Keep the original practice material alongside the cards in the mix.
const source = [
  'a á i í s A Á I Í S'.split(' '),
  'ma má mi mí mo mó me mé sa sá si sí so só se sé va vá vi ví vo vó ve vé'.split(' '),
  [],
  ['visíme','Samovi','Ivovi'],
  ['Mama máva.', 'Ema máva.', 'Samo máva mame.', 'Ivo máva Eve.', 'Máme osem mís.',
    'Mama má osem mís.', 'Eva máva Ivovi.']
]
for (const {items} of cards) {
  for (const {level,text} of items) source[level].push(text)
}
export const lessons = source.map(list => [...new Set(list.map(checked))])

export function startCard(card, start = 0, previous) {
  const pending = card.items.map((_,i) => i).slice(start)
  const completed = previous?.completed.slice(0,start) ?? []
  return {score:0, turn:1, elapsed:0, pending, completed, item:card.items[start]}
}

export function advanceCard(card, game, skipped) {
  const index = game.pending.shift()
  if (skipped) game.pending.splice(3,0,index)
  else game.completed[index] = true
  game.item = card.items[game.pending[0]]
  game.turn++
  game.elapsed = 0
}
export const stages = ['Písmenká', 'Slabiky', 'Krátke slová', 'Dlhšie slová', 'Vety']
export const checkpointSize = 5
export const stage = progress => Math.min(stages.length - 1, Math.floor(progress / checkpointSize))
const random = list => list[Math.floor(Math.random() * list.length)]

export function next(game, progress, skipped = false, fromCheckpoint = false) {
  const previous = game.item
  if (skipped) game.queue.push({...previous, due: game.turn + 3})
  const different = word => word !== previous?.word
  const current = stage(progress)
  const step = progress % checkpointSize
  let level = current
  if (step === 2 && current < stages.length - 1) level++
  if (step === 3 && current > 0) level = Math.floor(Math.random() * current)
  const due = game.queue.findIndex(item =>
    item.due <= game.turn && item.level <= Math.max(current, level) && different(item.word) &&
    (!fromCheckpoint || item.level === current))
  let word
  if (due >= 0) {
    const deferred = game.queue.splice(due, 1)[0]
    level = deferred.level
    word = deferred.word
  } else {
    const available = lessons[level].filter(w => different(w) && !game.queue.some(q => q.word === w))
    const least = Math.min(...available.map(w => game.seen[w] || 0))
    word = random(available.filter(w => (game.seen[w] || 0) === least))
  }
  game.seen[word] = (game.seen[word] || 0) + 1
  const text = level === 1 && Math.random() < .2 ? word[0].toUpperCase() + word.slice(1) : word
  game.item = {level, word, text: checked(text)}
  game.turn++
  game.elapsed = 0
}
