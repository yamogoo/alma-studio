import {expect,it} from 'vitest'
import {buttonIntents,initialize,readRegistry} from '../src'
import {componentSheets} from '../src/editor/dtcg/recipeCss'

it('projects the resting fill onto the current Button axes in preview and export',()=>{
  const {config}=initialize({})
  const registry=readRegistry(config)
  const intent=buttonIntents(config).defaultName
  const selector='.alma-split-button__main[data-intent="'+intent+'"][data-treatment="solid"]+.alma-split-button__separator'
  const styles=(target:'preview'|'export')=>componentSheets(registry,{prefix:'alma'},undefined,target).find(s=>s.id==='Button')!.css
  const css=styles('preview')
  expect(css.includes(selector)).toBe(true)
  expect(styles('export').includes(selector)).toBe(true)
  const bindings=css.split(selector).slice(1).map(t=>t.slice(t.indexOf('{'),t.indexOf('}')))
  expect(bindings.length).toBeGreaterThanOrEqual(2)
  for (const body of bindings) {
    expect(body).toMatch(/--alma-split-button-darker:var\(--alma-color-role-/)
    expect(body).toMatch(/--alma-split-button-lighter:var\(--alma-color-role-/)
  }
},90000)
