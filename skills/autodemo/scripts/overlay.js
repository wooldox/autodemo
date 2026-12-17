// Injected into every page of the recording context (context.addInitScript).
// Draws a fake cursor that follows real mouse events, a ripple on each press,
// a caption pill and a chapter card, and hides dev-server overlays (Next.js,
// Vite, webpack) plus any `hide` selectors from the storyboard. All of it is
// pointer-events:none, so it never intercepts the demo's clicks.
// `cfg` comes from record.mjs: { cursor: 'arrow' | 'touch' | 'none', hideSelectors: [] }.
(cfg => {
  if (window.top !== window) return;
  const install = () => {
    if (document.getElementById('__autodemo_cursor')) return;
    const style = document.createElement('style');
    style.id = '__autodemo_style';
    style.textContent = `
#__autodemo_cursor{position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;
  translate:var(--x,-80px) var(--y,-80px);will-change:translate;transform-origin:0 0;
  filter:drop-shadow(0 1px 2px rgba(0,0,0,.5));transition:scale .08s ease-out}
#__autodemo_cursor.down{scale:.82}
#__autodemo_cursor.touch{width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;
  background:rgba(255,255,255,.55);border:2px solid rgba(17,17,17,.55)}
.__autodemo_ripple{position:fixed;z-index:2147483646;pointer-events:none;width:46px;height:46px;
  margin:-23px 0 0 -23px;border-radius:50%;border:3px solid rgba(59,130,246,.95);
  background:rgba(59,130,246,.22);animation:__autodemo_ripple .6s cubic-bezier(.2,.7,.3,1) forwards}
@keyframes __autodemo_ripple{from{transform:scale(.3);opacity:1}to{transform:scale(1.9);opacity:0}}
#__autodemo_caption{position:fixed;left:50%;bottom:32px;translate:-50% 0;z-index:2147483645;
  pointer-events:none;max-width:82%;padding:10px 20px;border-radius:14px;text-align:center;
  background:rgba(17,17,17,.84);color:#fff;font:600 min(22px,4.4vw)/1.35 system-ui,-apple-system,sans-serif;
  box-shadow:0 6px 24px rgba(0,0,0,.25);opacity:0;transition:opacity .3s}
#__autodemo_chapter{position:fixed;inset:0;z-index:2147483644;pointer-events:none;display:flex;
  flex-direction:column;align-items:center;justify-content:center;gap:10px;
  background:rgba(10,10,12,.72);backdrop-filter:blur(6px);color:#fff;
  font:700 min(40px,8vw)/1.2 system-ui,-apple-system,sans-serif;opacity:0;transition:opacity .35s}
#__autodemo_chapter small{font:500 22px/1.3 system-ui,-apple-system,sans-serif;opacity:.8}
nextjs-portal,[data-nextjs-toast],[data-next-badge-root],[data-nextjs-dev-tools-button],
#__next-build-watcher,vite-error-overlay,#webpack-dev-server-client-overlay,
astro-dev-toolbar{display:none!important}
${(cfg.hideSelectors || []).length ? cfg.hideSelectors.join(',') + '{display:none!important}' : ''}`;
    document.documentElement.append(style);

    const cursor = document.createElement('div');
    cursor.id = '__autodemo_cursor';
    if (cfg.cursor === 'touch') cursor.className = 'touch';
    else if (cfg.cursor !== 'none')
      cursor.innerHTML =
        '<svg width="28" height="28" viewBox="0 0 24 24"><path d="M5 3l14 9-7 1-3 7z" fill="#fff" stroke="#111" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    if (cfg.cursor === 'none') cursor.style.display = 'none';
    const caption = document.createElement('div');
    caption.id = '__autodemo_caption';
    const chapter = document.createElement('div');
    chapter.id = '__autodemo_chapter';
    document.documentElement.append(cursor, caption, chapter);

    const place = (x, y) => {
      cursor.style.setProperty('--x', x + 'px');
      cursor.style.setProperty('--y', y + 'px');
      try {
        sessionStorage.__autodemo_xy = JSON.stringify([x, y]);
      } catch {
        // ignore: sessionStorage can be blocked (sandboxed frames); the cursor still moves
      }
    };
    // Keep the cursor where it was across navigations instead of jumping to 0,0.
    try {
      if (sessionStorage.__autodemo_xy) place(...JSON.parse(sessionStorage.__autodemo_xy));
    } catch {
      // ignore: no saved position, start off-screen
    }
    let gliding = false;
    addEventListener('mousemove', e => gliding || place(e.clientX, e.clientY), {
      capture: true,
      passive: true
    });
    addEventListener(
      'mousedown',
      e => {
        cursor.classList.add('down');
        const r = document.createElement('div');
        r.className = '__autodemo_ripple';
        r.style.left = e.clientX + 'px';
        r.style.top = e.clientY + 'px';
        document.documentElement.append(r);
        setTimeout(() => r.remove(), 750);
      },
      true
    );
    addEventListener('mouseup', () => cursor.classList.remove('down'), true);

    const ease = t => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
    const frames = (ms, step) =>
      new Promise(done => {
        const t0 = performance.now();
        const tick = now => {
          const t = Math.min(1, (now - t0) / ms);
          step(ease(t));
          if (t < 1) requestAnimationFrame(tick);
          else done();
        };
        requestAnimationFrame(tick);
      });
    const scrollerAt = (x, y) => {
      for (let el = document.elementFromPoint(x, y); el; el = el.parentElement) {
        const o = getComputedStyle(el).overflowY;
        if ((o === 'auto' || o === 'scroll') && el.scrollHeight > el.clientHeight) return el;
      }
      return document.scrollingElement;
    };
    window.__autodemo = {
      // Glide along a quadratic arc at the display's frame rate; the real
      // mouse event is sent once at the end, by the recorder.
      glide: async (x0, y0, cx, cy, x1, y1, ms) => {
        gliding = true;
        await frames(ms, e =>
          place(
            (1 - e) ** 2 * x0 + 2 * (1 - e) * e * cx + e * e * x1,
            (1 - e) ** 2 * y0 + 2 * (1 - e) * e * cy + e * e * y1
          )
        );
        place(x1, y1);
        gliding = false;
      },
      // Eased scroll of whatever scrolls under (x, y), inner panes included.
      scroll: async (x, y, dy, ms) => {
        const el = scrollerAt(x, y);
        const from = el.scrollTop;
        const to = Math.max(0, Math.min(from + dy, el.scrollHeight - el.clientHeight));
        await frames(ms, e => (el.scrollTop = from + (to - from) * e));
        return to - from;
      },
      caption: text => {
        if (text) caption.textContent = text;
        caption.style.opacity = text ? '1' : '0';
      },
      chapter: (title, subtitle) => {
        chapter.innerHTML = '';
        if (title) {
          chapter.append(document.createTextNode(title));
          if (subtitle) {
            const s = document.createElement('small');
            s.textContent = subtitle;
            chapter.append(s);
          }
        }
        chapter.style.opacity = title ? '1' : '0';
      }
    };
    // Frameworks that replace <html> children during hydration would drop us.
    setInterval(() => {
      if (!cursor.isConnected) document.documentElement.append(style, cursor, caption, chapter);
    }, 400);
  };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', install);
  else install();
})
