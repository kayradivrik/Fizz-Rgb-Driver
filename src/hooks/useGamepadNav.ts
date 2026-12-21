import { useEffect, useRef, useState } from 'react';
import { ControllerState, TabId } from '../types';

interface Options {
  state: ControllerState | null;
  enabled: boolean; // disabled when desktopMode is active
  tabs: TabId[];
  activeTab: TabId;
  onChangeTab: (tab: TabId) => void;
  onCycleProfile: () => void;
  onStopRumble: () => void;
  containerRef: React.RefObject<HTMLElement | null>;
}

const MASK_UP = 0x0001;
const MASK_DOWN = 0x0002;
const MASK_LEFT = 0x0004;
const MASK_RIGHT = 0x0008;
const MASK_LB = 0x0100;
const MASK_RB = 0x0200;
const MASK_A = 0x1000;
const MASK_B = 0x2000;
const MASK_X = 0x4000;
const MASK_Y = 0x8000;

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), input[type="range"]:not([disabled]), select:not([disabled]), input[type="text"]:not([disabled]), input[type="number"]:not([disabled])';

function getVisibleFocusables(root: HTMLElement | null): HTMLElement[] {
  if (!root) return [];
  const all = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
  return all.filter((el) => {
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    const style = window.getComputedStyle(el);
    return style.visibility !== 'hidden' && style.display !== 'none';
  });
}

