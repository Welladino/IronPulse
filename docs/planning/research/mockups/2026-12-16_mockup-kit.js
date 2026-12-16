/* Shared behaviour for the 2026-12-16 mockups: screen switcher, theme and notes. For phone layouts, make the
 * browser window narrower than 768px: the app's own stylesheets switch, as in the app.
 * Screens are <section data-screen="id" data-label="Label">. Notes for a screen are <div class="mk-note-screen" data-for="id">. */
(function () {
  const bar = document.querySelector(".mk-bar");
  const screens = [...document.querySelectorAll("[data-screen]")];
  const notes = document.getElementById("notes");

  function group(label, items, onPick, first) {
    const k = document.createElement("span");
    k.className = "k";
    k.textContent = label;
    const g = document.createElement("div");
    g.className = "grp";
    items.forEach(([v, text]) => {
      const b = document.createElement("button");
      b.textContent = text;
      b.dataset.v = v;
      b.setAttribute("aria-pressed", String(v === first));
      b.addEventListener("click", () => {
        g.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        onPick(v);
      });
      g.appendChild(b);
    });
    bar.append(k, g);
    return g;
  }

  function show(id) {
    screens.forEach((s) => s.classList.toggle("on", s.dataset.screen === id));
    document.querySelectorAll(".mk-note-screen").forEach((n) => n.classList.toggle("on", n.dataset.for === id));
    window.scrollTo({ top: 0 });
  }

  const first = screens[0] && screens[0].dataset.screen;
  const screenGroup = group("Screen", screens.map((s) => [s.dataset.screen, s.dataset.label]), show, first);
  group("Theme", [["sun", "Sun"], ["night", "Night"]], (v) => document.documentElement.setAttribute("data-theme", v), "sun");
  group("New parts", [["on", "Outlined"], ["off", "Plain"]], (v) => document.body.classList.toggle("mk-plain", v === "off"), "on");
  const sp = document.createElement("span");
  sp.className = "sp";
  const ng = document.createElement("div");
  ng.className = "grp";
  const nb = document.createElement("button");
  nb.textContent = "Notes";
  nb.setAttribute("aria-pressed", "true");
  nb.addEventListener("click", () => nb.setAttribute("aria-pressed", String(notes.classList.toggle("on"))));
  ng.appendChild(nb);
  bar.append(sp, ng);

  // Links inside the mockup can jump to a screen: <a data-go="id">.
  document.addEventListener("click", (e) => {
    const a = e.target.closest("[data-go]");
    if (!a) return;
    e.preventDefault();
    const b = screenGroup.querySelector(`[data-v="${a.dataset.go}"]`);
    if (b) b.click();
  });
  // Toggles inside the mockup: <button data-toggle="selector">.
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-toggle]");
    if (!t) return;
    document.querySelectorAll(t.dataset.toggle).forEach((el) => el.classList.toggle("mk-hide"));
  });

  if (first) show(first);
})();
