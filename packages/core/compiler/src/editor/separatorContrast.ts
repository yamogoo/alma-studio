import { contrastMath } from '@alma-tokens/colors'
import { threshold } from './contrastPolicy'

type Tone = 'darker' | 'lighter'
type Paint = NonNullable<ReturnType<typeof contrastMath.parse>>

type Stop = {name: Tone; ref: string; ink: Paint}

/** Only the compiler can supply further stops, in distance and preference order. */
export function splitSeparatorContrast(
  tones: Record<Tone, Paint>, fills: readonly [Paint, Paint], parents: readonly Paint[],
  authored?: Tone, tiles: readonly Paint[] = [],
  outward?: () => Iterable<Stop>,
) {
  const { over, ratio, rank, compare, perceptual } = contrastMath
  const minimum = threshold('nonText', 'AA')
  const intended = authored ?? 'darker'
  const backgrounds = parents.flatMap(parent => [parent, ...tiles.map(tile => over(tile, parent))])
    .flatMap(background => fills.map(fill => over(fill, background)))
  if (!backgrounds.length || parents.some(p => p.a !== 1)) throw Error('Unresolved Split Button backdrop')
  function evaluate(name: Tone, ink: Paint, ref?: string) {
    const ratios = backgrounds.map(bg => ratio(over(ink, bg), bg))
    return { name, ref, ink, step: name === 'darker' ? 1 : -1, ratios, pass: ratios.every(r => r >= minimum) }
  }
  const choices = (['darker','lighter'] as const).map(name => evaluate(name, tones[name]))
  const original = choices.find(c => c.name === intended)!
  let selected = authored || original.pass ? original :
    choices.filter(c => c.pass)
      .map(c => rank(c, tones[c.name], perceptual(tones[intended]), original.step))
      .sort(compare)[0]?.candidate ?? original
  if (!authored && !selected.pass && outward) {
    for (const stop of outward()) {
      const candidate = evaluate(stop.name, stop.ink, stop.ref)
      choices.push(candidate)
      if (candidate.pass) {
        selected = candidate
        break
      }
    }
  }
  function diagnostic() {
    const worst = (choice: typeof selected) => Math.min(...choice.ratios)
    const best = authored ? selected : choices.reduce((a,b) => worst(b) > worst(a) ? b : a)
    const ratio = worst(best)
    const index = best.ratios.indexOf(ratio)
    const layer = Math.floor(index / 2)
    return {ref:best.ref ?? best.name, minimum:ratio, side:index % 2 ? 'trigger' : 'primary',
      backdrop:Math.floor(layer / (tiles.length + 1)), tile:layer % (tiles.length + 1) - 1,
      background:backgrounds[index],ratios:best.ratios.slice(layer*2,layer*2+2),fills,ink:best.ink}
  }
  return { tone: selected.name, ref:selected.ref, minimum, backgrounds, choices,
    failure: selected.pass ? undefined : diagnostic(),
    status: selected.pass ? 'pass' : authored ? 'authored-failure' : 'no-passing-anchor' }
}
