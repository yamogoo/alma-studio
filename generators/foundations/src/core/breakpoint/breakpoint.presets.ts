import type { BreakpointPreset, BreakpointPresetId } from "./breakpoint.types.js";

export const breakpointPresets: Record<BreakpointPresetId, BreakpointPreset> = {
  "desktop-web": {
    id: "desktop-web",
    label: "Desktop / Web",
    values: [320, 640, 768, 1024, 1280, 1536],
  },
  web: {
    id: "web",
    label: "Web",
    values: [480, 768, 1024, 1280, 1536],
  },
  mobile: {
    id: "mobile",
    label: "Mobile",
    values: [320, 360, 390, 414, 480],
  },
  tv: {
    id: "tv",
    label: "TV",
    values: [1280, 1920, 2560, 3840],
  },
  "hmi-automotive": {
    id: "hmi-automotive",
    label: "HMI-Automotive",
    values: [800, 1024, 1280, 1920],
  },
  watch: {
    id: "watch",
    label: "Watch",
    values: [320, 360, 400, 454],
  },
  "desktop-app": {
    id: "desktop-app",
    label: "Desktop App",
    values: [1024, 1280, 1440, 1920],
  },
};

export function getBreakpointPresetValues(presetId: BreakpointPresetId): number[] {
  return [...breakpointPresets[presetId].values];
}
