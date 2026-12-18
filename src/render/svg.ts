/**
 * SVG illustrations are drawn inline, not through <img>: an inline SVG can
 * use the page's fonts (the prototype's illustrations contain text in
 * Alegreya Sans). The markup is sanitized first: no scripts, no event
 * handlers, no external references.
 */
const FORBIDDEN_ELEMENTS = ['script', 'foreignObject', 'iframe', 'object', 'embed', 'audio', 'video'];

export function sanitizeSvg(markup: string, alt: string): string | null {
  const doc = new DOMParser().parseFromString(markup, 'image/svg+xml');
  const svg = doc.documentElement;
  if (svg.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) return null;
  for (const name of FORBIDDEN_ELEMENTS) doc.querySelectorAll(name).forEach((el) => el.remove());
  for (const el of [svg, ...svg.querySelectorAll('*')]) {
    for (const attr of [...el.attributes]) {
      const name = attr.name.toLowerCase();
      const value = attr.value.trim().toLowerCase();
      if (name.startsWith('on')) el.removeAttribute(attr.name);
      else if ((name === 'href' || name === 'xlink:href') && !value.startsWith('#') && !value.startsWith('data:image/')) {
        el.removeAttribute(attr.name);
      }
    }
  }
  // Size comes from the stylesheet (full width, height from the viewBox).
  svg.removeAttribute('width');
  svg.removeAttribute('height');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', alt);
  return new XMLSerializer().serializeToString(svg);
}
