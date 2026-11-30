/* Kareya Holdings — interactions & motion (no dependencies) */
(function () {
  "use strict";

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var range = function (p, a, b) { return clamp((p - a) / (b - a), 0, 1); };
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };

  document.addEventListener("DOMContentLoaded", init);

  function init() {
    var yearEl = $("[data-year]");
    if (yearEl) yearEl.textContent = new Date().getFullYear();

    setupAnchors();
    setupNav();
    setupMenu();
    setupReveal();
    setupWords();
    setupCounters();
    setupGrid();
    setupFilters();
    setupCopy();
    if (finePointer && !reduce) {
      setupCursor();
      setupMagnetic();
      setupSpotlight();
    }
    setupScroll();
  }

  /* ---------------- In-page anchors: own smooth scroll ----------------
     Native `scroll-behavior: smooth` gets cancelled in some browsers/webviews
     (the page simply doesn't move), so anchors are scrolled with rAF instead. */
  var scrollAnim = null;
  function scrollToY(target) {
    var startY = window.scrollY;
    var dist = target - startY;
    if (scrollAnim) cancelAnimationFrame(scrollAnim);
    if (reduce || Math.abs(dist) < 2) {
      window.scrollTo(0, target);
      return;
    }
    // Longer trips get a little more time, clamped so it never drags
    var dur = clamp(Math.abs(dist) / 6, 500, 1200);
    var start = performance.now();
    var ease = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
    var cancel = function () {
      if (scrollAnim) cancelAnimationFrame(scrollAnim);
      scrollAnim = null;
      window.removeEventListener("wheel", cancel);
      window.removeEventListener("touchstart", cancel);
    };
    window.addEventListener("wheel", cancel, { passive: true });
    window.addEventListener("touchstart", cancel, { passive: true });
    // Safety net: if frames are throttled (hidden tab, busy webview), land anyway
    setTimeout(function () {
      if (scrollAnim && Math.abs(window.scrollY - target) > 2) {
        cancel();
        window.scrollTo(0, target);
      }
    }, dur + 400);
    (function step(now) {
      var t = clamp((now - start) / dur, 0, 1);
      window.scrollTo(0, Math.round(startY + dist * ease(t)));
      if (t < 1) scrollAnim = requestAnimationFrame(step);
      else cancel();
    })(start);
  }

  function setupAnchors() {
    document.documentElement.style.scrollBehavior = "auto";
    document.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      var id = a.getAttribute("href").slice(1);
      var el = id === "top" || id === "" ? null : document.getElementById(id);
      if (id && id !== "top" && !el) return;
      e.preventDefault();
      var y = el ? el.getBoundingClientRect().top + window.scrollY : 0;
      scrollToY(Math.max(0, Math.round(y)));
      if (history.replaceState) history.replaceState(null, "", id && id !== "top" ? "#" + id : location.pathname);
      if (el) {
        el.setAttribute("tabindex", "-1");
        el.focus({ preventScroll: true });
      }
    });
  }

  /* ---------------- Nav: hide on scroll down, active section pill ---------------- */
  var nav, navPill, navLinks;
  function setupNav() {
    nav = $("[data-nav]");
    navPill = $(".nav__pill");
    navLinks = $$("[data-link]");

    var sections = navLinks
      .map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); })
      .filter(Boolean);

    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          setActive(e.target.id);
        });
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );
    sections.forEach(function (s) { io.observe(s); });

    // Clear the pill while in the hero
    var hero = $(".hero");
    if (hero) {
      new IntersectionObserver(
        function (entries) { if (entries[0].isIntersecting) setActive(null); },
        { rootMargin: "-45% 0px -50% 0px" }
      ).observe(hero);
    }

    window.addEventListener("resize", function () {
      var a = $(".nav__links a.is-active");
      if (a) movePill(a);
    });
  }

  function setActive(id) {
    var current = null;
    navLinks.forEach(function (a) {
      var on = id && a.getAttribute("href") === "#" + id;
      a.classList.toggle("is-active", !!on);
      if (on) current = a;
    });
    if (current) movePill(current);
    else if (navPill) navPill.style.setProperty("--o", "0");
  }

  function movePill(a) {
    if (!navPill) return;
    navPill.style.setProperty("--l", a.offsetLeft + "px");
    navPill.style.setProperty("--w", a.offsetWidth + "px");
    navPill.style.setProperty("--o", "1");
  }

  /* ---------------- Mobile menu ---------------- */
  function setupMenu() {
    var toggle = $(".nav__toggle");
    var menu = $("#menu");
    if (!toggle || !menu) return;

    function set(open) {
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      menu.classList.toggle("is-open", open);
      menu.setAttribute("aria-hidden", String(!open));
      document.body.style.overflow = open ? "hidden" : "";
      if (open) nav.classList.remove("is-hidden");
    }
    toggle.addEventListener("click", function () {
      set(toggle.getAttribute("aria-expanded") !== "true");
    });
    $$("a", menu).forEach(function (a) {
      a.addEventListener("click", function () { set(false); });
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && menu.classList.contains("is-open")) {
        set(false);
        toggle.focus();
      }
    });
  }

  /* ---------------- Scroll reveal ---------------- */
  function setupReveal() {
    var els = $$("[data-reveal]");
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
        });
      },
      { rootMargin: "0px 0px -12% 0px" }
    );
    els.forEach(function (el) { io.observe(el); });
  }

  /* ---------------- Description: words light up with scroll ---------------- */
  var wordsEl, words = [];
  function setupWords() {
    wordsEl = $("[data-words]");
    if (!wordsEl) return;
    var text = wordsEl.textContent.trim().split(/\s+/);
    var highlight = ["Chatham,", "New", "Jersey."];
    wordsEl.setAttribute("aria-label", text.join(" "));
    wordsEl.innerHTML = "";
    text.forEach(function (w, i) {
      var s = document.createElement("span");
      s.className = "w" + (highlight.indexOf(w) > -1 ? " hl" : "");
      s.setAttribute("aria-hidden", "true");
      s.textContent = w;
      wordsEl.appendChild(s);
      if (i < text.length - 1) wordsEl.appendChild(document.createTextNode(" "));
      words.push(s);
    });
  }

  function updateWords(vh) {
    if (!wordsEl || reduce) return;
    var r = wordsEl.getBoundingClientRect();
    // 0 when the block's top hits 85% of the viewport, 1 when its bottom reaches 45%
    var p = range(vh * 0.85 - r.top, 0, vh * 0.4 + r.height);
    var lit = Math.round(p * words.length);
    for (var i = 0; i < words.length; i++) {
      var on = i < lit;
      if (words[i]._on !== on) {
        words[i]._on = on;
        words[i].classList.toggle("is-lit", on);
      }
    }
  }

  /* ---------------- Counters ---------------- */
  function setupCounters() {
    var els = $$("[data-count]");
    if (reduce) return;
    els.forEach(function (el) { el.textContent = "0"; });
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          io.unobserve(e.target);
          var el = e.target;
          var to = parseInt(el.getAttribute("data-count"), 10);
          var dur = 1400;
          var start = performance.now() + 200;
          (function tick(now) {
            var t = clamp((now - start) / dur, 0, 1);
            el.textContent = String(Math.round(easeOut(t) * to)).padStart(2, "0");
            if (t < 1) requestAnimationFrame(tick);
          })(start);
        });
      },
      { threshold: 0.6 }
    );
    els.forEach(function (el) { io.observe(el); });
  }

  /* ---------------- Portfolio grid entrance (wave by row/column) ---------------- */
  var cards = [];
  function setupGrid() {
    var grid = $("[data-grid]");
    if (!grid) return;
    cards = $$(".card", grid);

    var io = new IntersectionObserver(
      function (entries) {
        var batch = entries.filter(function (e) { return e.isIntersecting; }).map(function (e) { return e.target; });
        if (!batch.length) return;
        var cols = getComputedStyle(grid).gridTemplateColumns.split(" ").length;
        var firstRow = Math.floor(cards.indexOf(batch[0]) / cols);
        batch.forEach(function (card) {
          var i = cards.indexOf(card);
          var row = Math.floor(i / cols) - firstRow;
          var col = i % cols;
          // Shrinking gaps along the row read as a wave rather than a metronome
          var delay = row * 110 + Math.round(70 * Math.pow(col, 0.8));
          card.style.setProperty("--cd", (reduce ? 0 : delay) + "ms");
          card.classList.add("is-in");
          io.unobserve(card);
          setTimeout(function () { card.classList.add("was-in"); }, delay + 900);
        });
      },
      { rootMargin: "0px 0px -8% 0px" }
    );
    cards.forEach(function (c) { io.observe(c); });
  }

  /* ---------------- Portfolio filters ---------------- */
  function setupFilters() {
    var wrap = $(".filters");
    if (!wrap) return;
    var pill = $(".filters__pill", wrap);
    var buttons = $$("button", wrap);

    function place(btn) {
      pill.style.setProperty("--l", btn.offsetLeft + "px");
      pill.style.setProperty("--w", btn.offsetWidth + "px");
    }
    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var f = btn.getAttribute("data-filter");
        buttons.forEach(function (b) {
          var on = b === btn;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-pressed", String(on));
        });
        place(btn);
        cards.forEach(function (c) {
          c.classList.toggle("is-dim", f !== "all" && c.getAttribute("data-status") !== f);
        });
      });
    });
    var initial = $(".is-active", wrap);
    place(initial);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { place($(".is-active", wrap)); });
    window.addEventListener("resize", function () { place($(".is-active", wrap)); });
  }

  /* ---------------- Copy email ---------------- */
  var toastTimer;
  function toast(msg) {
    var t = $(".toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("is-on"); }, 2200);
  }

  function setupCopy() {
    $$("[data-copy]").forEach(function (btn) {
      var timer;
      btn.addEventListener("click", function () {
        var value = btn.getAttribute("data-copy");
        var done = function () {
          btn.classList.add("is-done");
          toast("Email address copied to clipboard");
          clearTimeout(timer);
          timer = setTimeout(function () { btn.classList.remove("is-done"); }, 2000);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(value).then(done, function () { toast(value); });
        } else {
          toast(value);
        }
      });
    });
  }

  /* ---------------- Custom cursor ---------------- */
  function setupCursor() {
    var c = $(".cursor");
    if (!c) return;
    var label = $(".cursor__label", c);
    var x = -100, y = -100, cx = -100, cy = -100, raf = null;

    function loop() {
      cx += (x - cx) * 0.22;
      cy += (y - cy) * 0.22;
      c.style.setProperty("--x", cx.toFixed(1) + "px");
      c.style.setProperty("--y", cy.toFixed(1) + "px");
      if (Math.abs(x - cx) > 0.1 || Math.abs(y - cy) > 0.1) raf = requestAnimationFrame(loop);
      else raf = null;
    }
    window.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse") return;
      x = e.clientX;
      y = e.clientY;
      c.classList.remove("is-hidden");
      if (!raf) raf = requestAnimationFrame(loop);
    }, { passive: true });
    document.addEventListener("mouseleave", function () { c.classList.add("is-hidden"); });

    document.addEventListener("pointerover", function (e) {
      var t = e.target;
      var card = t.closest && t.closest(".card");
      var interactive = t.closest && t.closest("a, button");
      var view = !!card && !card.classList.contains("is-dim");
      if (view) label.textContent = card.getAttribute("data-status") === "exited" ? "Exited" : "Active";
      c.classList.toggle("is-view", view);
      c.classList.toggle("is-big", !card && !!interactive);
    });

  }

  /* ---------------- Magnetic buttons ---------------- */
  function setupMagnetic() {
    $$("[data-magnetic]").forEach(function (el) {
      var target = el.classList.contains("contact__mail") ? $(".contact__arrow", el) : el;
      var strength = el.classList.contains("contact__mail") ? 0.35 : 0.25;
      el.addEventListener("pointermove", function (e) {
        var r = target.getBoundingClientRect();
        var dx = e.clientX - (r.left + r.width / 2);
        var dy = e.clientY - (r.top + r.height / 2);
        target.style.transition = "transform 200ms cubic-bezier(0.23, 1, 0.32, 1)";
        target.style.transform =
          "translate(" + (dx * strength).toFixed(1) + "px," + (dy * strength).toFixed(1) + "px)" +
          (target !== el ? " rotate(45deg)" : "");
      });
      el.addEventListener("pointerleave", function () {
        target.style.transition = "transform 600ms cubic-bezier(0.23, 1, 0.32, 1)";
        target.style.transform = "";
      });
    });
  }

  /* ---------------- Card spotlight ---------------- */
  function setupSpotlight() {
    cards.forEach(function (card) {
      card.addEventListener("pointermove", function (e) {
        var r = card.getBoundingClientRect();
        card.style.setProperty("--mx", e.clientX - r.left + "px");
        card.style.setProperty("--my", e.clientY - r.top + "px");
      });
    });
  }

  /* ---------------- Scroll-linked motion (one rAF per frame) ---------------- */
  function setupScroll() {
    var bar = $(".progress span");
    var heroMedia = $(".hero__media");
    var hero = $(".hero");
    var philo = $(".philo");
    var pMedia = $(".philo__media");
    var pImg = $(".philo__media img");
    var pShade = $(".philo__shade");
    var pInner = $(".philo__inner");
    var pRange = $(".range__bar span");
    var pDot = $(".range__bar");
    var approach = $(".approach");
    var track = $("[data-track]");
    var aBar = $(".approach__bar span");
    var nums = $$(".stage__num");
    var wide = window.matchMedia("(min-width: 901px)");
    var footer = $(".footer");
    var giant = $(".footer__giant");

    var lastY = window.scrollY;
    var ticking = false;

    function frame() {
      ticking = false;
      var y = window.scrollY;
      var vh = window.innerHeight;
      var max = document.documentElement.scrollHeight - vh;

      if (bar) bar.style.setProperty("--p", max > 0 ? (y / max).toFixed(4) : 0);

      // Nav: blur after leaving the top, hide while scrolling down, reveal on scroll up
      if (nav) {
        nav.classList.toggle("is-scrolled", y > 40);
        var menuOpen = $("#menu").classList.contains("is-open");
        if (!menuOpen && Math.abs(y - lastY) > 6) {
          nav.classList.toggle("is-hidden", y > lastY && y > vh * 0.6);
        }
      }
      lastY = y;

      updateWords(vh);

      if (reduce) return;

      // Hero parallax
      if (heroMedia && hero && y < hero.offsetHeight) {
        heroMedia.style.setProperty("--py", (y * 0.35).toFixed(1) + "px");
      }

      // Philosophy: image opens up, quote arrives, range fills
      if (philo) {
        var r = philo.getBoundingClientRect();
        var total = r.height - vh;
        var p = clamp(-r.top / total, 0, 1);
        var open = easeOut(range(p, 0, 0.45));
        // Approach phase: start opening a bit before the section pins
        var pre = range(vh - r.top, 0, vh);
        var o = Math.max(open, pre * 0.35);
        pMedia.style.setProperty("--ci", (18 * (1 - o)).toFixed(2) + "%");
        pMedia.style.setProperty("--cr", (32 * (1 - o)).toFixed(1) + "px");
        pImg.style.setProperty("--cs", (1.25 - 0.25 * o).toFixed(4));
        pShade.style.setProperty("--so", range(p, 0.15, 0.45).toFixed(3));
        pInner.style.setProperty("--to", easeOut(range(p, 0.25, 0.5)).toFixed(3));
        var rp = easeOut(range(p, 0.5, 0.9)).toFixed(3);
        pRange.style.setProperty("--rp", rp);
        pDot.style.setProperty("--rp", rp);
      }

      // Approach: vertical scroll drives the horizontal track
      if (approach && track && wide.matches) {
        var ar = approach.getBoundingClientRect();
        var ap = clamp(-ar.top / (ar.height - vh), 0, 1);
        var dist = Math.max(0, track.scrollWidth - window.innerWidth);
        track.style.setProperty("--tx", (-dist * ap).toFixed(1) + "px");
        aBar.style.setProperty("--ap", ap.toFixed(4));
        for (var n = 0; n < nums.length; n++) {
          nums[n].style.setProperty("--nx", ((ap - n / (nums.length - 1)) * 80).toFixed(1) + "px");
        }
      }

      // Footer wordmark rises in
      if (footer && giant) {
        var fr = footer.getBoundingClientRect();
        var fp = range(vh - fr.top, 0, fr.height);
        giant.style.setProperty("--fy", (30 * (1 - easeOut(fp))).toFixed(2) + "%");
      }
    }

    function onScroll() {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(frame);
      }
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    frame();
  }
})();
