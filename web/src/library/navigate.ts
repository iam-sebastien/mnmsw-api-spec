/**
 * Leaves this page for another address. The one place that does it, so that tests can stand in for it. With `replace` the address takes
 * this page's place in the history, so the Back button from there goes to the page before this one, not round in a circle.
 */
export function go(address: string, replace = false) {
  if (replace) window.location.replace(address);
  else window.location.assign(address);
}
