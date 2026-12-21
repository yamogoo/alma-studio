// Surface authoring starts at the base tone. Use that same starting point for
// editor specimens without changing the published UI kit or Figma defaults.
export const buttonPreview = { prominence: 'low' } as const;
export const previewOverrides = {
  components: { Button: { defaults: buttonPreview }, IconButton: { defaults: buttonPreview } },
};
