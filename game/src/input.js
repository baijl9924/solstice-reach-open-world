// Keyboard, drag-orbit, and pointer-lock mouse input handler for third-person exploration and driving.

export class InputController {
  constructor(canvas, handlers) {
    this.canvas = canvas;
    this.handlers = handlers;
    this.keys = new Set();
    this.dragging = false;
    this.lastMouseX = 0;
    this.lastMouseY = 0;
    this.mouseDelta = { x: 0, y: 0 };
    this.jumpQueued = false;

    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
        e.preventDefault();
      }
      if (!this.keys.has(code)) {
        if (code === 'Space') this.jumpQueued = true;
        if (code === 'KeyE') this.handlers.onInteract();
        if (code === 'KeyM' || code === 'Tab') {
          e.preventDefault();
          this.handlers.onToggleMap();
        }
        if (code === 'Escape') this.handlers.onEscape();
        if (code === 'KeyT') this.handlers.onCycleTime();
        if (code === 'KeyV') this.handlers.onSummonRover();
        if (code === 'KeyF') this.handlers.onFastTravel();
      }
      this.keys.add(code);
      this.handlers.onAnyActivity();
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    canvas.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      this.dragging = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.handlers.onAnyActivity();
    });

    window.addEventListener('mouseup', () => {
      this.dragging = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === canvas) {
        this.mouseDelta.x += e.movementX;
        this.mouseDelta.y += e.movementY;
      } else if (this.dragging) {
        this.mouseDelta.x += e.clientX - this.lastMouseX;
        this.mouseDelta.y += e.clientY - this.lastMouseY;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
      }
    });
  }

  sample() {
    const snap = {
      forward: this.keys.has('KeyW') || this.keys.has('ArrowUp'),
      backward: this.keys.has('KeyS') || this.keys.has('ArrowDown'),
      left: this.keys.has('KeyA') || this.keys.has('ArrowLeft'),
      right: this.keys.has('KeyD') || this.keys.has('ArrowRight'),
      sprint: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'),
      jumpHeld: this.keys.has('Space'),
      jumpPressed: this.jumpQueued,
      mouseX: this.mouseDelta.x,
      mouseY: this.mouseDelta.y,
    };
    this.jumpQueued = false;
    this.mouseDelta.x = 0;
    this.mouseDelta.y = 0;
    return snap;
  }
}
