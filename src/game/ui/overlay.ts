export function setOverlayVisible(element: HTMLElement | null, visible: boolean): void {
  if (!element) return;
  element.hidden = !visible;
  element.setAttribute('aria-hidden', visible ? 'false' : 'true');
}
