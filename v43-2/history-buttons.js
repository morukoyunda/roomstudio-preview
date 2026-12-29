// Chromium may suppress the compatibility click immediately after a fast drag.
// Consume a completed tap once. Mouse, keyboard and assistive clicks stay native.
function bindHistoryButton(button, action) {
  let start;
  button.addEventListener(
    "touchstart",
    (event) => {
      start = event.touches.length === 1 ? event.touches[0] : null;
    },
    { passive: true },
  );
  function moved(touch) {
    return (
      !touch ||
      touch.identifier !== start.identifier ||
      Math.hypot(touch.clientX - start.clientX, touch.clientY - start.clientY) >
        10
    );
  }
  button.addEventListener(
    "touchmove",
    (event) => {
      if (start && (event.touches.length !== 1 || moved(event.touches[0])))
        start = null;
    },
    { passive: true },
  );
  button.addEventListener("touchcancel", () => {
    start = null;
  });
  button.addEventListener(
    "touchend",
    (event) => {
      const end = event.changedTouches[0];
      const tap = start && !event.touches.length && !moved(end);
      start = null;
      if (
        !tap ||
        button.disabled ||
        !event.cancelable ||
        !button.contains(document.elementFromPoint(end.clientX, end.clientY))
      )
        return;
      event.preventDefault();
      action();
    },
    { passive: false },
  );
  button.onclick = action;
}
