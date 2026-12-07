/**
 * Inline script to avoid theme flash before React hydrates.
 */
export function ThemeScript() {
  const code = `
(function(){
  try {
    var stored = localStorage.getItem('bookly_theme');
    var theme = stored || (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
    var root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.dataset.theme = theme;
  } catch (e) {}
})();`;

  return <script dangerouslySetInnerHTML={{ __html: code }} />;
}
