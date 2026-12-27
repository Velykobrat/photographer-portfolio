// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render as renderWithoutRouter, screen, type RenderOptions } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Modal from "../src/components/Modal/Modal";

import { MemoryRouter } from 'react-router-dom';

const render = (ui: React.ReactNode, options?: RenderOptions) =>
  renderWithoutRouter(ui, { wrapper: MemoryRouter, ...options });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });
const props = () => ({
  image: "photo.jpg",
  alt: "Portrait",
  current: 1,
  total: 3,
  onClose: vi.fn(),
  onNext: vi.fn(),
  onPrevious: vi.fn(),
});

it("keeps Tab and Shift+Tab inside the gallery and restores background interaction", async () => {
  const user = userEvent.setup();
  const root = document.createElement("div");
  root.id = "root";
  document.body.appendChild(root);
  const trigger = document.createElement("button");
  root.appendChild(trigger);
  trigger.focus();
  const view = render(<Modal {...props()} />, { container: root });
  const close = screen.getByRole("button", { name: "Close image" });
  const next = screen.getByRole("button", { name: "Next image" });
  expect(document.activeElement).toBe(close);
  expect(root.inert).toBe(true);
  await user.tab({ shift: true });
  expect(document.activeElement).toBe(next);
  await user.tab();
  expect(document.activeElement).toBe(close);
  await user.tab();
  await user.tab();
  expect(document.activeElement).toBe(next);
  await user.tab();
  expect(document.activeElement).toBe(close);
  view.unmount();
  expect(root.inert).toBe(false);
  expect(document.body.style.overflow).toBe("");
  root.remove();
});

it("restores the persistent opener after unmount", () => {
  const opener = document.createElement("button");
  document.body.appendChild(opener);
  opener.focus();
  const view = render(<Modal {...props()} />);
  view.unmount();
  expect(document.activeElement).toBe(opener);
  opener.remove();
});

it("uses current callbacks for keyboard navigation and Escape", () => {
  vi.useFakeTimers();
  const initial = props();
  const updated = props();
  const view = render(<Modal {...initial} />);
  view.rerender(<Modal {...updated} />);
  fireEvent.keyDown(document, { key: "ArrowRight" });
  fireEvent.keyDown(document, { key: "ArrowLeft" });
  fireEvent.keyDown(document, { key: "Escape" });
  expect(updated.onNext).toHaveBeenCalledOnce();
  expect(updated.onPrevious).toHaveBeenCalledOnce();
  expect(updated.onClose).not.toHaveBeenCalled();
  act(() => vi.advanceTimersByTime(200));
  expect(updated.onClose).toHaveBeenCalledOnce();
  expect(initial.onClose).not.toHaveBeenCalled();
});

it("ignores vertical gestures and navigates on horizontal swipes", () => {
  const callbacks = props();
  render(<Modal {...callbacks} />);
  const wrapper = screen.getByAltText("Portrait").parentElement!;
  fireEvent.touchStart(wrapper, { touches: [{ clientX: 100, clientY: 100 }] });
  fireEvent.touchEnd(wrapper, {
    changedTouches: [{ clientX: 30, clientY: 250 }],
  });
  expect(callbacks.onNext).not.toHaveBeenCalled();
  fireEvent.touchStart(wrapper, { touches: [{ clientX: 100, clientY: 100 }] });
  fireEvent.touchEnd(wrapper, {
    changedTouches: [{ clientX: 30, clientY: 110 }],
  });
  expect(callbacks.onNext).toHaveBeenCalledOnce();
});

