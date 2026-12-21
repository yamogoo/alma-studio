// These are the only packages the build plugin may render. The import path
// shown to users is the same path used to enumerate the named exports.
export const collections = [
  { label: 'Lucide', value: '@lucide/vue' },
  { label: 'Tabler', value: '@tabler/icons-vue' },
  { label: 'Heroicons · Outline', value: '@heroicons/vue/24/outline' },
  { label: 'Heroicons · Solid', value: '@heroicons/vue/24/solid' },
  { label: 'Heroicons · Mini', value: '@heroicons/vue/20/solid' },
  { label: 'Heroicons · Micro', value: '@heroicons/vue/16/solid' },
] as const;

export function searchKey(name: string) {
  return name.toLowerCase().replace(/[\s_-]+/g, '');
}

export function importStatement(name: string, source: string) {
  return `import { ${name} } from '${source}'`;
}
