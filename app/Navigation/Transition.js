const duration = 440;
const swipeDuration = 360;
const coverDuration = 520;
const underShift = 30;
const underDim = 0.92;
const shadow = "-16px 0 40px rgb(0 0 0 / 0.18)";

// Moves the live screens from one to the next. Forward slides the arriving screen in over the leaving one; back slides the leaving one away to uncover the arriving one.
export class Transition {
  constructor() {
    this.running = null;
    this.calm = matchMedia("(prefers-reduced-motion: reduce)");
  }

  // `progress` is how far a swipe has already carried the leaving screen, from 0 to 1. `flight` carries a cover between the two screens. `done` runs once the arriving screen is in place, or at once when the next transition starts.
  slide(leaving, arriving, { back = false, progress = 0, flight = null, done = () => {} }) {
    this.settle();
    if (!leaving || this.calm.matches) {
      flight?.reset();
      return done();
    }
    const easing = getComputedStyle(document.documentElement).getPropertyValue("--spring").trim();
    const timing = { duration: progress ? swipeDuration : duration, easing, fill: "forwards" };
    const [over, under] = back ? [leaving, arriving] : [arriving, leaving];
    const [start, end] = back ? [progress, 1] : [1, 0];
    const animations = [
      over.animate([overFrame(start), overFrame(end)], timing),
      under.animate([underFrame(start), underFrame(end)], timing),
      flight?.land({ ...timing, duration: progress ? swipeDuration : coverDuration }),
    ].filter(Boolean);
    const running = {
      end: () => {
        done();
        flight?.reset();
        for (const animation of animations) animation.cancel();
      },
    };
    this.running = running;
    Promise.all(animations.map((animation) => animation.finished)).then(() => {
      if (this.running === running) this.settle();
    }, () => {});
  }

  settle() {
    const running = this.running;
    this.running = null;
    running?.end();
  }
}

// `x` is how far the upper screen is off to the right, from 0 to 1.
export function overFrame(x) {
  return { transform: `translateX(${x * 100}%)`, boxShadow: shadow };
}

export function underFrame(x) {
  return { transform: `translateX(${-underShift * (1 - x)}%)`, filter: `brightness(${underDim + (1 - underDim) * x})` };
}
