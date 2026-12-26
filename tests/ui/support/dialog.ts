// jsdom has no `showModal`/`close`. This stubs them on the prototype: `close` fires the `close`
// event, and Escape inside an open dialog closes it, as a browser does.
import { vi } from 'vitest';

export function stubDialog() {
  const proto = HTMLDialogElement.prototype;
  const showModal = vi.fn(function (this: HTMLDialogElement) {
    this.open = true;
    this.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') this.close();
    });
  });
  const close = vi.fn(function (this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  });
  const original = { showModal: proto.showModal, close: proto.close };
  Object.assign(proto, { showModal, close });
  return { showModal, close, restore: () => void Object.assign(proto, original) };
}
