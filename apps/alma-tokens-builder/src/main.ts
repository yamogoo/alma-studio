import '@fontsource-variable/geist-mono';

const params = new URLSearchParams(window.location.search);
const preview = params.get('componentPreview');

if (params.has('systemPreview')) {
  void import('./theme/editor/workbench/catalog/mountCanvas')
    .then(({ mountCanvas }) => mountCanvas())
    .catch(error => {
      console.error('Preview failed to load', error);
      const root = document.getElementById('app')!;
      const message = document.createElement('p');
      message.role = 'alert';
      message.textContent = 'Could not open the preview. ' + (error instanceof Error ? error.message : String(error));
      const retry = document.createElement('button');
      retry.textContent = 'Reload preview';
      retry.onclick = () => location.reload();
      root.replaceChildren(message, retry);
    });
} else if (preview) {
  void import('./theme/editor/workbench/catalog/mountPreview').then(({ mountPreview }) => mountPreview(preview));
} else {
  void import('./workspace');
}
