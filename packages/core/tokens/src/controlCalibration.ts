import type { Platform } from './product.ts';

type GeometryReference = `${'spacing' | 'sizing' | 'radius' | 'strokeWidth'}/${string}`;
// Historical calibration precedes the Foundation sizing migration. Both
// consumers translate once, then shift the resulting slots for density.
export function controlCalibration(profile: Exclude<Platform,'mobile'> | 'ios' | 'desktop-modern-ide') {
  const web = profile === 'web';
  const h =
    profile === "hmi" || profile === "ios"
        ? ["sizing/5", "sizing/6", "sizing/7"]
        : web
          ? ["sizing/6", "sizing/7", "sizing/8"]
          : ["sizing/4", "sizing/6", "sizing/7"];
  const controlTier = (
    height: GeometryReference,
    paddingInline: GeometryReference,
    paddingBlock: GeometryReference,
    gap: GeometryReference,
    radius: GeometryReference,
  ) => ({
    height,
    minHeight: height,
    paddingInline,
    paddingBlock,
    gap,
    radius,
  });
  const sizedAtomic =
    profile === "hmi"
      ? {
          sm: controlTier(
            h[0] as GeometryReference,
            "spacing/6",
            "spacing/5",
            "spacing/6",
            "radius/3",
          ),
          md: controlTier(
            h[1] as GeometryReference,
            "spacing/7",
            "spacing/6",
            "spacing/6",
            "radius/3",
          ),
          lg: controlTier(
            h[2] as GeometryReference,
            "spacing/8",
            "spacing/6",
            "spacing/7",
            "radius/3",
          ),
        }
      : {
          sm: controlTier(
            h[0] as GeometryReference,
            "spacing/2",
            "spacing/5",
            "spacing/1",
            "radius/2",
          ),
          md: controlTier(
            h[1] as GeometryReference,
            "spacing/3",
            "spacing/6",
            "spacing/2",
            "radius/3",
          ),
          lg: controlTier(
            h[2] as GeometryReference,
            "spacing/4",
            "spacing/6",
            "spacing/3",
            "radius/4",
          ),
        };
  const desktopControl = {
    sm: { ...sizedAtomic.sm, paddingInline: "spacing/6", gap: "spacing/4" },
    md: { ...sizedAtomic.md, paddingInline: "spacing/7", gap: "spacing/5" },
    lg: { ...sizedAtomic.lg, paddingInline: "spacing/8", gap: "spacing/6" },
  } as const;
  const webControl = {
    sm: controlTier(
      h[0] as GeometryReference,
      "spacing/7",
      "spacing/5",
      "spacing/5",
      "radius/2",
    ),
    md: controlTier(
      h[1] as GeometryReference,
      "spacing/8",
      "spacing/6",
      "spacing/6",
      "radius/2",
    ),
    lg: controlTier(
      h[2] as GeometryReference,
      "spacing/9",
      "spacing/6",
      "spacing/6",
      "radius/2",
    ),
  };
  const webListItem = {
    sm: {
      height: "sizing/5" as GeometryReference,
      paddingInline: "spacing/4" as GeometryReference,
      gap: "spacing/4" as GeometryReference,
      radius: "radius/1" as GeometryReference,
    },
    md: {
      height: "sizing/6" as GeometryReference,
      paddingInline: "spacing/6" as GeometryReference,
      gap: "spacing/6" as GeometryReference,
      radius: "radius/2" as GeometryReference,
    },
    lg: {
      height: "sizing/8" as GeometryReference,
      paddingInline: "spacing/7" as GeometryReference,
      gap: "spacing/7" as GeometryReference,
      radius: "radius/3" as GeometryReference,
    },
  };
  const controls = web ? webControl : profile === "desktop" ? desktopControl : sizedAtomic;
  const withWidth = (tier: ReturnType<typeof controlTier>) => ({
    ...tier,
    minWidth: "sizing/wide" as const,
  });
  return {
    item: structuredClone(web ? webListItem : sizedAtomic),
    control: {
      sm: withWidth(controls.sm),
      md: withWidth(controls.md),
      lg: withWidth(controls.lg),
      xl: withWidth(controlTier(
        web ? "sizing/9" : profile === "ios" ? "sizing/7" : "sizing/8",
        "spacing/9", "spacing/7", "spacing/7", "radius/3",
      )),
    },
  };
}

export function densityReference(reference: string, delta: -1 | 0 | 1, maxima: Record<string, number>): string {
  const match = reference.match(/^([^/]+)\/(\d+)$/);
  if (!match || !delta) return reference;
  const family = match[1], slot = Number(match[2]), max = maxima[family];
  if (max === undefined || slot === 0) return reference;
  return `${family}/${Math.max(1,Math.min(max,slot+delta))}`;
}
