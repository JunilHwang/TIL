// Astro runs a bundled script on its first visit only. Rebind it to each new DOM.
export function onPage(selector: string, setup: (root: HTMLElement, signal: AbortSignal) => void) {
  function init() {
    const root = document.querySelector<HTMLElement>(selector);
    if (!root) return;

    const controller = new AbortController();
    document.addEventListener('astro:before-swap', () => controller.abort(), { once: true });
    setup(root, controller.signal);
  }

  init();
  document.addEventListener('astro:after-swap', init);
}
