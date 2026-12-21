import type { RadiusStrategy } from '../../../contracts/control';

export type ColorPickerVariant = "default" | "advanced";
export type ColorPickerMode = "hex" | "rgb";
export type PickerView = "hls" | "hls-wheel" | "rgb";
export type ColorPickerPopoverPlacement = "top-right" | "bottom-right";
export type ColorPickerOrientation = "vertical" | "horizontal";
export type ColorPickerSize = "sm" | "md";

export type RgbChannel = "r" | "g" | "b";

export type Position = {
  left: number;
  top: number;
};

export interface ColorPickerProps {
  modelValue: string;
  alpha?: number;
  size?: ColorPickerSize;
  radiusStrategy?: RadiusStrategy;
  disabled?: boolean;
  showAlpha?: boolean;
  defaultHex?: string;
  triggerMode?: "full" | "swatch";
  swatchAriaLabel?: string;
  variant?: ColorPickerVariant;
  colorMode?: ColorPickerMode;
  pickerView?: PickerView;
  popoverPlacement?: ColorPickerPopoverPlacement;
  orientation?: ColorPickerOrientation;
}

export function parseColorPickerSize(
  value: ColorPickerSize | string | undefined,
): ColorPickerSize {
  return value === "sm" ? "sm" : "md";
}
