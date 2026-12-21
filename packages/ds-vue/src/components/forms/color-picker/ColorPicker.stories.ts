import { metric } from '../../../storybook/metric'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { expect, fireEvent, fn, userEvent, waitFor, within } from 'storybook/test';
import ColorPicker from './ColorPicker.vue';
import { ref, watch } from 'vue';
function useStoryModel(args: {modelValue: string}) { const value=ref(args.modelValue);watch(()=>args.modelValue,next=>value.value=next);return value; }

const meta = {
  id: 'alma-color-picker', title: 'Components/Forms/ColorPicker', component: ColorPicker,
  args: { modelValue: '#6750A4', alpha: 1, showAlpha: true, swatchAriaLabel: 'Choose accent color', 'onUpdate:modelValue': fn(), 'onUpdate:alpha': fn() },
  render: (args) => ({
    components: { ColorPicker },
    setup: () => ({ args, value: useStoryModel(args), opacity: ref(args.alpha) }),
    template: '<div style="min-height: 420px"><ColorPicker v-bind="args" v-model="value" v-model:alpha="opacity" /></div>',
  }),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: /Select color|Choose accent color/ }));
    const body = within(canvasElement.ownerDocument.body);
    await waitFor(() => expect(body.getByRole('button', { name: 'Close color picker' })).toBeVisible());
    const select = body.getByRole('combobox', { name: 'Color surface' });
    await expect(select).toHaveStyle({ borderRadius: metric(select, 'var($radius-control)') + 'px' });
  },
} satisfies Meta<typeof ColorPicker>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Playground: Story = {};
export const Advanced: Story = {
  args: { variant: 'advanced' },
  play: async (context) => {
    const { canvas, canvasElement } = context;
    await meta.play(context);
    await canvasElement.ownerDocument.fonts.ready;
    const body = within(canvasElement.ownerDocument.body);
    const trigger = canvas.getByRole('button', { name: 'Choose accent color' });
    const triggerWidth = trigger.getBoundingClientRect().width;
    const surface = body.getByLabelText('HLS color surface');
    const thumb = surface.querySelector<HTMLElement>('.cp-surface__thumb')!;
    const brightness = body.getByRole('slider', { name: 'Brightness' }) as HTMLInputElement;
    const hue = body.getByRole('slider', { name: 'Hue' }) as HTMLInputElement;
    const initialX = thumb.style.left;
    const initialY = thumb.style.top;
    const initialHue = hue.value;
    const setBrightness = (value: number) => {
      brightness.value = String(value);
      brightness.dispatchEvent(new Event('input', { bubbles: true }));
    };

    setBrightness(0);
    await waitFor(() => expect(trigger).toHaveTextContent('#000000'));
    await expect(thumb.style.left).toBe(initialX);
    await expect(thumb.style.top).toBe('100%');
    await expect(trigger.getBoundingClientRect().width).toBeCloseTo(triggerWidth);

    setBrightness(0.001);
    await waitFor(() => expect(parseFloat(thumb.style.top)).toBeCloseTo(99.9));
    await expect(thumb.style.left).toBe(initialX);

    setBrightness(1);
    await waitFor(() => expect(parseFloat(thumb.style.top)).toBe(0));
    await expect(thumb.style.left).toBe(initialX);
    await expect(hue).toHaveValue(initialHue);
    await expect(trigger).toHaveTextContent('#A07CFF');

    // Restore the story to the starting color after exercising the endpoints.
    const hex = body.getByRole('textbox', { name: 'Hex color' }) as HTMLInputElement;
    hex.value = '#6750a4';
    hex.dispatchEvent(new Event('input', { bubbles: true }));
    await waitFor(() => expect(thumb.style.top).toBe(initialY));
  },
};
export const RGB: Story = {
  args: { colorMode: 'rgb', pickerView: 'rgb' },
  play: async (context) => {
    const { canvas, canvasElement } = context;
    await meta.play(context);
    const body = within(canvasElement.ownerDocument.body);
    for (const [name, letter] of [['Red', 'R'], ['Green', 'G'], ['Blue', 'B']]) {
      const input = body.getByRole('spinbutton', { name }) as HTMLInputElement;
      const label = input.labels?.[0];
      await expect(label).toHaveTextContent(letter);
      await expect(label).toHaveAttribute('data-disabled', 'true');
      await expect(input).toBeEnabled();
      await expect(label?.parentElement).toHaveClass(`${dsPrefix}-input__leading-slot`);
      await expect(label?.parentElement?.parentElement).toBe(input.parentElement);
    }

    const surface = body.getByLabelText('RGB color surface');
    const { left, top, height } = surface.getBoundingClientRect();
    const trigger = canvas.getByRole('button', { name: 'Choose accent color' });
    const pointer = (type: string, fraction: number) => new PointerEvent(type, {
      bubbles: true,
      button: 0,
      clientX: left,
      clientY: top + height * fraction,
    });

    surface.dispatchEvent(pointer('pointerdown', 0));
    try {
      await waitFor(() => expect(trigger).toHaveTextContent('#FFFFFF'));
      surface.dispatchEvent(pointer('pointermove', 1));
      await waitFor(() => expect(trigger).toHaveTextContent('#000000'));
      surface.dispatchEvent(pointer('pointermove', 0.5));
      await waitFor(() => expect(trigger).toHaveTextContent('#AB5454'));
    } finally {
      surface.dispatchEvent(pointer('pointerup', 0.5));
    }
  },
};
export const Wheel: Story = { tags: ['!dev', '!autodocs'], args: { pickerView: 'hls-wheel', variant: 'advanced' } };
export const SwatchTrigger: Story = { args: { triggerMode: 'swatch' } };
export const Horizontal: Story = { args: { orientation: 'horizontal', variant: 'advanced' } };
export const SurfaceOptions: Story = {
  play: async context => {
    await meta.play(context);
    const body = within(context.canvasElement.ownerDocument.body);
    const picker = body.getByRole('dialog', { name: 'Color picker' });
    const trigger = within(picker).getByRole('combobox', { name: 'Color surface' });
    await context.userEvent.click(trigger);
    const options = await body.findByRole('listbox');
    const hls = within(options).getByRole('option', { name: 'HLS' });
    const rgb = within(options).getByRole('option', { name: 'RGB surface' });
    await expect(hls).toHaveAttribute('aria-selected', 'true');
    await expect(hls).toHaveAttribute('data-intent', 'accent');
    await expect(rgb).toHaveAttribute('data-intent', 'action');
    await expect(options).toHaveStyle({ outlineStyle: 'none' });
    await expect(hls).toHaveStyle({ outlineStyle: 'none' });
    await waitFor(() => expect(options).toHaveFocus());
    await context.userEvent.keyboard('{ArrowDown}');
    await waitFor(() => expect(rgb).toHaveStyle({ outlineStyle: 'solid' }));
    await expect(hls).toHaveAttribute('aria-selected', 'true');
    await expect(rgb).toHaveAttribute('aria-selected', 'false');
    await context.userEvent.keyboard('{Escape}');
    await waitFor(() => expect(body.queryByRole('listbox')).not.toBeInTheDocument());
    await expect(picker).toBeVisible();
    await expect(trigger).toHaveFocus();
    await context.userEvent.click(trigger);
    await context.userEvent.click(await body.findByRole('option', { name: 'RGB surface' }));
    await expect(trigger).toHaveTextContent('RGB surface');
    await context.userEvent.click(trigger);
    await expect(await body.findByRole('option', { name: 'RGB surface', selected: true })).toHaveAttribute('data-intent', 'accent');
    await expect(body.getByRole('option', { name: 'HLS' })).toHaveAttribute('data-intent', 'action');
  },
};
export const EditingAndKeyboard: Story = {
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const trigger = canvas.getByRole('button', { name: 'Choose accent color' });
    await userEvent.click(trigger);
    const body = within(canvasElement.ownerDocument.body);
    const input = await body.findByRole('textbox', { name: 'Hex color' });
    await waitFor(() => expect(input).toBeVisible());
    await fireEvent.input(input, { target: { value: '#12ab34' } });
    await waitFor(() => expect(trigger).toHaveTextContent('#12AB34'));
    await userEvent.click(input);
    await expect(input).toHaveFocus();
    await fireEvent.input(input, { target: { value: 'invalid' } });
    await userEvent.keyboard('{Enter}');
    await expect(input).toHaveValue('#12AB34');
    await userEvent.click(body.getByRole('radio', { name: 'RGB' }));
    await expect(body.getByRole('spinbutton', { name: 'Red' })).toHaveValue(18);
    const green = body.getByRole('spinbutton', { name: 'Green' });
    await fireEvent.input(green, { target: { value: '200' } });
    await waitFor(() => expect(trigger).toHaveTextContent('#12C834'));
    const opacity = body.getByRole('slider', { name: 'Opacity' });
    await fireEvent.input(opacity, { target: { value: '0.001' } });
    await waitFor(() => expect(args['onUpdate:alpha']).toHaveBeenLastCalledWith(0.001));
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(body.queryByRole('dialog', { name: 'Color picker' })).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};
export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('button', { name: /Select color|Choose accent color/ })).toBeDisabled();
  },
};
