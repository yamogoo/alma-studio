import { brandLogos } from './contracts/brandLogos'

export type BrandLogo = keyof typeof brandLogos
export const brandLogoIds = Object.freeze(Object.keys(brandLogos) as BrandLogo[])

// Keep the package's stable IDs in saved designs and use the official names in the UI.
const titles: Record<string, string> = {
  aws: 'AWS', bunjs: 'Bun', chatgpt: 'ChatGPT', css3: 'CSS3', gimini: 'Gemini',
  github: 'GitHub', githubActions: 'GitHub Actions', gitlab: 'GitLab', googleCloud: 'Google Cloud',
  html5: 'HTML5', intelliJIDEA: 'IntelliJ IDEA', javascript: 'JavaScript', jetbrains: 'JetBrains',
  linkedin: 'LinkedIn', materialDesign: 'Material Design', nextjs: 'Next.js', nodejs: 'Node.js',
  npm: 'npm', openai: 'OpenAI', paypal: 'PayPal', pnpm: 'pnpm', protopie: 'ProtoPie',
  sveltie: 'Svelte', tailwind: 'Tailwind CSS', typescript: 'TypeScript', vscode: 'VS Code',
  webstorm: 'WebStorm', youtube: 'YouTube',
}

export function brandTitle(logo: BrandLogo) {
  const [company] = logo.split('_')
  return titles[company] ?? company[0].toUpperCase() + company.slice(1)
}
