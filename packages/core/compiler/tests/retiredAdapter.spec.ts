import {expect,it} from 'vitest'
import {initialize} from '../src'
import {applyFrameworkPreset,frameworkOptionsByPlatform} from '../src/editor/domain'

it('retains the saved web adapter and authored values on current Core without enabling a starter',()=>{
  const config=initialize({}).config
  Object.assign(config.platform,{target:'web',adapter:'shadcn',starter:'shadcn'})
  config.typography.sansFont='Geist'
  config.themes.aliases[0].label='My background'
  const snapshot=structuredClone(config)
  const {config:restored}=initialize({draft:{version:2,config}})
  expect(restored.platform).toEqual(snapshot.platform)
  expect(restored.themes.aliases).toEqual(snapshot.themes.aliases)
  expect(restored.typography.sansFont).toBe(snapshot.typography.sansFont)
  expect(config).toEqual(snapshot)
  expect(frameworkOptionsByPlatform.web).toEqual(['alma'])
  expect(()=>applyFrameworkPreset(config,'web','shadcn')).toThrow(/retired/i)
  expect(config).toEqual(snapshot)
},60000)
