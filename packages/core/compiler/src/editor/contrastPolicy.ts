export type ContrastLevel="AA"|"AAA";
export type ContrastKind="text"|"largeText"|"nonText";
export const threshold=(kind:ContrastKind,level:ContrastLevel)=>kind==="nonText"?3:kind==="largeText"?(level==="AAA"?4.5:3):(level==="AAA"?7:4.5);
