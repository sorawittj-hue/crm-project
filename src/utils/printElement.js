/** Prints one element on its own, whatever is open around it. `title` becomes the file name of a saved PDF. */
export function printElement(element, title) {
  document.getElementById('print-root')?.remove();
  const root = document.createElement('div');
  root.id = 'print-root';
  root.append(element.cloneNode(true));
  document.body.append(root);
  const before = document.title;
  document.title = title;
  const done = () => {
    document.title = before;
    root.remove();
    window.removeEventListener('afterprint', done);
  };
  window.addEventListener('afterprint', done);
  window.print();
}
