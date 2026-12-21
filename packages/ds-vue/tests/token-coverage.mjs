import { componentStyles } from '../scripts/componentStyles.mjs'

const { stats, gaps } = componentStyles()
console.log({ ...stats, gaps: gaps.length })
if (gaps.length) {
  for (const { file, selector, prop, value } of gaps) console.error(file, selector, prop, value)
  process.exitCode = 1
}
