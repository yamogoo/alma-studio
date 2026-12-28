import { contrastMath } from '@alma-tokens/colors'
import { threshold } from './contrastPolicy'

type Tone = 'darker' | 'lighter'
type Paint = NonNullable<ReturnType<typeof contrastMath.parse>>

/** Both fixed neighbors are resolved by splitButtonTones. No additional scale
 * steps can be invented at the point of use, even if both neighbors fail. */
export function splitSeparatorContrast(
  tones: Record<Tone, Paint>, fills: readonly [Paint, Paint], parents: readonly Paint[],
  authored?: Tone, tiles: readonly Paint[] = [],
) {
  const { over, ratio, rank, compare, perceptual } = contrastMath
  const minimum = threshold('nonText', 'AA')
  const intended = authored ?? 'darker'
  const backgrounds = parents.flatMap(parent => [parent, ...tiles.map(tile => over(tile, parent))])
    .flatMap(background => fills.map(fill => over(fill, background)))
  if (!backgrounds.length || parents.some(p => p.a !== 1)) throw Error('Unresolved Split Button backdrop')
  const choices = (['darker', 'lighter'] as const).map(name => {
    const ink = tones[name]
    const ratios = backgrounds.map(bg => ratio(over(ink, bg), bg))
    return { name, step: name === 'darker' ? 1 : -1, ratios, pass: ratios.every(r => r >= minimum) }
  })
  const original = choices.find(c => c.name === intended)!
  const selected = authored || original.pass ? original :
    choices.filter(c => c.pass)
      .map(c => rank(c, tones[c.name], perceptual(tones[intended]), original.step))
      .sort(compare)[0]?.candidate ?? original
  return { tone: selected.name, minimum, backgrounds, choices,
    status: selected.pass ? 'pass' : authored ? 'authored-failure' : 'no-passing-anchor' }
}
