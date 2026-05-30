import "@testing-library/jest-dom";
import "fake-indexeddb/auto";

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  }),
});

// Radix UI uses Pointer Events APIs that jsdom does not implement.
// Polyfill the minimum surface so <Select>, <Dialog>, etc. work in tests.
if (typeof window !== "undefined") {
  const E: any = window.HTMLElement.prototype;
  if (!E.hasPointerCapture) E.hasPointerCapture = () => false;
  if (!E.setPointerCapture) E.setPointerCapture = () => {};
  if (!E.releasePointerCapture) E.releasePointerCapture = () => {};
  if (!E.scrollIntoView) E.scrollIntoView = () => {};
}
