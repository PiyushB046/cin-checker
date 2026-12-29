// Decoration only: lights up the background marks near a mouse pointer.
// Touch screens and people who ask for less motion get the still background.
export function followPointer(backdrop) {
  const stillness = matchMedia('(prefers-reduced-motion: reduce)');
  let pointer = null;
  let frame = 0;

  const draw = () => {
    frame = 0;
    if (pointer) {
      const { left, top } = backdrop.getBoundingClientRect();
      backdrop.style.setProperty('--x', `${pointer.x - left}px`);
      backdrop.style.setProperty('--y', `${pointer.y - top}px`);
    }
    backdrop.classList.toggle('lit', pointer !== null);
  };
  const schedule = () => { frame ||= requestAnimationFrame(draw); };

  addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || stillness.matches) return;
    pointer = { x: event.clientX, y: event.clientY };
    schedule();
  }, { passive: true });
  addEventListener('scroll', () => { if (pointer) schedule(); }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => {
    pointer = null;
    schedule();
  });
}
