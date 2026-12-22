import type {ColorConfig} from "../../types.js";

export const STANDARD_COLOR_STEPS=[0,50,100,200,300,400,500,600,700,800,900,950,1000] as const;
export const EXTENDED_COLOR_STEPS=[0,25,50,100,200,300,400,500,600,700,800,900,950,975,1000] as const;

const step50 = Array.from({ length: 21 }, (_, index) => index * 50);
const profiles = {
  standard: STANDARD_COLOR_STEPS,
  extended: EXTENDED_COLOR_STEPS,
  standard50: step50,
  extended50: [0, 25, ...step50.slice(1, -1), 975, 1000],
};
export type ColorScaleProfile = keyof typeof profiles;

export function colorScaleSteps(profile: ColorScaleProfile): readonly number[] {
  return profiles[profile];
}

/** An authored scale is authoritative. Legacy mixed scales migrate to their common superset. */
export function resolveColorSteps(config: Pick<ColorConfig, "steps" | "sources">): number[] {
  if (config.steps !== undefined) {
    if (!Array.isArray(config.steps) || !config.steps.length || config.steps.some(step => !Number.isInteger(step) || step < 0 || step > 1000)) {
      throw new Error("Color steps must be integers between 0 and 1000.");
    }
    return [...new Set([0, ...config.steps, 1000])].sort((a, b) => a - b);
  }
  const extended = config.sources.some(source =>
    source.scale === "extended" || (source.scale === undefined && source.role.trim().toLowerCase() === "neutral"),
  );
  return [...colorScaleSteps(extended ? "extended" : "standard")];
}

export function moveScaleStep(currentStep:number,offset:number,availableSteps:readonly number[]):number{if(!availableSteps.length)return currentStep;const exact=availableSteps.indexOf(currentStep),nearest=exact>=0?exact:availableSteps.reduce((best,step,index)=>Math.abs(step-currentStep)<Math.abs(availableSteps[best]!-currentStep)?index:best,0),target=Math.max(0,Math.min(availableSteps.length-1,nearest+Math.round(offset)));return availableSteps[target]!}
