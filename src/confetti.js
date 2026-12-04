/** 轻量礼花，不引入额外依赖 */
export function fireConfetti(durationMs = 2200) {
  if (typeof document === "undefined") return;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText =
    "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:10001";
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    canvas.remove();
    return;
  }

  const resize = () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  };
  resize();
  window.addEventListener("resize", resize);

  const colors = ["#0071e3", "#248a3d", "#ff9500", "#af52de", "#ff2d55", "#ffd60a"];
  const w = () => canvas.width;
  const h = () => canvas.height;
  const pieces = [];
  const burst = (x, y, n) => {
    for (let i = 0; i < n; i++) {
      const angle = (Math.PI * 2 * i) / n + Math.random() * 0.4;
      const speed = 4 + Math.random() * 7;
      pieces.push({
        x,
        y,
        w: 5 + Math.random() * 5,
        h: 8 + Math.random() * 6,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.25,
        vy: Math.sin(angle) * speed,
        vx: Math.cos(angle) * speed,
        drag: 0.98,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 1,
      });
    }
  };

  burst(w() * 0.5, h() * 0.38, 48);
  setTimeout(() => burst(w() * 0.35, h() * 0.42, 32), 120);
  setTimeout(() => burst(w() * 0.65, h() * 0.42, 32), 220);

  const start = performance.now();
  const tick = (now) => {
    ctx.clearRect(0, 0, w(), h());
    for (const p of pieces) {
      p.vx *= p.drag;
      p.vy = p.vy * p.drag + 0.12;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      p.life -= 0.008;
      if (p.life <= 0) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    if (now - start < durationMs) requestAnimationFrame(tick);
    else {
      window.removeEventListener("resize", resize);
      canvas.remove();
    }
  };
  requestAnimationFrame(tick);
}

export function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}