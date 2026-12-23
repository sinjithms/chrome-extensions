/* Small progressive enhancements for the extension sites. No tracking, no network requests. */
(function () {
  "use strict";
  var root = document.documentElement;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* Theme toggle (the initial theme is set by a tiny inline script in <head>) */
  document.querySelectorAll("[data-theme-toggle]").forEach(function (btn) {
    var sync = function () {
      var dark = root.getAttribute("data-theme") === "dark";
      btn.setAttribute("aria-pressed", String(dark));
      btn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
    };
    sync();
    btn.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("theme", next); } catch (e) { /* storage blocked */ }
      sync();
    });
  });

  /* Nav: shrink on scroll, mobile menu */
  var nav = document.querySelector(".nav");
  if (nav) {
    var onScroll = function () { nav.classList.toggle("scrolled", window.scrollY > 24); };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    var menu = nav.querySelector(".menu");
    if (menu) {
      menu.addEventListener("click", function () {
        var open = nav.classList.toggle("open");
        menu.setAttribute("aria-expanded", String(open));
      });
      nav.querySelectorAll("ul a").forEach(function (a) {
        a.addEventListener("click", function () {
          nav.classList.remove("open");
          menu.setAttribute("aria-expanded", "false");
        });
      });
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && nav.classList.contains("open")) {
          nav.classList.remove("open");
          menu.setAttribute("aria-expanded", "false");
          menu.focus();
        }
      });
    }
  }

  /* Scroll reveal */
  var rv = document.querySelectorAll(".rv");
  if (reduce || !("IntersectionObserver" in window)) {
    rv.forEach(function (el) { el.classList.add("in"); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    rv.forEach(function (el) { io.observe(el); });
  }

  /* 3D tilt on the hero screenshot */
  if (finePointer && !reduce) {
    document.querySelectorAll("[data-tilt]").forEach(function (el) {
      var frame = el.querySelector(".frame");
      if (!frame) return;
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - 0.5;
        var y = (e.clientY - r.top) / r.height - 0.5;
        frame.style.setProperty("--ry", (x * 14).toFixed(2) + "deg");
        frame.style.setProperty("--rx", (-y * 10).toFixed(2) + "deg");
      });
      el.addEventListener("pointerleave", function () {
        frame.style.removeProperty("--ry");
        frame.style.removeProperty("--rx");
      });
    });
  }

  /* Spotlight that follows the pointer on cards */
  if (finePointer) {
    document.querySelectorAll(".card").forEach(function (c) {
      c.addEventListener("pointermove", function (e) {
        var r = c.getBoundingClientRect();
        c.style.setProperty("--mx", (e.clientX - r.left) + "px");
        c.style.setProperty("--my", (e.clientY - r.top) + "px");
      });
    });
  }

  /* Steps: fill the line as you scroll */
  var steps = document.querySelector(".steps");
  if (steps) {
    var items = steps.querySelectorAll("li");
    var bar = steps.querySelector(".progress");
    var tick = function () {
      var r = steps.getBoundingClientRect();
      var mid = window.innerHeight * 0.6;
      var p = Math.min(1, Math.max(0, (mid - r.top) / r.height));
      if (bar) bar.style.setProperty("--p", reduce ? 1 : p.toFixed(3));
      items.forEach(function (li) {
        li.classList.toggle("done", reduce || li.getBoundingClientRect().top < mid);
      });
    };
    window.addEventListener("scroll", tick, { passive: true });
    window.addEventListener("resize", tick);
    tick();
  }

  /* Screenshot rail: buttons, dots, lightbox */
  document.querySelectorAll(".gallery").forEach(function (g) {
    var rail = g.querySelector(".rail");
    var shots = Array.prototype.slice.call(rail.querySelectorAll(".shot"));
    var dots = g.querySelectorAll(".dots i");
    var current = function () {
      var c = rail.scrollLeft + rail.clientWidth / 2, best = 0, d = Infinity;
      shots.forEach(function (s, i) {
        var m = s.offsetLeft + s.offsetWidth / 2 - rail.offsetLeft;
        var dd = Math.abs(m - c);
        if (dd < d) { d = dd; best = i; }
      });
      return best;
    };
    var go = function (i) {
      i = Math.max(0, Math.min(shots.length - 1, i));
      var s = shots[i];
      rail.scrollTo({ left: s.offsetLeft - rail.offsetLeft - (rail.clientWidth - s.offsetWidth) / 2, behavior: reduce ? "auto" : "smooth" });
    };
    var mark = function () {
      var i = current();
      dots.forEach(function (d, k) { d.classList.toggle("on", k === i); });
    };
    rail.addEventListener("scroll", function () { window.requestAnimationFrame(mark); }, { passive: true });
    mark();
    var prev = g.querySelector("[data-prev]"), next = g.querySelector("[data-next]");
    if (prev) prev.addEventListener("click", function () { go(current() - 1); });
    if (next) next.addEventListener("click", function () { go(current() + 1); });

    var box = document.querySelector("dialog.lightbox");
    if (box && typeof box.showModal === "function") {
      var img = box.querySelector("img"), cap = box.querySelector("p");
      shots.forEach(function (s) {
        var b = s.querySelector("button"), im = s.querySelector("img");
        b.addEventListener("click", function () {
          img.src = im.currentSrc || im.src;
          img.alt = im.alt;
          cap.textContent = im.alt;
          box.showModal();
        });
      });
      box.addEventListener("click", function (e) { if (e.target === box) box.close(); });
      box.querySelector("[data-close]").addEventListener("click", function () { box.close(); });
    }
  });

  /* Privacy page: highlight the section in view */
  var toc = document.querySelectorAll(".toc a");
  if (toc.length && "IntersectionObserver" in window) {
    var map = {};
    toc.forEach(function (a) { map[a.getAttribute("href").slice(1)] = a; });
    var tio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          toc.forEach(function (a) { a.classList.remove("on"); });
          var a = map[en.target.id];
          if (a) a.classList.add("on");
        }
      });
    }, { rootMargin: "-20% 0px -70% 0px" });
    Object.keys(map).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) tio.observe(el);
    });
  }

  /* Count-up numbers on the hub */
  document.querySelectorAll("[data-count]").forEach(function (el) {
    var target = parseInt(el.getAttribute("data-count"), 10);
    if (reduce || !target || !("IntersectionObserver" in window)) { el.textContent = String(target); return; }
    el.textContent = "0";
    var start = null;
    var run = function (t) {
      if (start === null) start = t;
      var k = Math.min(1, (t - start) / 1200);
      el.textContent = String(Math.round(target * (1 - Math.pow(1 - k, 3))));
      if (k < 1) window.requestAnimationFrame(run);
    };
    var cio = new IntersectionObserver(function (en) {
      if (en[0].isIntersecting) { window.requestAnimationFrame(run); cio.disconnect(); }
    });
    cio.observe(el);
  });

  var y = document.querySelector("[data-year]");
  if (y) y.textContent = String(new Date().getFullYear());
})();
