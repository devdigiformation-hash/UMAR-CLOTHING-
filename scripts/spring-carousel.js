/**
 * Critically damped circular depth-ring & mobile diagonal perspective carousel.
 * Independently authored spring solver (k = 95, c = 19.5, 3 substeps/frame).
 */

const MODEL_SVG_PLACEHOLDER = 'data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 600"><rect width="400" height="600" fill="none"/><path d="M165 95a35 35 0 1 1 70 0v22l48 22 22 145-34 8-14-92v260h-44V295h-26v165h-44V200l-14 92-34-8 22-145 48-22z" fill="#4B4C48" fill-opacity="0.28"/></svg>'
);

export class RunwaySpringCarousel {
  constructor(options) {
    this.stageEl = options.stageEl;
    this.bodiesEl = options.bodiesEl;
    this.heroSettledEl = options.heroSettledEl;
    this.heroImgEl = options.heroImgEl;
    this.lightSweepEl = options.lightSweepEl;
    this.ticksEl = options.ticksEl;
    this.cursorEl = options.cursorEl;
    this.looks = options.looks;

    this.onLookChange = options.onLookChange || (() => {});
    this.onInspectLook = options.onInspectLook || (() => {});

    this.count = this.looks.length;
    this.position = 0;       // continuous circular coordinate
    this.velocity = 0;
    this.target = 0;         // integer step target (can grow +/- monotonically for shortest-path wrap)
    this.activeIndex = 0;    // 0..count-1

    this.stiffness = 95;
    this.damping = 19.5;
    this.substeps = 4;
    this.autoplayMs = 5000;

    this.isAutoplayEnabled = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.isUserPaused = false;
    this.isModalBlocked = false;
    this.isHovered = false;
    this.isInView = true;
    this.isDragging = false;
    this.hasMovedDuringDrag = false;

    this.autoplayElapsed = 0;
    this.rafId = null;
    this.lastTs = 0;
    this.isSettled = true;

    this.slots = [];
    this.tickButtons = [];
    this.tickFills = [];

    this._initDOM();
    this._bindEvents();
    this._renderPositions(0);
    this._syncSettledHero(true);
    this._scheduleFrame();
  }

  _wrapIndex(i) {
    return ((i % this.count) + this.count) % this.count;
  }

  _attachFallbackHandler(imgEl) {
    imgEl.addEventListener('error', () => {
      if (imgEl.dataset.fbStage !== 'png' && imgEl.dataset.fallback) {
        imgEl.dataset.fbStage = 'png';
        imgEl.src = imgEl.dataset.fallback;
      } else if (imgEl.dataset.fbStage !== 'svg') {
        imgEl.dataset.fbStage = 'svg';
        imgEl.src = MODEL_SVG_PLACEHOLDER;
      }
    });
  }

  _initDOM() {
    this.bodiesEl.innerHTML = '';
    this.slots = [];
    this._attachFallbackHandler(this.heroImgEl);

    // 7 physical slot nodes covering offsets -3..+3 around current continuous position
    for (let s = -3; s <= 3; s++) {
      const wrap = document.createElement('div');
      wrap.className = 'runway-body';
      wrap.dataset.slotOffset = String(s);

      const shadow = document.createElement('div');
      shadow.className = 'runway-body__shadow';

      const img = document.createElement('img');
      img.decoding = 'async';
      img.loading = 'eager';
      img.draggable = false;
      this._attachFallbackHandler(img);

      wrap.appendChild(shadow);
      wrap.appendChild(img);

      wrap.addEventListener('click', (e) => {
        if (this.hasMovedDuringDrag) return;
        e.stopPropagation();
        const relOffset = Number(wrap.dataset.currentDelta || 0);
        if (Math.abs(relOffset) < 0.25) {
          this.onInspectLook(this.activeIndex);
        } else {
          this.goRelative(Math.round(relOffset));
        }
      });

      this.bodiesEl.appendChild(wrap);
      this.slots.push({ el: wrap, img, baseOffset: s, lastAssignedLook: -1 });
    }

    // Build 01..06 progress ticks
    this.ticksEl.innerHTML = '';
    this.tickButtons = [];
    this.tickFills = [];
    this.looks.forEach((look, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tick-btn' + (idx === 0 ? ' is-active' : '');
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', idx === 0 ? 'true' : 'false');
      btn.setAttribute('aria-label', `Look ${look.index}: ${look.name}`);

      const num = document.createElement('span');
      num.className = 'tick-btn__num';
      num.textContent = look.index;

      const track = document.createElement('span');
      track.className = 'tick-btn__track';
      const fill = document.createElement('span');
      fill.className = 'tick-btn__fill';
      track.appendChild(fill);

      btn.appendChild(num);
      btn.appendChild(track);
      btn.addEventListener('click', () => this.goToIndex(idx));

      this.ticksEl.appendChild(btn);
      this.tickButtons.push(btn);
      this.tickFills.push(fill);
    });
  }

