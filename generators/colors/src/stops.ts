export type ColorScaleProfile="standard"|"extended";
export const STANDARD_COLOR_STEPS=[0,50,100,200,300,400,500,600,700,800,900,950,1000] as const;
export const EXTENDED_COLOR_STEPS=[0,25,50,100,200,300,400,500,600,700,800,900,950,975,1000] as const;

export function colorScaleSteps(profile:ColorScaleProfile):readonly number[]{return profile==="extended"?EXTENDED_COLOR_STEPS:STANDARD_COLOR_STEPS}
export function moveScaleStep(currentStep:number,offset:number,availableSteps:readonly number[]):number{if(!availableSteps.length)return currentStep;const exact=availableSteps.indexOf(currentStep),nearest=exact>=0?exact:availableSteps.reduce((best,step,index)=>Math.abs(step-currentStep)<Math.abs(availableSteps[best]!-currentStep)?index:best,0),target=Math.max(0,Math.min(availableSteps.length-1,nearest+Math.round(offset)));return availableSteps[target]!}
