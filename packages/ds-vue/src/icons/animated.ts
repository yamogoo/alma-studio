// Geometry and timing adapted from pqoqubbw/icons c7324af (MIT). Notices in README.
export const animatedGlyphs={
 Heart:{id:'heart',keywords:'love like favorite',category:'Feedback',duration:450,iterations:3,
   paths:['M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z']},
 ArrowRight:{id:'arrow-right',keywords:'next forward direction',category:'Navigation',duration:400,iterations:1,paths:['M5 12h14','m12 5 7 7-7 7']}
} as const
export function iconMapping(name:string){
 return Object.values(animatedGlyphs).find(entry=>entry.id===name)||animatedGlyphs[name as keyof typeof animatedGlyphs]
}