  _bindEvents() {
    let startX = 0;
    let startPos = 0;
    let lastX = 0;
    let lastTime = 0;
    let pointerVelocity = 0;

    let activePointerId = null;

    const onPointerDown = (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      // Ignore direct button clicks inside stage (like Explore Outfit pill)
      if (e.target.closest('button')) return;

      this.isDragging = true;
      this.hasMovedDuringDrag = false;
      activePointerId = e.pointerId;
      this._setSettledState(false);
      startX = e.clientX;
      lastX = e.clientX;
      startPos = this.position;
      lastTime = performance.now();
      pointerVelocity = 0;
      this.velocity = 0;
      if (this.cursorEl) this.cursorEl.classList.add('is-dragging');
      this._scheduleFrame();
    };

    const onPointerMove = (e) => {
      if (this.cursorEl && e.pointerType === 'mouse') {
        this.cursorEl.style.setProperty('--cx', `${e.clientX + 14}px`);
        this.cursorEl.style.setProperty('--cy', `${e.clientY + 14}px`);
        const overCenter = !!e.target.closest('.runway-hero-settled, .runway-body.is-center');
        this.cursorEl.classList.toggle('is-inspect', overCenter && !this.isDragging);
        const lbl = this.cursorEl.querySelector('.runway-cursor__label');
        if (lbl) lbl.textContent = this.isDragging ? 'Sliding' : (overCenter ? 'Explore' : 'Drag');
      }

      if (!this.isDragging) return;
      const dx = e.clientX - startX;
      if (!this.hasMovedDuringDrag && Math.abs(dx) > 6) {
        this.hasMovedDuringDrag = true;
        if (activePointerId !== null) {
          this.stageEl.setPointerCapture?.(activePointerId);
        }
      }

      const stageW = Math.max(320, this.stageEl.clientWidth);
      const dragSensitivity = window.innerWidth < 1024 ? 0.55 : 0.36;
      const deltaUnits = -dx / (stageW * dragSensitivity);
      this.position = startPos + deltaUnits;
      this.target = this.position;

      const now = performance.now();
      const dt = Math.max(8, now - lastTime);
      pointerVelocity = (-(e.clientX - lastX) / (stageW * dragSensitivity)) / (dt / 1000);
      lastX = e.clientX;
      lastTime = now;

      this._renderPositions(this.position);
      this._updateNearestActive();
    };

    const onPointerUp = (e) => {
      if (!this.isDragging) return;
      this.isDragging = false;
      if (this.cursorEl) this.cursorEl.classList.remove('is-dragging');
      this.stageEl.releasePointerCapture?.(e.pointerId);

      // Throw-snap to closest integer look based on velocity
      const projected = this.position + pointerVelocity * 0.14;
      this.target = Math.round(projected);
      this.velocity = Math.max(-8, Math.min(8, pointerVelocity));
      this.autoplayElapsed = 0;
      this._updateNearestActive(this._wrapIndex(this.target));
      this._scheduleFrame();
      setTimeout(() => { this.hasMovedDuringDrag = false; }, 40);
    };

    this.stageEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    this.stageEl.addEventListener('pointerenter', () => {
      this.isHovered = true;
      if (this.cursorEl) this.cursorEl.classList.add('is-visible');
    });
    this.stageEl.addEventListener('pointerleave', () => {
      this.isHovered = false;
      if (this.cursorEl) this.cursorEl.classList.remove('is-visible', 'is-inspect');
    });

    this.heroSettledEl.addEventListener('click', () => {
      if (!this.hasMovedDuringDrag) {
        this.onInspectLook(this.activeIndex);
      }
    });

    this.stageEl.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); this.next(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); this.prev(); }
      else if (e.key === 'Home') { e.preventDefault(); this.goToIndex(0); }
      else if (e.key === 'End') { e.preventDefault(); this.goToIndex(this.count - 1); }
      else if (e.key === ' ') { e.preventDefault(); this.togglePause(); }
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this._stopFrame();
      } else {
        this.lastTs = performance.now();
        this._scheduleFrame();
      }
    });

    if ('IntersectionObserver' in window) {
      const obs = new IntersectionObserver((entries) => {
        const lastEntry = entries[entries.length - 1];
        this.isInView = lastEntry?.isIntersecting ?? true;
        if (this.isInView) {
          this.lastTs = performance.now();
          this._scheduleFrame();
        } else {
          this._stopFrame();
        }
      }, { threshold: 0.08 });
      obs.observe(this.stageEl);
    }

    window.addEventListener('resize', () => {
      this._renderPositions(this.position);
    });
  }

  setModalBlocked(blocked) {
    this.isModalBlocked = blocked;
    if (!blocked) {
      this.lastTs = performance.now();
      this._scheduleFrame();
    }
  }

  togglePause() {
    this.isUserPaused = !this.isUserPaused;
    if (!this.isUserPaused) {
      this.lastTs = performance.now();
      this._scheduleFrame();
    }
    return this.isUserPaused;
  }

  next() {
    this.goRelative(1);
  }

  prev() {
    this.goRelative(-1);
  }

  goRelative(step) {
    this._setSettledState(false);
    this.target = Math.round(this.target) + step;
    this.autoplayElapsed = 0;
    this._triggerLightSweep();
    this._updateNearestActive(this._wrapIndex(this.target));
    this._scheduleFrame();
  }

  goToIndex(targetIdx) {
    const currentWrapped = this._wrapIndex(Math.round(this.target));
    let diff = targetIdx - currentWrapped;
    if (diff > this.count / 2) diff -= this.count;
    if (diff < -this.count / 2) diff += this.count;
    if (diff === 0 && Math.abs(this.position - this.target) < 0.02) {
      this.autoplayElapsed = 0;
      return;
    }
    this.goRelative(diff);
  }

  _triggerLightSweep() {
    if (!this.lightSweepEl) return;
    this.lightSweepEl.classList.remove('is-sweeping');
    void this.lightSweepEl.offsetWidth;
    this.lightSweepEl.classList.add('is-sweeping');
  }

  _updateNearestActive(forcedIndex = null) {
    const idx = forcedIndex !== null ? forcedIndex : this._wrapIndex(Math.round(this.position));
    if (idx !== this.activeIndex) {
      this.activeIndex = idx;
      this.onLookChange(idx);
    }
    this._updateTicksUI();
  }

  _updateTicksUI() {
    const progress = Math.min(1, Math.max(0, this.autoplayElapsed / this.autoplayMs));
    this.tickButtons.forEach((btn, idx) => {
      const isActive = idx === this.activeIndex;
      const isDone = idx < this.activeIndex;
      btn.classList.toggle('is-active', isActive);
      btn.classList.toggle('is-done', isDone);
      btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
      if (isActive) {
        this.tickFills[idx].style.transform = `scaleX(${progress.toFixed(4)})`;
      } else if (isDone) {
        this.tickFills[idx].style.transform = 'scaleX(1)';
      } else {
        this.tickFills[idx].style.transform = 'scaleX(0)';
      }
    });
  }

  _setSettledState(settled) {
    if (this.isSettled === settled) return;
    this.isSettled = settled;
    this._syncSettledHero(settled);
  }

  _syncSettledHero(visible) {
    const look = this.looks[this.activeIndex];
    if (!look) return;
    const isMobile = window.innerWidth < 1024;
    const stageW = Math.max(320, this.stageEl.clientWidth);
    const offsetX = isMobile ? -stageW * 0.14 : 0;
    this.heroSettledEl.style.transform = `translate3d(calc(-50% + ${offsetX.toFixed(1)}px), 0, 0)`;

    if (visible) {
      const src = look.model.imageCutout || look.model.imageFallback;
      if (this.heroImgEl.dataset.src !== src) {
        this.heroImgEl.dataset.src = src;
        this.heroImgEl.dataset.fallback = look.model.imageFallback || '';
        this.heroImgEl.dataset.fbStage = '0';
        this.heroImgEl.src = src;
        this.heroImgEl.alt = look.model.alt;
      }
      this.heroSettledEl.classList.add('is-visible');
    } else {
      this.heroSettledEl.classList.remove('is-visible');
    }
    this._renderPositions(this.position);
  }

  _renderPositions(pos) {
    const stageW = Math.max(320, this.stageEl.clientWidth);
    const isMobile = window.innerWidth < 1024;
    const baseRound = Math.round(pos);

    this.slots.forEach((slot) => {
      const virtualIdx = baseRound + slot.baseOffset;
      const delta = virtualIdx - pos; // -3.5..+3.5 smooth continuous delta
      const lookIdx = this._wrapIndex(virtualIdx);
      const look = this.looks[lookIdx];

      if (slot.lastAssignedLook !== lookIdx) {
        slot.lastAssignedLook = lookIdx;
        const src = look.model.imageCutout || look.model.imageFallback;
        slot.img.dataset.fallback = look.model.imageFallback || '';
        slot.img.dataset.fbStage = '0';
        slot.img.src = src;
        slot.img.alt = look.model.alt;
      }
      slot.el.dataset.currentDelta = delta.toFixed(3);
      slot.el.classList.toggle('is-center', Math.abs(delta) < 0.25);

      // Hide center slot seamlessly while settled active hero overlay is shown
      const replacedBySettled = this.isSettled && Math.abs(delta) < 0.04;

      if (!isMobile) {
        // Desktop Circular Depth-Ring
        const theta = delta * 0.44;
        const x = Math.sin(theta) * stageW * 0.42;
        const depth = Math.cos(theta); // 1 at front, smaller at wings
        const scale = 0.46 + 0.54 * ((depth + 0.32) / 1.32);
        const y = -(1 - scale) * 142;
        const zIndex = Math.round(depth * 100) + 120;
        const absD = Math.abs(delta);
        const opacity = replacedBySettled ? 0 : (absD > 3.15 ? 0 : Math.max(0, 1 - absD * 0.16));
        const blur = absD < 0.08 ? 0 : Math.min(2.6, (absD - 0.08) * 1.15);

        slot.el.style.zIndex = String(zIndex);
        slot.el.style.opacity = opacity.toFixed(3);
        slot.el.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : 'none';
        slot.el.style.transform = `translate3d(calc(-50% + ${x.toFixed(1)}px), ${y.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
        slot.el.style.pointerEvents = opacity > 0.2 ? 'auto' : 'none';
      } else {
        // Mobile / Tablet Classic Diagonal Perspective Line Queue
        const absD = Math.abs(delta);
        let x, y, scale, opacity, zIndex;
        if (delta < -0.05) {
          // Exiting off left cleanly without overlapping active figure
          x = -stageW * 0.14 + delta * stageW * 0.65;
          y = 10 * Math.abs(delta);
          scale = Math.max(0.75, 1 + delta * 0.12);
          opacity = Math.max(0, 1 + delta * 1.5);
          zIndex = 200 + Math.round(delta * 10);
        } else {
          // Front hero (-14% left) and trailing diagonal perspective queue to the right
          x = -stageW * 0.14 + delta * stageW * 0.33;
          y = -delta * 26;
          scale = Math.max(0.45, 1 - delta * 0.18);
          opacity = delta > 2.6 ? 0 : Math.max(0, 1 - Math.max(0, delta) * 0.26);
          zIndex = 200 - Math.round(delta * 20);
        }
        if (replacedBySettled) opacity = 0;
        const blur = absD < 0.08 ? 0 : Math.min(1.4, absD * 0.55);
        slot.el.style.zIndex = String(zIndex);
        slot.el.style.opacity = opacity.toFixed(3);
        slot.el.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : 'none';
        slot.el.style.transform = `translate3d(calc(-50% + ${x.toFixed(1)}px), ${y.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
        slot.el.style.pointerEvents = opacity > 0.2 ? 'auto' : 'none';
      }
    });
  }

  _scheduleFrame() {
    if (this.rafId !== null || document.hidden || !this.isInView) return;
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame((ts) => this._tick(ts));
  }

  _stopFrame() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _tick(ts) {
    this.rafId = null;
    if (document.hidden || !this.isInView) return;

    const rawDt = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    const dt = Math.min(0.06, Math.max(0.001, rawDt));

    const canAutoplay = this.isAutoplayEnabled && !this.isUserPaused && !this.isModalBlocked && !this.isHovered && !this.isDragging;

    if (canAutoplay && Math.abs(this.target - this.position) < 0.02 && Math.abs(this.velocity) < 0.02) {
      this.autoplayElapsed += dt * 1000;
      if (this.autoplayElapsed >= this.autoplayMs) {
        this.autoplayElapsed = 0;
        this.next();
      }
      this._updateTicksUI();
    }

    let needsMore = canAutoplay;

    if (!this.isDragging) {
      const disp = this.target - this.position;
      if (Math.abs(disp) > 0.0008 || Math.abs(this.velocity) > 0.0008) {
        const subDt = dt / this.substeps;
        for (let i = 0; i < this.substeps; i++) {
          const force = this.stiffness * (this.target - this.position);
          const damp = this.damping * this.velocity;
          const accel = force - damp;
          this.velocity += accel * subDt;
          this.position += this.velocity * subDt;
        }
        this._renderPositions(this.position);
        this._updateNearestActive();
        this._setSettledState(false);
        needsMore = true;
      } else {
        this.position = this.target;
        this.velocity = 0;
        this._renderPositions(this.position);
        this._setSettledState(true);
      }
    }

    if (needsMore) {
      this._scheduleFrame();
    }
  }
}
