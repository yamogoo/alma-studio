import type {AlmaPlatformProfile as Platform} from '@alma-tokens/foundations'
import {foundationPlatform} from './sizingMigration'
import type {ThemeBuilderConfig} from './domain'

export function modulePlatform(config:Pick<ThemeBuilderConfig,'platform'|'foundations'>):Platform {
  if (config.platform.enabled===false) return foundationPlatform(config.foundations.profile)
  return config.platform.context?.name ?? foundationPlatform(config.foundations.profile)
}
