/* ═══════════════════════════════════════════════════════════
   SWEAT BOX — main.js
   Handles:
     1. Nav — scroll glass effect + burger menu
     2. SideRays WebGL background (OGL-based, from SideRays.jsx)
     3. Scroll reveal (IntersectionObserver)
     4. Marquee pause on hover
     5. Form — validation + submit feedback
     6. Smooth anchor scroll offset (fixed nav)
═══════════════════════════════════════════════════════════ */

'use strict';

/* ── 1. NAV ────────────────────────────────────────────── */
(function initNav() {
  const nav        = document.getElementById('nav');
  const burger     = document.getElementById('burger');
  const mobileMenu = document.getElementById('mobileMenu');

  // Scroll → frosted glass
  const onScroll = () => {
    nav.classList.toggle('scrolled', window.scrollY > 40);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll(); // run once on load

  // Burger toggle
  burger.addEventListener('click', () => {
    const isOpen = burger.classList.toggle('open');
    mobileMenu.classList.toggle('open', isOpen);
    burger.setAttribute('aria-expanded', isOpen);
    document.body.style.overflow = isOpen ? 'hidden' : '';
  });

  // Close mobile menu on link click
  mobileMenu.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      burger.classList.remove('open');
      mobileMenu.classList.remove('open');
      burger.setAttribute('aria-expanded', false);
      document.body.style.overflow = '';
    });
  });
})();


/* ── 2. SMOOTH SCROLL WITH NAV OFFSET ─────────────────── */
(function initSmoothScroll() {
  const navHeight = () => document.getElementById('nav').offsetHeight;

  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', e => {
      const target = document.querySelector(anchor.getAttribute('href'));
      if (!target) return;
      e.preventDefault();
      const top = target.getBoundingClientRect().top + window.scrollY - navHeight();
      window.scrollTo({ top, behavior: 'smooth' });
    });
  });
})();


