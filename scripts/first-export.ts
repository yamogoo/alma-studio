import {acceptTokens, authoringIndex, blankProject, exportAuthored, openTokenProject, reviewTokens} from '@alma-tokens/compiler/authoring'

const dimension = (id:string, value:unknown) => ({
  action:'token' as const, parent:'sizes', path:id, value,
  info:{id, semanticType:'dimension' as const, layer:'primitive' as const},
})
let project = blankProject(false)
for (const size of [8, 12]) {
  const source = dimension('step', {value:size, unit:'px'})
  const plan = reviewTokens(project, authoringIndex(project).tokens.size ? [source] : [
    {action:'layer', id:'sizes', label:'Sizes'}, source, dimension('inset','{step}'),
  ])
  const saved = JSON.stringify(acceptTokens(project, plan))
  project = openTokenProject(JSON.parse(saved))
  const strict = exportAuthored(project.authoredTokens,'strict').text
  const css = exportAuthored(project.authoredTokens,'css').text
  if (JSON.parse(strict).inset.$value !== '{step}' || !css.includes('--inset: '+size+'px;'))
    throw Error('Unexpected alias or value')
  console.log(strict,css)
}
