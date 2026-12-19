export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);

// One running animation at a time. Settling jumps the running one to its end.
export class Motion {
  constructor() {
    this.running = null;
  }

  run(length, step, done) {
    this.settle();
    const start = performance.now();
    const run = {
      frame: 0,
      finish: () => {
        cancelAnimationFrame(run.frame);
        if (this.running === run) this.running = null;
        step(1);
        done();
      },
    };
    const tick = (now) => {
      const t = Math.min(1, (now - start) / length);
      if (t >= 1) return run.finish();
      step(t);
      run.frame = requestAnimationFrame(tick);
    };
    this.running = run;
    run.frame = requestAnimationFrame(tick);
  }

  settle() {
    this.running?.finish();
  }
}
