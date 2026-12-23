const EDITABLE = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

const isTyping = (target) => EDITABLE.has(target?.tagName) || Boolean(target?.isContentEditable);

/**
 * Shortcuts match the physical key, so they also work with a Thai keyboard
 * layout. Single-letter shortcuts never fire together with Ctrl/Cmd/Alt:
 * those belong to the browser (copy, paste, ...).
 */
export function matchShortcut(event) {
  const withCommand = event.metaKey || event.ctrlKey;
  if (withCommand && !event.altKey && !event.shiftKey && event.code === 'KeyK') return 'search';
  if (withCommand || event.altKey || event.shiftKey || event.repeat || isTyping(event.target)) return null;
  if (event.code === 'KeyC') return 'create';
  if (event.code === 'Slash') return 'search';
  return null;
}