/* ── 3. WEBGL SIDE RAYS BACKGROUND ────────────────────── */
(function initSideRays() {
  const container = document.getElementById('heroRays');
  if (!container) return;

  /* ── helpers ── */
  const hexToRgb = hex => {
    const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return m
      ? [parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255]
      : [1, 1, 1];
  };

  /* ── config (mirrors SideRays defaults + Sweat Box palette) ── */
  const cfg = {
    speed:      2.5,
    rayColor1:  '#EAB308',   // yellow — primary accent
    rayColor2:  '#96c8ff',   // blue   — secondary accent
    intensity:  2,
    spread:     2,
    tilt:       0,
    saturation: 1.5,
    blend:      0.75,
    falloff:    1.6,
    opacity:    1.0,
    // origin: top-right → flipX=0, flipY=0
    flipX:      0,
    flipY:      0,
  };

  /* ── WebGL setup ── */
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'width:100%;height:100%;display:block;';
  container.appendChild(canvas);

  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: false });
  if (!gl) return; // WebGL not supported — silent fallback

  /* ── Shaders ── */
  const vertSrc = `
    attribute vec2 a_position;
    void main() {
      gl_Position = vec4(a_position, 0.0, 1.0);
    }
  `;

  const fragSrc = `
    precision highp float;

    uniform float iTime;
    uniform vec2  iResolution;
    uniform float iSpeed;
    uniform vec3  iRayColor1;
    uniform vec3  iRayColor2;
    uniform float iIntensity;
    uniform float iSpread;
    uniform float iFlipX;
    uniform float iFlipY;
    uniform float iTilt;
    uniform float iSaturation;
    uniform float iBlend;
    uniform float iFalloff;
    uniform float iOpacity;

    float rayStrength(vec2 src, vec2 refDir, vec2 coord, float sA, float sB, float spd) {
      vec2 toCoord = coord - src;
      float cosA = dot(normalize(toCoord), refDir);
      return clamp(
        (0.45 + 0.15 * sin(cosA * sA + iTime * spd)) +
        (0.30 + 0.20 * cos(-cosA * sB + iTime * spd)),
        0.0, 1.0) *
        clamp((iResolution.x - length(toCoord)) / iResolution.x, 0.5, 1.0);
    }

    void main() {
      vec2 fragCoord = gl_FragCoord.xy;
      if (iFlipX > 0.5) fragCoord.x = iResolution.x - fragCoord.x;
      if (iFlipY > 0.5) fragCoord.y = iResolution.y - fragCoord.y;

      vec2 coord  = vec2(fragCoord.x, iResolution.y - fragCoord.y);
      vec2 rayPos = vec2(iResolution.x * 1.1, -0.5 * iResolution.y);

      float rad = iTilt * 3.14159265 / 180.0;
      float cs  = cos(rad), sn = sin(rad);
      vec2  rel = coord - rayPos;
      vec2  tc  = vec2(rel.x*cs - rel.y*sn, rel.x*sn + rel.y*cs) + rayPos;

      float hs = iSpread * 0.275;
      vec2 dir1 = normalize(vec2(cos(0.785398 + hs), sin(0.785398 + hs)));
      vec2 dir2 = normalize(vec2(cos(0.785398 - hs), sin(0.785398 - hs)));

      vec4 r1 = vec4(iRayColor1, 1.0) * rayStrength(rayPos, dir1, tc, 36.2214, 21.11349, iSpeed);
      vec4 r2 = vec4(iRayColor2, 1.0) * rayStrength(rayPos, dir2, tc, 22.3991, 18.0234,  iSpeed * 0.2);

      vec4 color = r1 * (1.0 - iBlend) * 0.9 + r2 * iBlend * 0.9;

      float dist = length(fragCoord.xy - vec2(rayPos.x, iResolution.y - rayPos.y)) / iResolution.y;
      float bri  = iIntensity * 0.4 / pow(max(dist, 0.001), iFalloff);
      color.rgb *= bri;

      float gray = dot(color.rgb, vec3(0.299, 0.587, 0.114));
      color.rgb  = mix(vec3(gray), color.rgb, iSaturation);

      color.a    = max(color.r, max(color.g, color.b)) * iOpacity;
      gl_FragColor = color;
    }
  `;

  /* ── compile helper ── */
  function compileShader(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.warn('Shader error:', gl.getShaderInfoLog(s));
      gl.deleteShader(s);
      return null;
    }
    return s;
  }

  const vert = compileShader(gl.VERTEX_SHADER,   vertSrc);
  const frag = compileShader(gl.FRAGMENT_SHADER, fragSrc);
  if (!vert || !frag) return;

  const program = gl.createProgram();
  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('Program link error:', gl.getProgramInfoLog(program));
    return;
  }
  gl.useProgram(program);

  /* ── full-screen triangle ── */
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
  const posLoc = gl.getAttribLocation(program, 'a_position');
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

  /* ── uniform locations ── */
  const U = {};
  [
    'iTime','iResolution','iSpeed','iRayColor1','iRayColor2',
    'iIntensity','iSpread','iFlipX','iFlipY','iTilt',
    'iSaturation','iBlend','iFalloff','iOpacity'
  ].forEach(name => { U[name] = gl.getUniformLocation(program, name); });

  /* ── set static uniforms ── */
  gl.uniform1f(U.iSpeed,      cfg.speed);
  gl.uniform3fv(U.iRayColor1, hexToRgb(cfg.rayColor1));
  gl.uniform3fv(U.iRayColor2, hexToRgb(cfg.rayColor2));
  gl.uniform1f(U.iIntensity,  cfg.intensity);
  gl.uniform1f(U.iSpread,     cfg.spread);
  gl.uniform1f(U.iFlipX,      cfg.flipX);
  gl.uniform1f(U.iFlipY,      cfg.flipY);
  gl.uniform1f(U.iTilt,       cfg.tilt);
  gl.uniform1f(U.iSaturation, cfg.saturation);
  gl.uniform1f(U.iBlend,      cfg.blend);
  gl.uniform1f(U.iFalloff,    cfg.falloff);
  gl.uniform1f(U.iOpacity,    cfg.opacity);

  /* ── WebGL blending for alpha compositing ── */
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  /* ── resize ── */
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  function resize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    canvas.width  = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.iResolution, canvas.width, canvas.height);
  }

  window.addEventListener('resize', resize, { passive: true });
  resize();

  /* ── render loop — pauses when hero off screen ── */
  let rafId = null;
  let isVisible = true;

  const observer = new IntersectionObserver(entries => {
    isVisible = entries[0].isIntersecting;
    if (isVisible && !rafId) rafId = requestAnimationFrame(loop);
  }, { threshold: 0.05 });
  observer.observe(container);

  function loop(t) {
    if (!isVisible) { rafId = null; return; }
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(U.iTime, t * 0.001);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    rafId = requestAnimationFrame(loop);
  }

  rafId = requestAnimationFrame(loop);

  /* ── cleanup on page hide ── */
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(rafId);
      rafId = null;
    } else if (isVisible) {
      rafId = requestAnimationFrame(loop);
    }
  });
})();