function setNativeValue(el: HTMLInputElement | HTMLSelectElement, value: string) {
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  if (setter) {
    setter.call(el, value);
  } else {
    el.value = value;
  }
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

function findSpatialNext(
  current: HTMLElement,
  candidates: HTMLElement[],
  dir: 'up' | 'down' | 'left' | 'right'
): HTMLElement | null {
  const curRect = current.getBoundingClientRect();
  const cx = curRect.left + curRect.width / 2;
  const cy = curRect.top + curRect.height / 2;

  let best: HTMLElement | null = null;
  let bestScore = Infinity;

  for (const el of candidates) {
    if (el === current) continue;
    const r = el.getBoundingClientRect();
    const tx = r.left + r.width / 2;
    const ty = r.top + r.height / 2;
    const dx = tx - cx;
    const dy = ty - cy;

    let primary = 0;
    let secondary = 0;

    if (dir === 'up') {
      if (dy >= -4) continue;
      primary = -dy;
      secondary = Math.abs(dx);
    } else if (dir === 'down') {
      if (dy <= 4) continue;
      primary = dy;
      secondary = Math.abs(dx);
    } else if (dir === 'left') {
      if (dx >= -4) continue;
      primary = -dx;
      secondary = Math.abs(dy);
    } else {
      if (dx <= 4) continue;
      primary = dx;
      secondary = Math.abs(dy);
    }

    // Strongly favor elements aligned along the travel axis
    const score = primary + secondary * 2.4;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }

  return best;
}

export function useGamepadNav({
  state,
  enabled,
  tabs,
  activeTab,
  onChangeTab,
  onCycleProfile,
  onStopRumble,
  containerRef,
}: Options) {
  const [navActive, setNavActive] = useState(false);
  const [focusedType, setFocusedType] = useState<'button' | 'slider' | 'select' | 'other'>('button');

  const focusedElRef = useRef<HTMLElement | null>(null);
  const prevBtnsRef = useRef<number>(0);
  const dirHeldRef = useRef<string | null>(null);
  const nextRepeatRef = useRef<number>(0);

  const latestRef = useRef({
    enabled,
    tabs,
    activeTab,
    onChangeTab,
    onCycleProfile,
    onStopRumble,
  });
  latestRef.current = { enabled, tabs, activeTab, onChangeTab, onCycleProfile, onStopRumble };

  const applyFocus = (el: HTMLElement | null) => {
    if (focusedElRef.current && focusedElRef.current !== el) {
      focusedElRef.current.removeAttribute('data-gp-focus');
    }
    focusedElRef.current = el;
    if (el) {
      el.setAttribute('data-gp-focus', 'true');
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      if (el instanceof HTMLInputElement && el.type === 'range') setFocusedType('slider');
      else if (el instanceof HTMLSelectElement) setFocusedType('select');
      else if (el.tagName === 'BUTTON') setFocusedType('button');
      else setFocusedType('other');
      setNavActive(true);
    }
  };

  // Hide gamepad focus ring cleanly when the user moves the physical mouse
  useEffect(() => {
    const onMouseMove = () => {
      if (focusedElRef.current) {
        focusedElRef.current.removeAttribute('data-gp-focus');
        focusedElRef.current = null;
      }
      setNavActive(false);
    };
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMouseMove);
  }, []);

  // Re-anchor focus to first element when switching tabs while in gamepad nav mode
  useEffect(() => {
    if (!navActive) return;
    const t = window.setTimeout(() => {
      const items = getVisibleFocusables(containerRef.current);
      if (items.length > 0) applyFocus(items[0]);
    }, 30);
    return () => window.clearTimeout(t);
  }, [activeTab, navActive, containerRef]);

  // Process controller state frames
  useEffect(() => {
    if (!state || !state.connected || !latestRef.current.enabled) {
      prevBtnsRef.current = state?.buttons ?? 0;
      dirHeldRef.current = null;
      return;
    }

    // Never navigate the app if the window is unfocused (e.g. while playing a game!)
    if (!document.hasFocus()) {
      prevBtnsRef.current = state.buttons;
      dirHeldRef.current = null;
      return;
    }

    const btns = state.buttons;
    const prev = prevBtnsRef.current;
    const pressedEdge = (mask: number) => (btns & mask) !== 0 && (prev & mask) === 0;
    prevBtnsRef.current = btns;

    // Right Stick smooth page scroll (skip on tester tab so stick circularity test stays undisturbed)
    const allowStickNav = latestRef.current.activeTab !== 'tester' && latestRef.current.activeTab !== 'tuning';
    const ry = state.raw.ry;
    if (allowStickNav && Math.abs(ry) > 0.22 && containerRef.current) {
      containerRef.current.scrollTop -= ry * 16;
    }

    // LB / RB -> Switch Tabs
    if (pressedEdge(MASK_LB) || pressedEdge(MASK_RB)) {
      const { tabs: list, activeTab: cur, onChangeTab: setTab } = latestRef.current;
      const idx = list.indexOf(cur);
      const nextIdx = pressedEdge(MASK_RB) ? (idx + 1) % list.length : (idx - 1 + list.length) % list.length;
      setNavActive(true);
      setTab(list[nextIdx]);
      return;
    }

    // Y -> Cycle active profile
    if (pressedEdge(MASK_Y)) {
      setNavActive(true);
      latestRef.current.onCycleProfile();
      return;
    }

    // X -> Stop rumble immediately
    if (pressedEdge(MASK_X)) {
      latestRef.current.onStopRumble();
      return;
    }

    // B -> Blur input or return to Genel Bakış tab
    if (pressedEdge(MASK_B)) {
      if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
        document.activeElement.blur();
      } else if (latestRef.current.activeTab !== 'tester') {
        latestRef.current.onChangeTab('tester');
      }
      return;
    }

    // Helper to ensure valid focused element
    const ensureFocus = (): HTMLElement | null => {
      const items = getVisibleFocusables(containerRef.current);
      if (items.length === 0) return null;
      if (focusedElRef.current && items.includes(focusedElRef.current)) {
        return focusedElRef.current;
      }
      applyFocus(items[0]);
      return items[0];
    };

    // A -> Activate focused element
    if (pressedEdge(MASK_A)) {
      const el = ensureFocus();
      if (!el) return;
      if (el instanceof HTMLSelectElement) {
        const nextIdx = (el.selectedIndex + 1) % Math.max(1, el.options.length);
        setNativeValue(el, el.options[nextIdx]?.value ?? el.value);
      } else if (el instanceof HTMLInputElement && el.type === 'range') {
        // Nudge slider by +10% on A press (wraps back to min at max)
        const min = Number(el.min || 0);
        const max = Number(el.max || 100);
        const cur = Number(el.value);
        const jump = Math.max(Number(el.step || 1), Math.round((max - min) * 0.1));
        const next = cur >= max ? min : Math.min(max, cur + jump);
        setNativeValue(el, String(next));
      } else {
        el.click();
      }
      return;
    }

    // Directional input (D-Pad everywhere; Left Stick on menu tabs so stick testing isn't interrupted)
    let dir: 'up' | 'down' | 'left' | 'right' | null = null;
    if (btns & MASK_UP) dir = 'up';
    else if (btns & MASK_DOWN) dir = 'down';
    else if (btns & MASK_LEFT) dir = 'left';
    else if (btns & MASK_RIGHT) dir = 'right';
    else if (allowStickNav && (Math.abs(state.raw.lx) > 0.58 || Math.abs(state.raw.ly) > 0.58)) {
      if (Math.abs(state.raw.lx) > Math.abs(state.raw.ly)) {
        dir = state.raw.lx > 0 ? 'right' : 'left';
      } else {
        dir = state.raw.ly > 0 ? 'up' : 'down';
      }
    }

    if (!dir) {
      dirHeldRef.current = null;
      return;
    }

    const now = performance.now();
    const isNewDir = dirHeldRef.current !== dir;
    if (!isNewDir && now < nextRepeatRef.current) {
      return;
    }

    dirHeldRef.current = dir;
    const isSlider =
      focusedElRef.current instanceof HTMLInputElement && focusedElRef.current.type === 'range';
    // Sliders repeat faster for smooth adjustment
    nextRepeatRef.current = now + (isNewDir ? (isSlider && (dir === 'left' || dir === 'right') ? 140 : 270) : isSlider ? 45 : 115);

    const el = ensureFocus();
    if (!el) return;

    // Left / Right on slider adjusts its value smoothly!
    if (el instanceof HTMLInputElement && el.type === 'range' && (dir === 'left' || dir === 'right')) {
      const min = Number(el.min || 0);
      const max = Number(el.max || 100);
      const baseStep = Number(el.step || 1);
      const span = max - min;
      const fastBoost = (state.raw.rt ?? 0) > 0.35 ? 3 : 1;
      const deltaStep = Math.max(baseStep, span > 200 ? Math.round(span / 40) : baseStep) * fastBoost;
      const cur = Number(el.value);
      const next = dir === 'right' ? Math.min(max, cur + deltaStep) : Math.max(min, cur - deltaStep);
      if (next !== cur) setNativeValue(el, String(next));
      return;
    }

    // Left / Right on select cycles option!
    if (el instanceof HTMLSelectElement && (dir === 'left' || dir === 'right')) {
      const len = el.options.length;
      if (len > 0) {
        const nextIdx = dir === 'right' ? (el.selectedIndex + 1) % len : (el.selectedIndex - 1 + len) % len;
        setNativeValue(el, el.options[nextIdx].value);
      }
      return;
    }

    // Spatial focus movement
    const items = getVisibleFocusables(containerRef.current);
    const nextEl = findSpatialNext(el, items, dir);
    if (nextEl) {
      applyFocus(nextEl);
    } else if (dir === 'down' || dir === 'right') {
      const idx = items.indexOf(el);
      if (idx >= 0 && idx + 1 < items.length) applyFocus(items[idx + 1]);
    } else if (dir === 'up' || dir === 'left') {
      const idx = items.indexOf(el);
      if (idx > 0) applyFocus(items[idx - 1]);
    }
  }, [state, containerRef]);

  return { navActive, focusedType };
}
