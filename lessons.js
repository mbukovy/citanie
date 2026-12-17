const letters = 'a á e é i í o ó m s v'
const source = [
  `${letters} ${letters.toUpperCase()}`.split(' '),
  'ma má mi mí mo mó me mé sa sá si sí so só se sé va vá vi ví vo vó ve vé'.split(' '),
  'má mám som sám sama sami asi osa'.split(' '),
  'mama mami misa mimo osem máva visí sivá sivé samé Ema Eva Iva Ivo Samo Sima Sisa máme visíme Samovi Ivovi'.split(' '),
  ['Mama máva.', 'Ema máva.', 'Samo máva mame.', 'Ivo máva Eve.', 'Máme osem mís.',
    'Sme sami?', 'Mama má osem mís.', 'Eva máva Ivovi.']
]

export function checked(text) {
  const clean = text.normalize('NFC')
  if (!clean || /[^aáeéiíoómsvAÁEÉIÍOÓMSV .,!?]/u.test(clean)) throw Error(`Neplatné zadanie: ${text}`)
  return clean
}

export const lessons = source.map(list => list.map(checked))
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