/* ── 4. SCROLL REVEAL ──────────────────────────────────── */
(function initReveal() {
  // Add .reveal to every section child that should animate in
  const targets = document.querySelectorAll(
    '.program-card, .pricing-card, ' +
    '.testimonial-card, .why__pillar, .why__sub-stat, ' +
    '.contact__item, .section__header'
  );

  targets.forEach((el, i) => {
    el.classList.add('reveal');
    // Stagger siblings within the same grid
    el.style.transitionDelay = `${(i % 3) * 0.1}s`;
  });

  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target); // animate once
      }
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -3% 0px' });

  targets.forEach(el => observer.observe(el));
})();


/* ── 5. MARQUEE PAUSE ON HOVER ─────────────────────────── */
(function initMarquee() {
  const track = document.querySelector('.marquee__track');
  if (!track) return;
  track.addEventListener('mouseenter', () => {
    track.style.animationPlayState = 'paused';
  });
  track.addEventListener('mouseleave', () => {
    track.style.animationPlayState = 'running';
  });
})();


/* ── 6. CONTACT FORM ───────────────────────────────────── */
(function initForm() {
  const btn       = document.getElementById('submitBtn');
  const nameInput = document.getElementById('name');
  const emailInput= document.getElementById('email');
  const progInput = document.getElementById('program');
  if (!btn) return;

  const validate = () => {
    const name    = nameInput.value.trim();
    const email   = emailInput.value.trim();
    const program = progInput.value;
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

    if (!name) {
      shake(nameInput);
      nameInput.focus();
      return false;
    }
    if (!emailOk) {
      shake(emailInput);
      emailInput.focus();
      return false;
    }
    if (!program) {
      shake(progInput);
      progInput.focus();
      return false;
    }
    return true;
  };

  btn.addEventListener('click', () => {
    if (!validate()) return;

    // Simulate submission
    btn.disabled = true;
    btn.textContent = 'Sending…';

    setTimeout(() => {
      btn.textContent = '✓ You\'re in! We\'ll be in touch.';
      btn.style.background = '#22c55e';
      btn.style.color = '#fff';
      nameInput.value  = '';
      emailInput.value = '';
      progInput.value  = '';

      setTimeout(() => {
        btn.disabled = false;
        btn.textContent = 'Claim My Free Trial';
        btn.style.background = '';
        btn.style.color = '';
      }, 4000);
    }, 1200);
  });

  // Inline error clear on input
  [nameInput, emailInput, progInput].forEach(el => {
    el.addEventListener('input', () => el.style.borderColor = '');
    el.addEventListener('change', () => el.style.borderColor = '');
  });
})();


/* ── 7. SHAKE ANIMATION (form validation) ──────────────── */
function shake(el) {
  el.style.borderColor = '#ef4444';
  el.animate([
    { transform: 'translateX(0)' },
    { transform: 'translateX(-0.35rem)' },
    { transform: 'translateX(0.35rem)' },
    { transform: 'translateX(-0.25rem)' },
    { transform: 'translateX(0.25rem)' },
    { transform: 'translateX(0)' },
  ], { duration: 350, easing: 'ease-in-out' });
}


/* ── 8. ACTIVE NAV LINK HIGHLIGHT ON SCROLL ────────────── */
(function initActiveNav() {
  const sections = document.querySelectorAll('section[id]');
  const links    = document.querySelectorAll('.nav__links a, .nav__mobile a');

  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const id = entry.target.id;
      links.forEach(link => {
        const active = link.getAttribute('href') === `#${id}`;
        link.style.color = active ? 'var(--yellow)' : '';
      });
    });
  }, { rootMargin: '-40% 0px -55% 0px' });

  sections.forEach(s => observer.observe(s));
})();

/* ── 9. PHONE VIDEO LOADER ─────────────────────────────── */
(function initPhoneVideo() {
  const video  = document.getElementById('phoneVideo');
  const loader = document.getElementById('phoneLoader');
  if (!video || !loader) return;

  const reveal = () => {
    video.classList.add('ready');
    loader.classList.add('hidden');
  };

  if (video.readyState >= 3) {
    reveal();
  } else {
    video.addEventListener('canplay', reveal);
  }
})();


