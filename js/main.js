(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  // Restart a one-shot CSS animation class.
  function replay(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  /* ---------- Announcement bar ---------- */
  const announce = document.querySelector(".announce");
  if (announce) {
    announce.querySelector(".announce__close").addEventListener("click", () => {
      announce.style.marginTop = `-${announce.offsetHeight}px`;
      announce.classList.add("is-hidden");
    });
  }

  /* ---------- Nav: mobile drawer, scrolled state, progress line ---------- */
  const nav = document.querySelector(".nav");
  const burger = document.querySelector(".nav__burger");
  burger.addEventListener("click", () => {
    const open = nav.classList.toggle("is-open");
    burger.setAttribute("aria-expanded", open);
  });
  const toTop = document.querySelector(".to-top");
  const onNavScroll = () => {
    nav.classList.toggle("is-scrolled", window.scrollY > 10);
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const progress = max > 0 ? (window.scrollY / max).toFixed(4) : 0;
    nav.style.setProperty("--progress", progress);
    if (toTop) {
      toTop.style.setProperty("--progress", progress);
      toTop.classList.toggle("is-visible", window.scrollY > window.innerHeight * 0.8);
    }
  };
  if (toTop) {
    toTop.addEventListener("click", (e) => {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    });
  }
  window.addEventListener("scroll", onNavScroll, { passive: true });
  onNavScroll();
  nav.querySelectorAll(".nav__drawer a").forEach((a) =>
    a.addEventListener("click", () => nav.classList.remove("is-open"))
  );

  /* ---------- Hero headline: wrap words so they can rise in ---------- */
  const title = document.querySelector(".hero__title");
  if (title && !reduceMotion) {
    let i = 0;
    [...title.childNodes].forEach((node) => {
      if (node.nodeType !== Node.TEXT_NODE) return;
      const frag = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.append(" "); return; }
        const w = document.createElement("span");
        w.className = "w";
        w.innerHTML = `<span style="--i:${i++}"></span>`;
        w.firstChild.textContent = part;
        frag.append(w);
      });
      node.replaceWith(frag);
    });
  }

  /* ---------- Reveal on scroll (staggered per group) ---------- */
  const revealEls = document.querySelectorAll("[data-reveal]");
  if (reduceMotion || !("IntersectionObserver" in window)) {
    revealEls.forEach((el) => el.classList.add("is-in"));
  } else {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          const siblings = [...el.parentElement.children].filter((c) => c.hasAttribute("data-reveal"));
          const delay = Math.min(siblings.indexOf(el), 6) * 80;
          el.style.transitionDelay = `${delay}ms`;
          el.classList.add("is-in");
          // drop the stagger once revealed so hover transitions respond instantly
          setTimeout(() => (el.style.transitionDelay = ""), delay + 900);
          io.unobserve(el);
        });
      },
      { threshold: 0.15, rootMargin: "0px 0px -40px 0px" }
    );
    revealEls.forEach((el) => io.observe(el));
  }

  /* ---------- Parallax ----------
     Each [data-parallax="speed"] element moves relative to its parent's
     distance from a rest point: the viewport centre, or for anything already
     above the fold, its position at page load (so the hero starts untouched).
     Positive = drifts down, negative = drifts up. */
  const layers = [...document.querySelectorAll("[data-parallax]")].map((el) => ({
    el,
    speed: parseFloat(el.dataset.parallax) || 0,
    anchor: el.parentElement,
  }));

  let ticking = false;
  const update = () => {
    ticking = false;
    const vh = window.innerHeight;
    const damp = window.innerWidth < 700 ? 0.5 : 1;
    layers.forEach(({ el, speed, anchor }) => {
      const r = anchor.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) return;
      const center = r.top + r.height / 2;
      const docCenter = center + window.scrollY;
      const rest = docCenter < vh ? docCenter : vh / 2;
      const offset = (center - rest) * speed * damp;
      el.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
    });
  };
  const requestTick = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  };
  if (!reduceMotion) {
    window.addEventListener("scroll", requestTick, { passive: true });
    window.addEventListener("resize", requestTick);
    update();
  }

  /* ---------- Hero grid: squares light up under the cursor ----------
     Drawn on a canvas so individual cells can glow and fade. Idle cells also
     pulse now and then so touch screens get some life too. */
  const gridCanvas = document.querySelector(".hero__grid");
  if (gridCanvas) {
    const heroEl = gridCanvas.parentElement;
    const ctx = gridCanvas.getContext("2d");
    const CELL = 56;
    const lit = new Map(); // "col,row" → { a: 0..1, accent: bool }
    let w = 0, h = 0, ox = 0, dpr = 1, running = false, visible = true, lastCell = "";

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = heroEl.clientWidth;
      h = heroEl.clientHeight;
      gridCanvas.width = w * dpr;
      gridCanvas.height = h * dpr;
      ox = (w % CELL) / 2; // centre the grid horizontally
      draw();
    };

    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      // glowing cells
      lit.forEach((cell, key) => {
        const [c, r] = key.split(",").map(Number);
        const x = ox + c * CELL, y = r * CELL;
        // light orange (#F6A67A); idle "accent" pulses use a touch more of it
        const rgb = "246, 166, 122";
        const k = cell.accent ? 1.25 : 1;
        ctx.fillStyle = `rgba(${rgb}, ${(cell.a * 0.14 * k).toFixed(3)})`;
        ctx.fillRect(x + 1, y + 1, CELL - 1, CELL - 1);
        ctx.strokeStyle = `rgba(${rgb}, ${(cell.a * 0.4 * k).toFixed(3)})`;
        ctx.strokeRect(x + 0.5, y + 0.5, CELL, CELL);
      });
      // grid lines
      ctx.strokeStyle = "rgba(46, 49, 146, .07)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = ox; x <= w; x += CELL) { ctx.moveTo(Math.round(x) + 0.5, 0); ctx.lineTo(Math.round(x) + 0.5, h); }
      for (let y = 0; y <= h; y += CELL) { ctx.moveTo(0, y + 0.5); ctx.lineTo(w, y + 0.5); }
      ctx.stroke();
    };

    const light = (c, r, a, accent = false) => {
      const key = `${c},${r}`;
      const cur = lit.get(key);
      if (!cur || cur.a < a) lit.set(key, { a, accent: cur ? cur.accent || accent : accent });
      if (!running) { running = true; requestAnimationFrame(tick); }
    };

    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min(now - last, 64);
      last = now;
      lit.forEach((cell, key) => {
        cell.a -= dt / 1200; // fade over ~1.2s
        if (cell.a <= 0) lit.delete(key);
      });
      draw();
      if (lit.size && visible) requestAnimationFrame(tick);
      else running = false;
    };

    if (!reduceMotion) {
      heroEl.addEventListener("pointermove", (e) => {
        const r = gridCanvas.getBoundingClientRect();
        const c = Math.floor((e.clientX - r.left - ox) / CELL);
        const row = Math.floor((e.clientY - r.top) / CELL);
        const key = `${c},${row}`;
        if (key === lastCell) return;
        lastCell = key;
        light(c, row, 1);
        // a faint halo on the four neighbours
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dc, dr]) => light(c + dc, row + dr, 0.18));
      });
      heroEl.addEventListener("pointerleave", () => (lastCell = ""));

      // ambient pulses near the headline (where the mask keeps cells visible)
      setInterval(() => {
        if (!visible || document.hidden) return;
        const cols = Math.floor(w / CELL), rows = Math.floor((h * 0.55) / CELL);
        const c = Math.floor(cols * 0.15 + Math.random() * cols * 0.7);
        const r = Math.floor(1 + Math.random() * Math.max(rows - 1, 1));
        light(c, r, 0.5, Math.random() < 0.15);
      }, 2200);

      if ("IntersectionObserver" in window) {
        new IntersectionObserver(([en]) => {
          visible = en.isIntersecting;
          if (visible && lit.size && !running) { running = true; requestAnimationFrame(tick); }
        }).observe(heroEl);
      }
    }

    if ("ResizeObserver" in window) new ResizeObserver(resize).observe(heroEl);
    else window.addEventListener("resize", resize);
    resize();
  }

  /* ---------- Problem: hand the pay slip over to Apply360 ----------
     Plays the handover once, after the unpaid slip has had time to be read.
     Any press on the switch cancels it, so it never fights the visitor. */
  const stage = document.querySelector(".shift-stage");
  if (stage) {
    const shiftBtns = [...stage.querySelectorAll("[data-shift]")];
    const setShift = (mode) => {
      stage.classList.add("is-touched");
      stage.dataset.mode = mode;
      shiftBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.shift === mode)));
    };
    let handover;
    let shiftIO;
    shiftBtns.forEach((b) =>
      b.addEventListener("click", () => {
        clearTimeout(handover);
        if (shiftIO) shiftIO.disconnect();
        setShift(b.dataset.shift);
      })
    );
    if (!reduceMotion && "IntersectionObserver" in window) {
      shiftIO = new IntersectionObserver(([en]) => {
        clearTimeout(handover);
        if (!en.isIntersecting) return;
        handover = setTimeout(() => {
          shiftIO.disconnect();
          setShift("apply");
        }, 4000);
      }, { threshold: 0.6 });
      shiftIO.observe(stage);
    }
  }

  /* ---------- Africa map: only run the city ripples while it's on screen ---------- */
  const africaMap = document.querySelector(".africa__map");
  if (africaMap && "IntersectionObserver" in window) {
    new IntersectionObserver(([en]) => africaMap.classList.toggle("is-live", en.isIntersecting)).observe(africaMap);
  }

  /* ---------- First 100 seats ---------- */
  // Starts from the hand-set fallback on the banner, then asks /api/seats (Circle member count).
  // If the API is unreachable or not configured, the fallback number stays.
  const countUp = !reduceMotion && "IntersectionObserver" in window;
  const seats = document.querySelector(".seats");
  if (seats) {
    const applySeats = (filledRaw, totalRaw) => {
      const total = parseInt(totalRaw, 10) || 100;
      const filled = Math.min(Math.max(parseInt(filledRaw, 10) || 0, 0), total);
      const setSeat = (key, value) => {
        const el = seats.querySelector(`[data-seats="${key}"]`);
        if (!el) return;
        el.dataset.count = value;
        if (!countUp) el.textContent = value;          // no animation: show it straight away
        else if (el.dataset.counted) runCounter(el);  // already counted once: count to the new value
        // otherwise the count-up below picks up the new target when it scrolls into view
      };
      setSeat("filled", filled);
      setSeat("remaining", total - filled);
      seats.style.setProperty("--fill", (filled / total) * 100 + "%");
      const bar = seats.querySelector(".seats__bar");
      if (bar) { bar.setAttribute("aria-valuemax", total); bar.setAttribute("aria-valuenow", filled); }
    };
    applySeats(seats.dataset.seatsFilled, seats.dataset.seatsTotal);
    if (location.protocol !== "file:") {
      fetch("/api/seats", { headers: { Accept: "application/json" } })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (d && Number.isFinite(d.filled)) applySeats(d.filled, d.total); })
        .catch(() => {});
    }
  }

  /* ---------- Count-up numbers ---------- */
  const counters = document.querySelectorAll("[data-count]");
  const runCounter = (el) => {
    el.dataset.counted = "1";
    const target = parseFloat(el.dataset.count);
    const suffix = el.dataset.suffix || "";
    const start = performance.now();
    const step = (now) => {
      const p = Math.min((now - start) / 1600, 1);
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))) + suffix;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  if (countUp) {
    const cio = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        if (e.isIntersecting) { runCounter(e.target); cio.unobserve(e.target); }
      }),
      { threshold: 0.6 }
    );
    counters.forEach((c) => { c.textContent = "0" + (c.dataset.suffix || ""); cio.observe(c); });
  }

  /* ---------- Cursor-driven effects ---------- */
  if (finePointer && !reduceMotion) {
    // Hero cards tilt slightly toward the cursor
    document.querySelectorAll("[data-tilt]").forEach((card) => {
      card.addEventListener("pointermove", (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        card.style.setProperty("--ry", `${(x * 5).toFixed(2)}deg`);
        card.style.setProperty("--rx", `${(-y * 5).toFixed(2)}deg`);
      });
      card.addEventListener("pointerleave", () => {
        card.style.setProperty("--ry", "0deg");
        card.style.setProperty("--rx", "0deg");
      });
    });

    // Card spotlight follows the cursor
    document.querySelectorAll(".tile").forEach((card) => {
      card.addEventListener("pointermove", (e) => {
        const r = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${e.clientX - r.left}px`);
        card.style.setProperty("--my", `${e.clientY - r.top}px`);
      });
    });
  }

  /* ---------- Hire360: swipe the candidate card ---------- */
  const cand = document.getElementById("candCard");
  if (cand) {
    let busy = false;
    const status = document.getElementById("candStatus");

    // Sample deck for the demo (illustrative candidates, not real people). The first entry
    // matches the card's initial markup; the deck loops after the last one.
    const face = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&crop=faces&w=160&h=160&q=80`;
    const deck = [
      { name: "James Adeyemi", role: "Senior Data Analyst · Halden Analytics", photo: face("photo-1522529599102-193c0d76b5b6"), match: 91,
        meta: ["Atlanta, GA", "Remote-ready", "Authorised"], skills: ["SQL", "Python", "Tableau", "Power BI"],
        screenings: 4, percentile: 88, video: "58 seconds · recorded 3 days ago" },
      { name: "Amara Okafor", role: "Product Designer · Lumio Studio", photo: face("photo-1494790108377-be9c29b29330"), match: 94,
        meta: ["Toronto, ON", "Hybrid", "Authorised"], skills: ["Figma", "Prototyping", "UX Research", "Design Systems"],
        screenings: 5, percentile: 92, video: "1 minute 12 seconds · recorded yesterday" },
      { name: "Daniel Reyes", role: "Backend Engineer · Corvane Pay", photo: face("photo-1506794778202-cad84cf45f1d"), match: 86,
        meta: ["Austin, TX", "Remote-ready", "Needs sponsorship"], skills: ["Go", "PostgreSQL", "Kubernetes", "AWS"],
        screenings: 3, percentile: 81, video: "45 seconds · recorded 1 week ago" },
      { name: "Priya Sharma", role: "Marketing Manager · Brightwell Media", photo: face("photo-1544005313-94ddf0286df2"), match: 90,
        meta: ["London, UK", "On-site", "Authorised"], skills: ["SEO", "Lifecycle", "Email Automation", "Analytics"],
        screenings: 4, percentile: 85, video: "1 minute · recorded 2 days ago" },
      { name: "Marcus Bell", role: "Customer Success Lead · Tidewell", photo: face("photo-1500648767791-00dcc994a43e"), match: 78,
        meta: ["Chicago, IL", "Hybrid", "Authorised"], skills: ["Onboarding", "CRM", "Retention", "SaaS"],
        screenings: 3, percentile: 74, video: "52 seconds · recorded 4 days ago" },
    ];
    let current = 0;

    const q = (s) => cand.querySelector(s);
    const ordinal = (n) => {
      const t = n % 100;
      if (t >= 11 && t <= 13) return `${n}th`;
      return `${n}${{ 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th"}`;
    };
    const render = (c) => {
      const img = q(".cand__avatar img");
      img.src = c.photo;
      img.alt = c.name;
      cand.setAttribute("aria-label", `Candidate: ${c.name}`);
      q(".cand__who strong").textContent = c.name;
      q(".cand__who span").textContent = c.role;
      const match = q(".match");
      match.style.setProperty("--t", c.match);
      match.setAttribute("aria-label", `${c.match}% match`);
      q(".cand__meta").replaceChildren(...c.meta.map((t) => Object.assign(document.createElement("span"), { textContent: t })));
      q(".cand__skills").replaceChildren(...c.skills.map((t) => Object.assign(document.createElement("li"), { textContent: t })));
      q(".cand__badge div > span").textContent =
        `Passed ${c.screenings} employer screenings · Assessment score ${ordinal(c.percentile)} percentile`;
      q(".cand__video div span").textContent = c.video;
    };
    // warm the next photos so swaps don't flash an empty avatar
    deck.slice(1).forEach((c) => { new Image().src = c.photo; });

    // Stamp → fly out → the next candidate rises from the stack.
    const decide = (shortlist) => {
      busy = true;
      if (status) status.textContent = `${deck[current].name} ${shortlist ? "shortlisted" : "passed"}.`;
      cand.classList.add(shortlist ? "is-shortlist" : "is-pass");
      setTimeout(() => cand.classList.add(shortlist ? "is-out-right" : "is-out-left"), 380);
      setTimeout(() => {
        current = (current + 1) % deck.length;
        render(deck[current]);
        cand.classList.remove("is-shortlist", "is-pass", "is-out-right", "is-out-left");
        cand.classList.add("is-in-back");
        void cand.offsetWidth;
        cand.classList.remove("is-in-back");
        busy = false;
      }, 830);
    };

    cand.querySelectorAll("[data-decision]").forEach((btn) =>
      btn.addEventListener("click", () => {
        if (!busy) decide(btn.dataset.decision === "shortlist");
      })
    );

    // Drag to swipe: follows the pointer with a slight tilt; commits past a distance
    // threshold or on a quick flick (velocity), otherwise springs back.
    const COMMIT_PX = 120, FLICK = 0.11;
    let drag = null;
    const clamp01 = (n) => Math.max(0, Math.min(1, n));
    const endDrag = () => {
      cand.classList.remove("is-dragging");
      cand.style.transform = "";
      cand.style.removeProperty("--short");
      cand.style.removeProperty("--pass");
    };

    cand.addEventListener("pointerdown", (e) => {
      if (busy || drag || e.button !== 0 || e.target.closest("button, a")) return;
      drag = { id: e.pointerId, x: e.clientX, t: performance.now(), dx: 0 };
      cand.classList.add("is-dragging");
      // keep receiving moves if the pointer leaves the card; harmless if capture isn't available
      try { cand.setPointerCapture(e.pointerId); } catch { /* no active pointer (e.g. synthetic) */ }
    });
    cand.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      drag.dx = e.clientX - drag.x;
      cand.style.transform = `translateX(${drag.dx}px) rotate(${(drag.dx * 0.05).toFixed(2)}deg)`;
      cand.style.setProperty("--short", clamp01(drag.dx / COMMIT_PX).toFixed(3));
      cand.style.setProperty("--pass", clamp01(-drag.dx / COMMIT_PX).toFixed(3));
    });
    const release = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const { dx, t } = drag;
      drag = null;
      const velocity = Math.abs(dx) / Math.max(performance.now() - t, 1);
      endDrag(); // re-enables transitions so the card animates from where it was dropped
      if (Math.abs(dx) >= COMMIT_PX || (velocity > FLICK && Math.abs(dx) > 24)) decide(dx > 0);
    };
    cand.addEventListener("pointerup", release);
    cand.addEventListener("pointercancel", release);
  }

  /* ---------- Benefits: take a seat on the founders' roll ----------
     Typing fills the open slot and echoes onto the badge; Enter (or leaving the field
     with a name) signs the roll and carries the name into the sign-up forms if empty. */
  const rollInput = document.getElementById("rollName");
  if (rollInput) {
    const slot = rollInput.closest(".roll__you");
    const echo = document.querySelector("[data-name-echo]");
    const rollStatus = document.getElementById("rollStatus");
    const clean = () => rollInput.value.replace(/\s+/g, " ").trim();

    const sync = () => {
      const name = clean();
      slot.classList.toggle("has-name", !!name);
      if (echo) {
        echo.textContent = name;
        echo.classList.toggle("is-shown", !!name);
      }
      if (!name) slot.classList.remove("is-signed");
    };
    const sign = () => {
      const name = clean();
      if (!name) return;
      slot.classList.remove("is-signed");
      void slot.offsetWidth; // replay the confirmation
      slot.classList.add("is-signed");
      if (rollStatus) rollStatus.textContent = `${name}, your seat is saved. You'll find your name pre-filled when you join.`;
      document.querySelectorAll("#c-first, #e-first").forEach((f) => { if (!f.value) f.value = name.split(" ")[0]; });
    };

    rollInput.addEventListener("input", () => { slot.classList.remove("is-signed"); sync(); });
    rollInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); sign(); rollInput.blur(); }
      if (e.key === "Escape") { rollInput.value = ""; sync(); }
    });
    rollInput.addEventListener("blur", sign);
    sync();
  }

  /* ---------- Benefits: looping chat thread on "Interact with team" ----------
     Founder rows show a typing indicator before their bubble lands; member rows just
     appear. Runs only while the tile is on screen; reduced motion shows the full thread. */
  const chat = document.querySelector(".chat");
  if (chat) {
    const rows = [...chat.querySelectorAll(".chat__row")];
    if (reduceMotion || !("IntersectionObserver" in window)) {
      rows.forEach((r) => r.classList.add("is-on"));
    } else {
      let timers = [], running = false;
      const later = (fn, ms) => timers.push(setTimeout(fn, ms));
      const stop = () => { timers.forEach(clearTimeout); timers = []; running = false; };
      const play = () => {
        running = true;
        chat.classList.remove("is-resetting");
        rows.forEach((r) => r.classList.remove("is-on", "is-typing"));
        let t = 500;
        rows.forEach((r) => {
          if (r.classList.contains("chat__row--them")) {
            later(() => r.classList.add("is-typing"), t);
            t += 1100;
            later(() => { r.classList.remove("is-typing"); r.classList.add("is-on"); }, t);
          } else {
            later(() => r.classList.add("is-on"), t);
          }
          t += 1000;
        });
        // hold the finished thread, fade it, then start again
        later(() => chat.classList.add("is-resetting"), t + 2200);
        later(play, t + 2600);
      };
      new IntersectionObserver(([en]) => {
        if (en.isIntersecting && !running) play();
        else if (!en.isIntersecting && running) stop();
      }, { threshold: 0.4 }).observe(chat);
    }
  }

  /* ---------- Join: candidate / employer tabs ---------- */
  const seg = document.querySelector(".seg");
  const tabs = seg ? seg.querySelectorAll("[data-tab]") : [];
  const forms = document.querySelectorAll(".form[data-form]");
  const done = document.querySelector(".form-done");
  const setTab = (name) => {
    const tab = seg && seg.querySelector(`[data-tab="${name}"]`);
    if (!tab || tab.disabled) name = "candidate"; // employer sign-up is planned after launch
    seg.dataset.active = name;
    tabs.forEach((t) => {
      const on = t.dataset.tab === name;
      t.classList.toggle("is-active", on);
      t.setAttribute("aria-selected", on);
    });
    forms.forEach((f) => f.classList.toggle("is-active", f.dataset.form === name));
    if (done) done.hidden = true;
  };
  tabs.forEach((t) => t.addEventListener("click", () => setTab(t.dataset.tab)));
  // Hero / audience buttons preselect the matching tab
  document.querySelectorAll("[data-join]").forEach((link) =>
    link.addEventListener("click", () => setTab(link.dataset.join))
  );

  /* ---------- Join: validation + submit ----------
     There is no backend yet: a valid submission shows the confirmation state only.
     Hook the real endpoint up in the submit handler below. */
  // Flag invalid fields inside `scope`; returns the first bad control (or null).
  const validate = (scope) => {
    let firstBad = null;
    scope.querySelectorAll("input, select, textarea").forEach((el) => {
      const wrap = el.closest(".field, .check");
      const bad = !el.checkValidity();
      if (wrap) {
        wrap.classList.remove("is-error");
        if (bad) { void wrap.offsetWidth; wrap.classList.add("is-error"); }
      }
      if (bad && !firstBad) firstBad = el;
    });
    return firstBad;
  };

  forms.forEach((form) => {
    const steps = [...form.querySelectorAll(".step")];
    const dots = [...form.querySelectorAll(".stepper li")];
    const last = steps.length;

    const goTo = (n, back = false) => {
      form.dataset.step = n;
      form.classList.toggle("is-back", back);
      steps.forEach((s, i) => s.classList.toggle("is-active", i === n - 1));
      dots.forEach((d, i) => {
        d.classList.toggle("is-done", i < n - 1);
        d.classList.toggle("is-current", i === n - 1);
        d.setAttribute("aria-current", i === n - 1 ? "step" : "false");
      });
      const first = steps[n - 1].querySelector("input, select, textarea");
      if (first && !back) first.focus({ preventScroll: true });
    };
    form.reset = ((reset) => () => { reset.call(form); goTo(1); })(form.reset);

    const next = () => {
      const n = +form.dataset.step;
      const bad = validate(steps[n - 1]);
      if (bad) { bad.focus(); return false; }
      if (n < last) goTo(n + 1);
      return true;
    };

    form.querySelector("[data-next]").addEventListener("click", next);
    form.querySelector("[data-prev]").addEventListener("click", () => goTo(Math.max(1, +form.dataset.step - 1), true));
    // completed steps in the progress bar are clickable
    dots.forEach((d, i) => d.addEventListener("click", () => {
      if (i < +form.dataset.step - 1) goTo(i + 1, true);
    }));

    form.addEventListener("input", (e) => {
      const wrap = e.target.closest(".field, .check");
      if (wrap && e.target.checkValidity()) wrap.classList.remove("is-error");
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      // Enter on an earlier step just advances
      if (+form.dataset.step < last) { next(); return; }
      const bad = validate(form);
      if (bad) {
        goTo(steps.findIndex((s) => s.contains(bad)) + 1, true);
        bad.focus();
        return;
      }

      // TODO: send new FormData(form) to the sign-up endpoint.
      const name = form.querySelector("[name=first_name]").value.trim();
      done.querySelector("[data-name]").textContent = name || "friend";
      form.classList.remove("is-active");
      done.hidden = false;
      form.reset();
    });
  });

  /* ---------- Cookie consent ----------
     Choice is kept in localStorage. Non-essential scripts should wait for it:
       window.w360Consent?.analytics  or  addEventListener("w360:consent", e => e.detail) */
  const cookie = document.querySelector(".cookie");
  if (cookie) {
    const KEY = "w360-cookie-consent";
    const prefs = cookie.querySelector("#cookiePrefs");
    const customizeBtn = cookie.querySelector('[data-cookie="customize"]');
    const saveBtn = cookie.querySelector('[data-cookie="save"]');
    const box = (name) => cookie.querySelector(`input[name="${name}"]`);

    const read = () => {
      try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
    };
    const apply = (consent) => {
      window.w360Consent = consent;
      window.dispatchEvent(new CustomEvent("w360:consent", { detail: consent }));
    };
    const showPrefs = (on) => {
      prefs.hidden = !on;
      saveBtn.hidden = !on;
      customizeBtn.hidden = on;
      customizeBtn.setAttribute("aria-expanded", on);
    };
    const open = (withPrefs = false) => {
      const saved = read();
      box("analytics").checked = !!(saved && saved.analytics);
      box("marketing").checked = !!(saved && saved.marketing);
      showPrefs(withPrefs);
      cookie.hidden = false;
      requestAnimationFrame(() => requestAnimationFrame(() => cookie.classList.add("is-open")));
    };
    const close = () => {
      cookie.classList.remove("is-open");
      setTimeout(() => (cookie.hidden = true), reduceMotion ? 0 : 450);
    };
    const save = (analytics, marketing) => {
      const consent = { necessary: true, analytics, marketing, date: new Date().toISOString(), version: 1 };
      try { localStorage.setItem(KEY, JSON.stringify(consent)); } catch { /* storage blocked: applies for this visit only */ }
      apply(consent);
      close();
    };

    cookie.querySelector('[data-cookie="accept"]').addEventListener("click", () => save(true, true));
    cookie.querySelector('[data-cookie="reject"]').addEventListener("click", () => save(false, false));
    customizeBtn.addEventListener("click", () => showPrefs(true));
    saveBtn.addEventListener("click", () => save(box("analytics").checked, box("marketing").checked));
    document.querySelectorAll("[data-cookie-settings]").forEach((b) => b.addEventListener("click", () => open(true)));

    const saved = read();
    if (saved) apply(saved);
    else setTimeout(() => open(false), 1200);
  }

  /* ---------- FAQ: animate open/close height; only one open at a time ---------- */
  const faqs = document.querySelectorAll(".faq__list details");
  const animateDetails = (d, open) => {
    const summary = d.querySelector("summary");
    const start = d.offsetHeight;
    if (open) d.open = true;
    const end = open ? d.scrollHeight : summary.offsetHeight;
    if (reduceMotion) { d.open = open; return; }
    d.animate({ height: [`${start}px`, `${end}px`] }, { duration: 320, easing: "cubic-bezier(.2,.7,.2,1)" })
      .onfinish = () => { if (!open) d.open = false; };
  };
  faqs.forEach((d) => {
    d.querySelector("summary").addEventListener("click", (e) => {
      e.preventDefault();
      const willOpen = !d.open;
      if (willOpen) faqs.forEach((o) => o !== d && o.open && animateDetails(o, false));
      animateDetails(d, willOpen);
    });
  });
})();
