/**
 * A theme change that is worth watching.
 *
 * The View Transitions API takes a picture of the page, runs the change, then
 * takes a second picture. We grow the new picture out of the control the user
 * pressed, so the new palette feels like it spreads from their finger. A thin
 * ring flashes at the same point to give the change an origin.
 *
 * Older browsers, and people who ask for less motion, get a short cross-fade
 * instead. Nothing breaks, and the theme still changes at once.
 */

type ViewTransitionLike = { finished: Promise<void> };

type DocumentWithViewTransition = Document & {
  startViewTransition?: (callback: () => void | Promise<void>) => ViewTransitionLike;
};

const FALLBACK_MS = 520;
const BURST_MS = 680;

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** The point the new theme grows from: the pressed control, or the top right corner. */
function originPoint(origin?: HTMLElement | null) {
  const rect = origin?.getBoundingClientRect();
  if (rect && rect.width > 0 && rect.height > 0) {
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }
  return { x: window.innerWidth - 40, y: 40 };
}

/** A soft ring that opens from the press point and fades as it goes. */
function flashBurst(x: number, y: number) {
  const burst = document.createElement("span");
  burst.className = "theme-burst";
  burst.setAttribute("aria-hidden", "true");
  burst.style.left = `${x}px`;
  burst.style.top = `${y}px`;
  document.body.appendChild(burst);
  window.setTimeout(() => burst.remove(), BURST_MS);
}

/**
 * Wait two frames so React has committed the new class before the new picture
 * is taken. A hidden tab stops animation frames, so a short timer also lets us
 * go. Without that, the browser aborts the whole change after a few seconds.
 */
function afterPaint() {
  return new Promise<void>((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve();
    };
    requestAnimationFrame(() => requestAnimationFrame(finish));
    window.setTimeout(finish, 90);
  });
}

/**
 * Run `apply` (the code that swaps the theme) inside a circular reveal.
 * Call it from a click handler and pass the button that was pressed.
 */
export function runThemeTransition(apply: () => void, origin?: HTMLElement | null) {
  const root = document.documentElement;
  const doc = document as DocumentWithViewTransition;
  const { x, y } = originPoint(origin);

  if (prefersReducedMotion()) {
    apply();
    return;
  }

  if (typeof doc.startViewTransition !== "function") {
    root.classList.add("theme-fade");
    flashBurst(x, y);
    apply();
    window.setTimeout(() => root.classList.remove("theme-fade"), FALLBACK_MS);
    return;
  }

  const radius = Math.ceil(Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y)));

  root.style.setProperty("--theme-x", `${x}px`);
  root.style.setProperty("--theme-y", `${y}px`);
  root.style.setProperty("--theme-r", `${radius}px`);

  const transition = doc.startViewTransition(async () => {
    apply();
    await afterPaint();
  });

  transition.finished.finally(() => {
    root.style.removeProperty("--theme-x");
    root.style.removeProperty("--theme-y");
    root.style.removeProperty("--theme-r");
  });
}

/** The dark/light choice. Shared so every control agrees on where it is saved. */
export function applyColorMode(dark: boolean) {
  document.documentElement.classList.toggle("dark", dark);
  localStorage.setItem("sp-theme", dark ? "dark" : "light");
}

/** The accent choice. */
export function applyAccent(id: string) {
  document.documentElement.setAttribute("data-accent", id);
  localStorage.setItem("sp-accent", id);
}