/* ── 10. BOUNCE CARDS GALLERY ──────────────────────────── */
(function initBounceCards() {
  const container = document.getElementById('bounceCards');
  if (!container || typeof gsap === 'undefined') return;

  const cards = Array.from(container.querySelectorAll('.bc-card'));
  const w = window.innerWidth;
  const isSm = w <= 480;
  const isMd = w <= 768;
  const isLg = w <= 900;

  const transformStyles = isSm ? [
    'rotate(5deg) translate(-90px)',
    'rotate(-3deg) translate(-50px)',
    'rotate(4deg) translate(-15px)',
    'rotate(-4deg) translate(20px)',
    'rotate(3deg) translate(55px)',
    'rotate(-5deg) translate(95px)'
  ] : isMd ? [
    'rotate(5deg) translate(-120px)',
    'rotate(-3deg) translate(-65px)',
    'rotate(4deg) translate(-20px)',
    'rotate(-4deg) translate(28px)',
    'rotate(3deg) translate(72px)',
    'rotate(-5deg) translate(125px)'
  ] : isLg ? [
    'rotate(5deg) translate(-150px)',
    'rotate(-3deg) translate(-80px)',
    'rotate(4deg) translate(-25px)',
    'rotate(-4deg) translate(33px)',
    'rotate(3deg) translate(88px)',
    'rotate(-5deg) translate(155px)'
  ] : [
    'rotate(5deg) translate(-180px)',
    'rotate(-3deg) translate(-100px)',
    'rotate(4deg) translate(-30px)',
    'rotate(-4deg) translate(40px)',
    'rotate(3deg) translate(110px)',
    'rotate(-5deg) translate(185px)'
  ];

  /* ── bounce in when section scrolls into view ── */
  const observer = new IntersectionObserver(entries => {
    if (!entries[0].isIntersecting) return;
    observer.unobserve(container);

    gsap.fromTo(cards,
      { scale: 0 },
      {
        scale: 1,
        stagger: 0.08,
        ease: 'elastic.out(1, 0.5)',
        delay: 0.3
      }
    );
  }, { threshold: 0.2 });

  observer.observe(container);

  /* ── hover push siblings ── */
  const getNoRotation = str =>
    str.replace(/rotate\([\s\S]*?\)/, 'rotate(0deg)');

  const getPushed = (str, offsetX) => {
    const match = str.match(/translate\(([-0-9.]+)px\)/);
    if (match) {
      const newX = parseFloat(match[1]) + offsetX;
      return str.replace(/translate\(([-0-9.]+)px\)/, `translate(${newX}px)`);
    }
    return `${str} translate(${offsetX}px)`;
  };

  cards.forEach((card, idx) => {
    card.addEventListener('mouseenter', () => {
      cards.forEach((c, i) => {
        gsap.killTweensOf(c);
        const base = transformStyles[i];
        if (i === idx) {
          gsap.to(c, { transform: getNoRotation(base), duration: 0.4, ease: 'back.out(1.4)', overwrite: 'auto' });
        } else {
          const offsetX = i < idx ? -160 : 160;
          const distance = Math.abs(idx - i);
          gsap.to(c, { transform: getPushed(base, offsetX), duration: 0.4, ease: 'back.out(1.4)', delay: distance * 0.05, overwrite: 'auto' });
        }
      });
    });

    card.addEventListener('mouseleave', () => {
      cards.forEach((c, i) => {
        gsap.killTweensOf(c);
        gsap.to(c, { transform: transformStyles[i], duration: 0.4, ease: 'back.out(1.4)', overwrite: 'auto' });
      });
    });
  });
})();


/* ── 11. PAGE LOADER ───────────────────────────────────── */
(function initLoader() {
  const loader = document.getElementById('pageLoader');
  if (!loader) return;

  window.addEventListener('load', () => {
    const hide = () => {
      window.scrollTo({ top: 0, behavior: 'instant' });
      loader.classList.add('hidden');
      document.body.style.overflow = '';
    };

    if (typeof gsap !== 'undefined') {
      setTimeout(hide, 800);
    } else {
      const script = document.querySelector('script[src*="gsap"]');
      if (script) {
        script.addEventListener('load', () => setTimeout(hide, 800));
      } else {
        setTimeout(hide, 800);
      }
    }
  });

  // Lock scroll while loading
  document.body.style.overflow = 'hidden';
})();