const media = (desktop = true, reduced = false) => {
  const queries = new Map<string, { matches: boolean; addEventListener: ReturnType<typeof vi.fn>; removeEventListener: ReturnType<typeof vi.fn> }>();
  vi.stubGlobal('matchMedia', vi.fn((query: string) => {
    if (!queries.has(query)) queries.set(query, { matches: query.includes('reduced-motion') ? reduced : desktop, addEventListener: vi.fn(), removeEventListener: vi.fn() });
    return queries.get(query);
  }));
  return queries;
};
it('retains focus, inert and scroll lock until one closing fade completes', () => {
  vi.useFakeTimers(); media();
  const root = document.createElement('div'); root.id = 'root'; document.body.appendChild(root);
  const opener = document.createElement('button'); root.appendChild(opener); opener.focus();
  const callbacks = props(); const view = render(<Modal {...callbacks} />);
  fireEvent.click(screen.getByRole('button', { name: 'Close image' }));
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.getByRole('dialog').getAttribute('data-closing')).toBe('true');
  expect(root.inert).toBe(true); expect(document.body.style.overflow).toBe('hidden');
  act(() => vi.advanceTimersByTime(199)); expect(callbacks.onClose).not.toHaveBeenCalled();
  act(() => vi.advanceTimersByTime(1)); expect(callbacks.onClose).toHaveBeenCalledOnce();
  view.unmount(); expect(root.inert).toBe(false); expect(document.activeElement).toBe(opener); root.remove();
  act(() => vi.runOnlyPendingTimers()); expect(vi.getTimerCount()).toBe(0);
});
it('closes immediately with reduced motion and cancels pending close on unmount', () => {
  vi.useFakeTimers(); media(true, true); const callbacks = props();
  const view = render(<Modal {...callbacks} />);
  fireEvent.keyDown(document, { key: 'Escape' }); expect(callbacks.onClose).toHaveBeenCalledOnce();
  view.unmount(); act(() => vi.runOnlyPendingTimers()); expect(vi.getTimerCount()).toBe(0);
});
it('dims desktop controls after inactivity, wakes on interaction and cleans listeners', () => {
  vi.useFakeTimers(); const queries = media(); const view = render(<Modal {...props()} />);
  const dialog = screen.getByRole('dialog');
  act(() => vi.advanceTimersByTime(2000)); expect(dialog.getAttribute('data-immersed')).toBe('true');
  fireEvent.pointerMove(dialog); expect(dialog.hasAttribute('data-immersed')).toBe(false);
  act(() => vi.advanceTimersByTime(2000)); fireEvent.keyDown(document, { key: 'a' });
  expect(dialog.hasAttribute('data-immersed')).toBe(false);
  fireEvent.focus(screen.getByRole('button', { name: 'Next image' }));
  view.unmount(); act(() => vi.runOnlyPendingTimers()); expect(vi.getTimerCount()).toBe(0);
  expect(queries.get('(min-width: 769px) and (hover: hover) and (pointer: fine)')!.removeEventListener).toHaveBeenCalled();
});
it('keeps touch controls visible without an inactivity timer', () => {
  vi.useFakeTimers(); media(false); const view = render(<Modal {...props()} />);
  act(() => vi.advanceTimersByTime(5000)); expect(screen.getByRole('dialog').hasAttribute('data-immersed')).toBe(false);
  view.unmount(); act(() => vi.runOnlyPendingTimers()); expect(vi.getTimerCount()).toBe(0);
});
it('keeps the decoded frame during rapid navigation and settles only the latest loaded image', () => {
  vi.useFakeTimers(); media(); const initial = props(); const view = render(<Modal {...initial} />);
  view.rerender(<Modal {...initial} image="second.jpg" alt="Second" current={2} />);
  const incoming = screen.getByAltText('Second');
  expect(screen.getByRole('dialog').querySelector('img')!.src).toContain('photo.jpg');
  expect(incoming.getAttribute('data-ready')).toBe('false'); fireEvent.load(incoming);
  act(() => vi.advanceTimersByTime(100));
  view.rerender(<Modal {...initial} image="third.jpg" alt="Third" current={3} />);
  act(() => vi.advanceTimersByTime(350));
  expect(screen.getByRole('dialog').querySelector('img')!.src).toContain('photo.jpg');
  fireEvent.load(screen.getByAltText('Third')); act(() => vi.advanceTimersByTime(350));
  expect(screen.getByRole('dialog').querySelectorAll('img')).toHaveLength(1);
  expect(screen.getByAltText('Third').getAttribute('src')).toBe('third.jpg');
  view.unmount(); act(() => vi.runOnlyPendingTimers()); expect(vi.getTimerCount()).toBe(0);
});
it('retains the last valid frame if an incoming image fails', () => {
  const initial = props(); const view = render(<Modal {...initial} />);
  view.rerender(<Modal {...initial} image="broken.jpg" alt="Broken" current={2} />);
  fireEvent.error(screen.getByAltText('Broken'));
  expect(screen.getByRole('dialog').querySelector('img')!.src).toContain('photo.jpg');
  expect(screen.getByAltText('Broken').getAttribute('data-ready')).toBe('false');
});

it('cancels a normal pending close when the viewer unmounts early', () => {
  vi.useFakeTimers(); media(); const callbacks = props(); const view = render(<Modal {...callbacks} />);
  fireEvent.keyDown(document, { key: 'Escape' }); view.unmount();
  act(() => vi.runOnlyPendingTimers()); expect(callbacks.onClose).not.toHaveBeenCalled();
});
