const preview = new URLSearchParams(window.location.search).get('componentPreview');

if (preview) {
  void import('./theme/editor/workbench/catalog/mount-preview').then(({ mountPreview }) => mountPreview(preview));
} else {
  void import('./workspace');
}
