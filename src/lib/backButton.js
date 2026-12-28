/**
 * Lets the back button (or a swipe back) of a phone close what is open on top, as in any app,
 * instead of leaving the page under it.
 *
 * Every open layer has one extra history entry. Entries are settled a moment after layers change,
 * so one dialog that makes way for another keeps the same entry.
 */
const layers = [];
let entries = 0;
let ignoring = 0;
let timer = null;

const marked = () => window.history.state?.layer || 0;

function settle() {
  timer = null;
  // A link inside a dialog has moved on to another page: the entries are behind us now
  if (entries && !marked()) entries = 0;
  if (layers.length > entries) {
    while (entries < layers.length) {
      entries += 1;
      window.history.pushState({ ...window.history.state, layer: entries }, '');
    }
  } else if (layers.length < entries) {
    const extra = entries - layers.length;
    entries = layers.length;
    ignoring += 1;
    window.history.go(-extra);
  }
}

function settleSoon() {
  if (timer === null) timer = window.setTimeout(settle, 0);
}

function onPopState() {
  if (ignoring) {
    ignoring -= 1;
    return;
  }
  const at = marked();
  if (at > layers.length) {
    // An entry left behind by a dialog that is long closed
    ignoring += 1;
    window.history.back();
    return;
  }
  const wasOpen = entries > at;
  entries = at;
  if (!wasOpen) return;
  layers.at(-1)?.();
  // Still open when it asks about unsaved text first, so it needs its entry back
  settleSoon();
}

/** `close` runs when the person goes back. Returns the function that takes the layer off again. */
export function openLayer(close) {
  if (!layers.length) window.addEventListener('popstate', onPopState);
  const layer = () => close();
  layers.push(layer);
  settleSoon();
  return () => {
    layers.splice(layers.indexOf(layer), 1);
    settleSoon();
  };
}
