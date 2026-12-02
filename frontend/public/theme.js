// Match the puzzle tools' first-paint theme and live same-origin host choice.
const root = document.documentElement
if (new URLSearchParams(location.search).get('preview') === 'dark') root.dataset.theme = 'dark'
else if (window.parent !== window) {
  try {
    const host = window.parent.document.documentElement
    const sync = () => {
      if (['light', 'dark'].includes(host.dataset.theme)) root.dataset.theme = host.dataset.theme
      else delete root.dataset.theme
    }
    sync()
    new MutationObserver(sync).observe(host, { attributes: true, attributeFilter: ['data-theme'] })
  } catch { /* Cross-origin frames fall back to the reader's system preference. */ }
}
