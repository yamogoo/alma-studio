/** Explicit source setting. An absent role in an incomplete export is not this opt-out. */
export const NO_COLOR_ROLE='none';
export const isUnassignedColorRole=(role:string)=>role.trim().toLowerCase()===NO_COLOR_ROLE;
