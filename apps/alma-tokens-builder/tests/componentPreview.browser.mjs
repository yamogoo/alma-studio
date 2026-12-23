import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';

const server = process.env.BUILDER_URL ? null : await preview({ preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1536, height: 960 } });
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const button = name => page.getByRole('button', { name, exact: true });
const panel = page.locator('.component-preview');
const tab = name => panel.getByRole('tab', { name, exact: true }).click();
const shot = async name => {
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/' + name + '.png', animations: 'disabled' });
};
const choose = async (axis, value) => {
  await page.getByLabel('Button ' + axis, { exact: true }).first().locator('[data-part=trigger]').click();
  await page.getByRole('listbox', { name: 'Button ' + axis, exact: true }).getByRole('option', { name: value, exact: true }).click();
};
const padding = button => button.evaluate(el => {
  const s = getComputedStyle(el);
  return [s.paddingInlineStart, s.paddingInlineEnd, s.paddingBlockStart, s.height];
});

try {
  await page.goto(process.env.BUILDER_URL ?? server.resolvedUrls.local[0]);
  assert.equal(await button('Components').count(), 0);
  await button('Editor / UI Kit').click();
  const picker = page.getByRole('combobox', { name: 'UI Kit component', exact: true });
  const kitHeading = name => page.getByRole('heading', { name: 'UI Kit / ' + name, exact: true });
  await kitHeading('Button').waitFor();
  assert.equal(await page.locator('.editor-header').count(), 0);
  assert.equal(await picker.inputValue(), 'Button');
  const metrics = element => element.evaluate(node => {
    const style = getComputedStyle(node);
    return [style.height, style.fontSize, style.lineHeight, style.borderRadius];
  });
  const backgroundPicker = page.locator('.workbench-toolbar [aria-label="Specimen background"][data-part=trigger]');
  const setBackground = async value => {
    await backgroundPicker.click();
    await page.getByRole('listbox', { name: 'Specimen background' }).getByRole('option', { name: value, exact: true }).click();
  };
  const paint = locator => locator.evaluate(el => {
    const style = getComputedStyle(el);
    return [style.backgroundImage, style.backgroundColor];
  });
  const stage = page.locator('.workbench-stage');
  const compact = await metrics(page.locator('.workbench-catalog [aria-current=page]'));
  assert.deepEqual(compact, ['24px', '11px', '16px', '8px']);
  for (const control of [
    page.locator('.workspace-header .workspace-search-trigger'),
    page.locator('.workspace-sidebar__section').first(),
    button('UI Kit'),
    page.locator('[data-part=trigger][aria-label="Editor density"]'),
    page.locator('.workbench-toolbar [aria-label="Specimen zoom"][data-part=trigger]'),
    backgroundPicker,
    button('Reset specimen'),
    page.getByRole('tab', { name: 'Setup', exact: true }).first(),
    panel.getByRole('tab', { name: 'Recipe color', exact: true }),
  ]) assert.deepEqual(await metrics(control), compact, control.toString());
  const setTheme = async name => {
    await page.locator('[data-part=trigger][aria-label="Editor theme"]').first().click();
    await page.getByRole('option', { name, exact: true }).click();
    await stage.and(page.locator(`[data-theme="${name.toLowerCase()}"]`)).waitFor();
    await page.waitForFunction(() => !document.documentElement.hasAttribute('data-workspace-theme-change'));
  };
  // Wait for the generated theme to replace the initial fallback colors.
  await page.waitForFunction(() => document.querySelector('.workbench-stage').style.backgroundColor.startsWith('var('));
  const lightChecker = await paint(stage);
  assert.match(lightChecker[0], /repeating-conic-gradient/);
  await setTheme('Dark');
  const darkChecker = await paint(stage);
  assert.match(darkChecker[0], /repeating-conic-gradient/);
  assert.notEqual(darkChecker[0], lightChecker[0]);
  assert.notEqual(darkChecker[1], lightChecker[1]);
  await setTheme('Light');
  assert.deepEqual(await paint(stage), lightChecker);
  await setBackground('Default');
  const shellView = () => paint(page.locator('.editor-page'));
  assert.deepEqual(await paint(stage), await shellView());
  assert.notEqual((await paint(stage))[1], 'rgb(255, 255, 255)');
  for (const plane of ['Page', 'View', 'Canvas', 'Card', 'Panel']) {
    await setBackground(plane);
    assert.equal((await paint(stage))[0], 'none');
  }
  const panelPaint = await paint(stage);
  await setBackground('Sidebar');
  await stage.and(page.locator('[data-background=sidebar]')).waitFor();
  const sidebarPaint = await paint(stage);
  const setDensity = async value => {
    await page.locator('[data-part=trigger][aria-label="Editor density"]').click();
    await page.getByRole('listbox', { name: 'Editor density' }).getByRole('option', { name: value, exact: true }).click();
  };
  await setDensity('Compact');
  await choose('Size', 'lg');
  await choose('RadiusStrategy', 'full');
  await choose('InsetInlineStart', 'default');
  await choose('InsetInlineEnd', 'default');
  const compactButton = page.locator('.workbench-stage .resolved-button');
  const statePreview = page.locator('.workbench-stage .component-specimen');
  const stateMenu = page.locator('.workbench-inspector [data-part=trigger][aria-label="Specimen state"]');
  await stateMenu.click();
  const states = page.getByRole('listbox', { name: 'Specimen state', exact: true });
  await states.waitFor();
  assert.equal(await states.getByRole('option', { name: 'Natural' }).count(), 0);
  await states.getByRole('option', { name: 'disabled', exact: true }).click();
  await statePreview.and(page.locator('[data-state=disabled]')).waitFor();
  await stateMenu.click();
  await states.getByRole('option', { name: 'default', exact: true }).click();
  await compactButton.hover();
  await statePreview.and(page.locator('[data-state=hover]')).waitFor();
  await page.mouse.move(0, 0);
  await statePreview.and(page.locator('[data-state=default]')).waitFor();
  const centerY = async locator => {
    const box = await locator.boundingBox();
    assert.ok(box && box.height > 0);
    return box.y + box.height / 2;
  };
  const buttonCenter = await centerY(compactButton);
  for (const slot of ['leading', 'trailing']) {
    const iconCenter = await centerY(compactButton.locator(`[data-slot="${slot}"] svg`));
    assert.ok(Math.abs(iconCenter - buttonCenter) <= 0.5, `${slot} icon offset by ${iconCenter - buttonCenter}px`);
  }
  await button('Reset specimen').click();
  await setDensity('Default');
  assert.match((await paint(stage))[0], /repeating-conic-gradient/);
  await setBackground('Panel');
  const iconTrigger = page.locator('[data-part=trigger][aria-label="Specimen iconSize"]');
  const iconMenu = page.getByRole('listbox', { name: 'Specimen iconSize', exact: true });
  const iconWidth = () => page.locator('.component-specimen .resolved-button .resolved-icon svg').first()
    .evaluate(el => getComputedStyle(el).width);
  const inheritedWidth = await iconWidth();
  await iconTrigger.click();
  await iconMenu.waitFor();
  assert.deepEqual((await iconMenu.getByRole('option').allTextContents()).slice(0, 4), ['Inherit', 'sm', 'md', 'lg']);
  assert.equal(await iconMenu.locator('.alma-separator + [role=option]').first().textContent(), 'sizing/1 · 4px');
  await iconMenu.getByRole('option', { name: 'sizing/5 · 24px', exact: true }).click();
  assert.equal(await iconWidth(), '24px');
  await iconTrigger.click();
  await iconMenu.getByRole('option', { name: 'Fixed · 20px', exact: true }).click();
  assert.equal(await iconWidth(), '20px');
  await iconTrigger.click();
  await iconMenu.getByRole('option', { name: 'Inherit', exact: true }).click();
  assert.equal(await iconWidth(), inheritedWidth);
  await picker.fill('Separator');
  await page.getByRole('option', { name: 'Separator', exact: true }).click();
  const inspector = page.locator('.workbench-inspector');
  assert.deepEqual(await inspector.getByRole('tab').allTextContents(), ['Properties', 'Content']);
  const previewExample = page.frameLocator('.workbench-demo-frame');
  const line = previewExample.locator('.alma-separator');
  const chooseProperty = async (label, option) => {
    await inspector.locator('[data-part=trigger][aria-label="' + label + '"]').click();
    await page.getByRole('listbox', { name: label, exact: true }).getByRole('option', { name: option, exact: true }).click();
  };
  const lineColor = () => line.evaluate(el => getComputedStyle(el).backgroundColor);
  const initialColor = await lineColor();
  const exampleRoot = previewExample.locator('html');
  assert.deepEqual(await paint(exampleRoot), panelPaint);
  await setBackground('Default');
  await exampleRoot.and(previewExample.locator('[data-background=default]')).waitFor();
  assert.deepEqual(await paint(exampleRoot), await shellView());
  await setBackground('Sidebar');
  await exampleRoot.and(previewExample.locator('[data-background=sidebar]')).waitFor();
  assert.deepEqual(await paint(exampleRoot), sidebarPaint);
  await setBackground('Checker');
  assert.match((await paint(exampleRoot))[0], /repeating-conic-gradient/);
  await chooseProperty('Separator Intent', 'accent');
  await previewExample.locator('.alma-separator[data-intent=accent]').waitFor();
  assert.notEqual(await lineColor(), initialColor);
  await chooseProperty('Separator Orientation', 'vertical');
  await previewExample.locator('.alma-separator[aria-orientation=vertical]').waitFor();
  const vertical = await line.boundingBox();
  assert.ok(vertical.height > vertical.width && vertical.width > 0);
  await button('Reset specimen').click();
  await previewExample.locator('.alma-separator[aria-orientation=horizontal]:not([data-intent])').waitFor();
  assert.equal(await lineColor(), initialColor);
  await page.locator('[data-catalog-id=segmentedControl]').click();
  const segments = previewExample.getByRole('radiogroup', { name: 'Export format' });
  const option = name => segments.getByRole('radio', { name, exact: true });
  await chooseProperty('Segmented Control Size', 'sm');
  await chooseProperty('Segmented Control Intent', 'accent');
  await chooseProperty('Segmented Control Orientation', 'vertical');
  await chooseProperty('Segmented Control WidthStrategy', 'fill');
  await page.locator('.workbench-toolbar [aria-label="Specimen zoom"][data-part=trigger]').click();
  await page.getByRole('listbox', { name: 'Specimen zoom' }).getByRole('option', { name: '150%' }).click();
  await option('CSS').focus();
  await page.keyboard.press('ArrowDown');
  await segments.locator('[data-state=checked][data-value=json]').waitFor();
  const aligned = () => segments.evaluate(async root => {
    const indicator = root.querySelector('.alma-segmented-control__indicator');
    await Promise.allSettled(indicator.getAnimations().map(animation => animation.finished));
    const a = indicator.getBoundingClientRect();
    const b = root.querySelector('[data-part=item][data-state=checked]').getBoundingClientRect();
    return ['x', 'y', 'width', 'height'].every(key => Math.abs(a[key] - b[key]) < 1);
  });
  assert.ok(await aligned(), 'Selection must align at 150% zoom');
  await chooseProperty('Specimen state', 'Disabled');
  await segments.locator('[data-part=item][data-disabled]').first().waitFor();
  assert.ok(await option('JSON').isDisabled());
  await chooseProperty('Specimen state', 'Default');
  await inspector.getByRole('tab', { name: 'Content' }).click();
  await inspector.getByRole('button', { name: 'Add segment' }).click();
  await inspector.getByRole('textbox', { name: 'Segment 4 label' }).fill('SVG');
  await chooseProperty('Segment 4 icon', 'Check');
  await segments.locator('[data-part=item]').filter({ hasText: 'SVG' }).locator('svg').waitFor();
  await segments.getByText('SVG', { exact: true }).click();
  assert.ok(await option('SVG').isChecked());
  await inspector.getByRole('button', { name: 'Remove segment 4' }).click();
  await segments.locator('[data-state=checked][data-value=css]').waitFor();
  assert.equal(await option('SVG').count(), 0);
  await button('Reset specimen').click();
  await inspector.getByRole('tab', { name: 'Properties' }).click();
  await picker.fill('Split Button');
  await page.getByRole('option', { name: 'Split Button', exact: true }).click();
  const split = page.frameLocator('.workbench-demo-frame').locator('.alma-split-button');
  const clickExport = async label => {
    await split.getByRole('button', { name: label, exact: true }).click();
    assert.equal(await previewExample.locator('output').count(), 0, 'The primary action must not repeat its label below SplitButton');
  };
  await clickExport('Export CSS');
  await split.getByRole('button', { name: 'Options for Export' }).click();
  await previewExample.getByRole('menuitem', { name: 'Export JSON' }).click();
  await clickExport('Export JSON');
  const checkTone = async (tone, step) => {
    const divider = split.locator('[role=separator][data-tone=' + tone + ']');
    await divider.waitFor();
    const matches = await divider.evaluate((el, step) => {
      const style = getComputedStyle(el);
      const expected = el.ownerDocument.createElement('span');
      expected.style.color = 'var(--alma-color-role-action-' + step + ')';
      el.append(expected);
      const match = style.backgroundColor === getComputedStyle(expected).color;
      expected.remove();
      return match;
    }, step);
    assert.ok(matches, tone + ' separator should use action/' + step);
  };
  // The editor project's action/200 fill sits between 100 and 300.
  await checkTone('darker', 300);
  await chooseProperty('Split Button SeparatorTone', 'lighter');
  await checkTone('lighter', 100);
  const splitLevels = () => split.locator('button').evaluateAll(buttons =>
    buttons.map(button => button.dataset.buttonProminence));
  assert.deepEqual(await splitLevels(), ['low', 'low']);
  for (const level of ['medium', 'high', 'low']) {
    await chooseProperty('Split Button Prominence', level);
    await split.locator('button[data-button-prominence=' + level + ']').nth(1).waitFor();
    assert.deepEqual(await splitLevels(), [level, level]);
  }
  await checkTone('lighter', 100);
  await chooseProperty('Specimen state', 'Disabled');
  await split.locator('button:disabled').first().waitFor();
  await chooseProperty('Specimen state', 'Default');
  await split.locator('button:enabled').first().waitFor();
  await button('Reset specimen').click();
  await checkTone('darker', 300);
  await picker.fill('Input');
  await page.getByRole('option', { name: 'Input', exact: true }).click();
  const field = page.locator('.workbench-stage .resolved-input');
  const background = panel.getByRole('button', { name: 'Input default Background', exact: true });
  const surfaceColor = () => field.evaluate(el => getComputedStyle(el).backgroundColor);
  await background.waitFor();
  await page.locator('.pending').waitFor({ state: 'hidden' });
  const initial = await surfaceColor();
  await tab('Recipe geometry');
  await panel.getByRole('button', { name: 'Change Padding Block token', exact: true }).getByText('spacing / 4').waitFor();
  const inputPadding = panel.getByRole('spinbutton', { name: 'Padding Block in pixels', exact: true });
  assert.equal(await inputPadding.inputValue() + 'px', await field.evaluate(el => getComputedStyle(el).paddingBlockStart));
  await tab('Recipe color');
  const initialRef = await background.getAttribute('data-recipe-token');
  const trigger = inspector.locator('[data-part=trigger][aria-label="Input Treatment"]');
  assert.equal((await trigger.boundingBox()).height, 24);
  assert.equal(await trigger.evaluate(el => getComputedStyle(el).borderRadius), '8px');
  const fills = new Set([initial]);
  for (const treatment of ['subtle', 'transparent', 'solid']) {
    await chooseProperty('Input Treatment', treatment);
    await field.and(page.locator('[data-treatment=' + treatment + ']')).waitFor();
    fills.add(await surfaceColor());
  }
  assert.equal(fills.size, 3);
  await background.click();
  const source = 'danger / solid / low / default / background';
  const dialog = page.getByRole('dialog', { name: 'Input default Background' });
  await dialog.getByRole('button', { name: 'intent danger' }).click();
  assert.equal(await dialog.getByRole('button', { name: 'treatment solid' }).getAttribute('aria-pressed'), 'true');
  assert.equal(await dialog.getByRole('button', { name: 'state default' }).getAttribute('aria-pressed'), 'true');
  await dialog.getByRole('combobox', { name: 'Input default Background source' }).fill('danger background default low solid');
  await dialog.getByRole('option', { name: source, exact: true }).locator('.alma-swatch').waitFor();
  await page.getByRole('option', { name: source, exact: true }).click();
  await dialog.getByRole('button', { name: 'Apply token' }).click();
  const resetColor = button('Reset Input default Background');
  await resetColor.waitFor();
  const waitForColor = async changed => page.waitForFunction(({ initial, changed }) => {
    const input = document.querySelector('.workbench-stage .resolved-input');
    return input && (getComputedStyle(input).backgroundColor !== initial) === changed;
  }, { initial, changed });
  await waitForColor(true);
  assert.match(await background.getAttribute('data-recipe-token'), /intent\/danger/);
  await resetColor.click();
  await waitForColor(false);
  assert.equal(await background.getAttribute('data-recipe-token'), initialRef);
  await picker.fill('Text Input');
  await page.getByRole('option', { name: 'Text Input', exact: true }).click();
  await kitHeading('Text Input').waitFor();
  await button('Product DS').click();
  await button('UI Kit').click();
  await kitHeading('Text Input').waitFor();
  await button('Product DS').click();
  assert.equal(await button('Core DS').count(), 0);
  const frame = page.frameLocator('iframe.system-preview-frame');
  await frame.locator('.product-canvas').waitFor();
  await page.locator('.pending').waitFor({ state: 'hidden' });
  const platform = page.locator('[data-part=trigger][aria-label="Editor platform"]');
  for (const [name, size] of [['Mobile', 44], ['Web', 44], ['Desktop', 32], ['HMI', 56]]) {
    await platform.click();
    await page.getByRole('option', { name, exact: true }).click();
    const root = frame.locator(`html[data-platform="${name.toLowerCase()}"]`);
    assert.equal(await root.evaluate(el =>
      getComputedStyle(el).getPropertyValue('--alma-platform-interaction-mintargetsize').trim()), size + 'px');
  }
  const smallButton = frame.locator('article[data-selected=true] button[data-button-intent=accent].alma-button--sm').first();
  const [start, end, block, heightBefore] = await padding(smallButton);
  assert.equal(start, block);
  assert.equal(end, block);
  await page.locator('[data-axis=insetInlineEnd] select').selectOption({ label: 'default' });
  await smallButton.and(frame.locator('[data-button-inset-end=default]')).waitFor();
  const inline = await smallButton.evaluate(el =>
    getComputedStyle(el).getPropertyValue('--alma-sizing-archetype-control-sm-paddinginline').trim());
  assert.notEqual(inline, block);
  assert.deepEqual(await padding(smallButton), [block, inline, block, heightBefore]);
  assert.deepEqual(await smallButton.evaluate(el => {
    const dir = el.dir;
    el.dir = 'rtl';
    const { paddingLeft, paddingRight } = getComputedStyle(el);
    el.dir = dir;
    return [paddingLeft, paddingRight];
  }), [inline, block]);
  await smallButton.click();
  await button('Select set').waitFor();
  await shot('component-selected');
  await button('Open Button in UI Kit').click();
  await kitHeading('Button').waitFor();
  const specimen = page.locator('.resolved-button.alma-button--sm');
  await specimen.waitFor();
  assert.deepEqual(await padding(specimen), [block, inline, block, heightBefore]);
  await choose('RadiusStrategy', 'system');
  const systemRadius = await specimen.evaluate(el => getComputedStyle(el).borderRadius);
  await choose('RadiusStrategy', 'harmonic');
  await page.locator('.component-specimen > .resolved-button[data-radius-strategy=harmonic]').waitFor();
  assert.equal(await page.locator('.component-specimen [aria-label="Parent control"]').count(), 0);
  assert.equal(await specimen.evaluate(el => getComputedStyle(el).borderRadius), systemRadius);
  await choose('RadiusStrategy', 'system');
  await choose('InsetInlineStart', 'default');
  assert.deepEqual(await padding(specimen), [inline, inline, block, heightBefore]);
  await choose('InsetInlineEnd', 'insetVertical');
  assert.deepEqual(await padding(specimen), [inline, block, block, heightBefore]);
  assert.equal(await button('UI Kit').getAttribute('aria-pressed'), 'true');
  assert.match(await platform.innerText(), /\bhmi\b/i);
  const current = page.locator('[data-catalog-id=button][aria-current=page]');
  await current.waitFor();
  assert.ok(await current.evaluate(el => {
    const { x, y, width, height } = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(x + width / 2, y + height / 2));
  }), 'The selected component is visible in the catalog');
  await panel.waitFor();
  await tab('Theme');
  await shot('component-theme');
  const rows = panel.locator('[data-state-row]');
  await rows.nth(5).waitFor();
  assert.equal(await rows.count(), 6);
  await page.locator('.resolved-button').first().hover();
  await panel.locator('[data-state-row=hover][aria-current=true]').waitFor();
  await choose('Treatment', 'subtle');
  await panel.locator('[data-workspace-token*="/treatment/subtle/"]').first().waitFor();
  await tab('State pattern');
  await panel.getByText('Interactive state pattern · Subtle', { exact: true }).waitFor();
  await shot('component-pattern');
  await tab('Recipe geometry');
  const height = panel.getByRole('button', { name: 'Open Height source', exact: true });
  await choose('Size', 'sm');
  await height.and(page.locator('[data-linked-token$="/size/sm/height"]')).waitFor();
  const heightValue = panel.getByRole('spinbutton', { name: 'Height in pixels', exact: true });
  const small = await heightValue.inputValue();
  await choose('Size', 'lg');
  await height.and(page.locator('[data-linked-token$="/size/lg/height"]')).waitFor();
  assert.notEqual(await heightValue.inputValue(), small);
  assert.equal(await panel.locator('[data-linked-token] > svg').count(), 0);
  await shot('component-geometry');
  const gap = button('Change Gap token');
  const pixels = panel.getByRole('spinbutton', { name: 'Gap in pixels' });
  const originalGap = await pixels.inputValue();
  const waitGap = value => page.waitForFunction(value => {
    const specimen = document.querySelector('.workbench-stage .resolved-button');
    return specimen && getComputedStyle(specimen).columnGap === value + 'px';
  }, value);
  await pixels.fill('17.5');
  await pixels.press('Enter');
  await waitGap('17.5');
  await pixels.fill('20');
  await pixels.press('Escape');
  assert.equal(await pixels.inputValue(), '17.5');
  await choose('Size', 'sm');
  await panel.locator('[data-linked-token$="/size/sm/gap"]').waitFor();
  assert.notEqual(await pixels.inputValue(), '17.5');
  await choose('Size', 'lg');
  await waitGap('17.5');
  await button('Reset Gap').click();
  await waitGap(originalGap);
  await pixels.fill('0');
  await pixels.press('Tab');
  await waitGap('0');
  await gap.click();
  const geometry = page.getByRole('dialog', { name: 'Button · Gap' });
  await geometry.getByRole('button', { name: 'size sm' }).click();
  await geometry.getByRole('button', { name: 'Apply token' }).click();
  await panel.locator('[data-linked-token$="/size/sm/gap"]').waitFor();
  assert.notEqual(await pixels.inputValue(), originalGap);
  await gap.click();
  await geometry.getByRole('button', { name: 'Reset to inherited' }).click();
  await panel.locator('[data-linked-token$="/size/lg/gap"]').waitFor();
  assert.equal(await pixels.inputValue(), originalGap);
  await waitGap(originalGap);
  const startingUrl = page.url();
  const previousHeight = await heightValue.inputValue();
  await height.click();
  const sourcePanel = panel.getByRole('region', { name: 'Geometry · Control' });
  const sharedHeight = sourcePanel.locator('[data-geometry-cell$="/size/lg/height"][aria-current=true]');
  await sharedHeight.waitFor();
  await page.waitForFunction(() => {
    const track = document.querySelector('.geometry-track');
    return track && Math.abs(track.scrollLeft - track.clientWidth) < 1;
  });
  await kitHeading('Button').waitFor();
  assert.equal(page.url(), startingUrl);
  await sharedHeight.locator('.inspector-reference').click();
  const larger = page.locator('[data-reference-path="sizing/9"]');
  await larger.click();
  const waitForHeight = value => page.waitForFunction(value =>
    getComputedStyle(document.querySelector('.workbench-stage .resolved-button')).height === value + 'px', value);
  await waitForHeight('56');
  await sharedHeight.locator('.inspector-reset').click();
  await waitForHeight(previousHeight);
  await button('Back to Button').click();
  await sourcePanel.waitFor({ state: 'detached' });
  assert.equal(await heightValue.inputValue(), previousHeight);
  await button('Open Stroke Width source').click();
  await panel.getByRole('heading', { name: 'Foundations · Stroke Width' }).waitFor();
  await page.keyboard.press('Escape');
  await panel.locator('.geometry-source').waitFor({ state: 'detached' });
  assert.equal(page.url(), startingUrl);
  await page.locator('[data-catalog-id=button][aria-current=page]').waitFor();
  await tab('Code');
  await panel.getByText('components/actions/button/Button.vue', { exact: true }).waitFor();
  await tab('Theme');
  await page.locator('[data-catalog-id=field]').first().click();
  await panel.locator('[data-linked-token="theme/default/archetypes/text/primary/foreground"]').waitFor();
  assert.equal(await rows.count(), 0);
  await tab('Geometry');
  await panel.locator('[data-linked-token="spacing/6"]').waitFor();
  assert.equal(await panel.locator('[data-linked-token] > svg').count(), 0);
  await shot('component-field');
  await tab('Theme');
  await page.locator('[data-catalog-id=button]').first().click();
  await tab('Theme');
  await panel.locator('.surface-link').click();
  await page.getByRole('heading', { name: 'Themes', exact: true }).waitFor();
  await page.locator('[data-workspace-token*="/treatment/subtle/"]').first().waitFor();
  await page.getByText('Global Settings', { exact: true }).first().click();
  const steppers = page.locator('.surface-global-settings .alma-input-stepper');
  await steppers.first().waitFor();
  assert.ok(await steppers.evaluateAll(controls => controls.every(control => {
    const field = control.closest('.alma-input').getBoundingClientRect();
    const buttons = control.querySelectorAll('button');
    return buttons.length === 2 && [...buttons].every(button => {
      const bounds = button.getBoundingClientRect();
      const icon = button.querySelector('svg').getBoundingClientRect();
      return bounds.top >= field.top && bounds.bottom <= field.bottom &&
        icon.height > 0 && icon.top >= bounds.top && icon.bottom <= bounds.bottom;
    });
  })), 'Number step buttons and glyphs fit inside compact inputs');
  // A component is an Editor destination, including when opened from other sections.
  await page.keyboard.press('Control+k');
  const search = page.locator('.workspace-command-palette input');
  await search.fill('UIKit Button');
  await search.press('Enter');
  await current.waitFor();
  assert.equal(await button('Editor').getAttribute('aria-current'), 'page');
  assert.equal(await button('UI Kit').getAttribute('aria-pressed'), 'true');
  await current.press('ArrowDown');
  await page.locator('[data-catalog-id=buttonGroup][aria-current=page]').waitFor();
  await page.locator('[data-catalog-id=buttonGroup][aria-current=page]').press('ArrowUp');
  await current.waitFor();
  await button('All components').click();
  const filter = page.getByLabel('Search editor', { exact: true });
  await filter.fill('button');
  const tile = frame.locator('.component-preview-tile[data-component-id=button]');
  await tile.waitFor();
  await shot('kit-overview');
  await tile.getByRole('button', { name: 'Open Button', exact: true }).press('Enter');
  await current.waitFor();
  await page.getByRole('tab', { name: 'API', exact: true }).click();
  await page.getByRole('tab', { name: 'Setup', exact: true }).click();
  await button('All components').click();
  assert.equal(await filter.inputValue(), 'button');
  await tile.getByRole('button', { name: 'Add Button to Product DS' }).click();
  await frame.locator('article[data-selected=true][data-component-id=button]').waitFor();
  assert.equal(await button('Product DS').getAttribute('aria-pressed'), 'true');
  const inserted = await frame.locator('article[data-selected=true]').getAttribute('data-set-id');
  await button('Undo').click();
  await frame.locator(`article[data-set-id="${inserted}"]`).waitFor({ state: 'detached' });
  await button('UI Kit').click();
  await current.waitFor();
  await page.emulateMedia({ colorScheme: 'dark' });
  await shot('dark-kit-component');
  for (const width of [768, 360]) {
    await page.setViewportSize({ width, height: 844 });
    await button('Parameters').waitFor();
    assert.ok(await page.locator('.system-preview-view').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    await shot('kit-' + width);
    await button('Parameters').click();
    await panel.waitFor();
    await button('Close preview').click();
  }
  await picker.fill('Field');
  await page.getByRole('option', { name: 'Field', exact: true }).click();
  await kitHeading('Field').waitFor();
  await button('All components').click();
  await tile.waitFor();
  await shot('kit-overview-360');
  await page.evaluate(() => {
    localStorage.setItem('alma.workspace.section.v2', 'components');
    localStorage.setItem('alma.components.v1', JSON.stringify({ id: 'field' }));
  });
  await page.reload();
  await kitHeading('Field').waitFor();
  await page.frameLocator('.workbench-demo-frame').getByRole('textbox', { name: 'Collection name' }).waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('alma.workspace.section.v2')), 'preview');
  assert.deepEqual(errors, []);
  console.log('Linked theme, state pattern, geometry, navigation and component source passed.');
} catch (error) {
  await shot('component-failure');
  console.error(errors, await panel.allInnerTexts());
  throw error;
} finally {
  await browser.close();
  await server?.close();
}
