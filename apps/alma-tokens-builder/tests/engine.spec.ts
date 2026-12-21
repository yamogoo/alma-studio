import { describe, expect, it } from 'vitest';
import { services } from '../src/theme/editor/engine/services';
import { generateColors, generateFoundations } from '../src/theme/editor/domain';
import { validateDocument } from '../src/theme/editor/dtcg/validator';

describe('Browser token engine', () => {
  it('builds the editor snapshot and diagnostics from the same serialized input', () => {
    const { config } = services.initialize({});
    const input = JSON.parse(JSON.stringify({ config, appearance: 'light' }));
    const result = services.build(input);
    expect(result.generated.foundations).toEqual(generateFoundations(config.foundations));
    expect(result.generated.colors).toEqual(generateColors(config.colors));
    expect(result.generated.typography.length).toBeGreaterThan(0);
    expect(result.generated.components.length).toBeGreaterThan(0);
    expect(result.contrast.length).toBeGreaterThan(0);
    expect(
      result.validationErrors.every((check) => check.status === 'fail' || check.status === 'unchecked'),
    ).toBe(true);
    expect(() => services.build({ config, appearance: 'missing' })).toThrow('Unknown preview appearance');
  }, 20000);

  it('starts Alma Light with matching sidebar, panel and card backgrounds and borders', () => {
    const { config } = services.initialize({});
    const aliases = new Map(config.themes.aliases.map(alias => [alias.id, alias]));
    for (const owner of ['sidebar/mode/default', 'panel']) {
      for (const channel of ['background', 'border']) {
        expect(aliases.get(`${owner}/${channel}`)?.light).toBe('neutral/50');
      }
    }
    for (const [intent, treatment, fill, text] of [
      ['neutral', 'subtle', 'neutral/50', 'neutral/900'],
      ['neutral', 'solid', 'neutral/600', 'neutral/50'],
      ['accent', 'subtle', 'neutral/50', 'accent/900'],
      ['accent', 'solid', 'accent/600', 'accent/50'],
      ['info', 'subtle', 'info/100', 'info/900'],
      ['info', 'solid', 'info/600', 'info/50'],
    ]) {
      const path = `card/intent/${intent}/treatment/${treatment}`;
      expect(['background', 'foreground', 'border'].map(channel => aliases.get(`${path}/${channel}`)?.light), path)
        .toEqual([fill, text, fill]);
    }
    expect(aliases.get('panel/border')?.dark).toBe('neutral/600');
    const edited = services.edit({config, edit:{kind:'contrast', field:'layoutBorderContrast', value:1}});
    expect(edited.themes.aliases.find(alias => alias.id === 'panel/border')?.light).toBe('neutral/100');
  });

  it('updates only former automatic light backgrounds in saved Alma projects', () => {
    const { config } = services.initialize({});
    config.systemPresetId = 'custom';
    const old = {
      'canvas/background': 'neutral/50',
      'page/background': 'neutral/50',
      'view/primary/background': 'theme/default/archetypes/canvas/background',
      'view/secondary/background': 'theme/default/archetypes/sidebar/mode/default/background',
    };
    const backgrounds = (project: typeof config) =>
      Object.keys(old).map(id => project.themes.aliases.find(alias => alias.id === id)!);
    const rows = backgrounds(config);
    const dark = rows.map(row => row.dark);
    rows.forEach((row, index) => { row.light = Object.values(old)[index]; });
    const restore = () => services.initialize({ draft: { config, version: 2 } });
    const restored = restore();
    expect(restored.migrated).toBe(true);
    expect(backgrounds(restored.config).map(row => row.light)).toEqual(['neutral/0', 'neutral/0', 'neutral/25', 'neutral/25']);
    expect(backgrounds(restored.config).map(row => row.dark)).toEqual(dark);
    expect(services.initialize({ draft: { config: restored.config, version: 2 } }).migrated).toBe(false);

    rows[0].lightOrigin = 'user';
    rows[1].light = 'neutral/100';
    config.colors.steps = config.colors.steps.filter(step => step !== 25);
    expect(backgrounds(restore().config).map(row => row.light)).toEqual([
      'neutral/50', 'neutral/100', old['view/primary/background'], old['view/secondary/background'],
    ]);
  });

  it('applies presets, preserves local draft values and isolates projects', () => {
    const { config } = services.initialize({});
    const next = services.edit({ config, edit: { kind: 'preset', id: 'modern-ide' } });
    expect(next.foundations.profile).toBe('desktop-modern-ide');
    next.colors.sources[0].hex = '#223344';
    const restored = services.initialize({ draft: { config: next, version: 2 } });
    expect(restored.config.colors.sources[0].hex).toBe('#223344');
    expect(services.initialize({}).config.systemPresetId).toBe('alma-default');
    expect(services.md3({ sourceColor: '#112233' }).schemes.dark.primary).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it('produces a schema-valid resolved DTCG download and rejects invalid baselines', async () => {
    const { config } = services.initialize({});
    const input = { config, figma: false, contrast: false, excludedFacets: {}, prefix: 'alma', context: {} };
    const summary = services.inspect(input);
    expect(summary.total).toBeGreaterThan(0);
    const data = await services.download({ ...input, mode: 'resolved', context: summary.context });
    expect(typeof data).toBe('string');
    expect(validateDocument(JSON.parse(data as string)).filter((d) => d.severity === 'error')).toEqual([]);
    expect(() => services.baseline({ document: { bad: { $type: 'color', $value: 123 } } })).toThrow();
  }, 60000);
});
