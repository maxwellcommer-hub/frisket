/* Frisket, every page: boxes that open and close, and carry the page with them. */
(() => {
  "use strict";
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches, run = new WeakMap();
  const boxes = [...document.querySelectorAll("details")];
  const move = (d, open) => {
    const from = d.offsetHeight; run.get(d)?.cancel();
    if (open) d.open = true;
    d.classList.toggle("open", open);
    const to = (open ? d.scrollHeight : d.querySelector("summary").offsetHeight) + d.offsetHeight - d.clientHeight;
    if (still) { d.open = open; return; }
    d.style.overflow = "clip";
    const a = d.animate({ height: [from + "px", to + "px"] }, { duration: 420, easing: "cubic-bezier(.2, .9, .25, 1)" });
    run.set(d, a);
    a.onfinish = () => { d.open = open; d.style.overflow = ""; run.delete(d); };
  };
  boxes.forEach(d => {
    const group = d.getAttribute("name"); d.removeAttribute("name"); /* the script closes the others, so they can move too */
    d.classList.toggle("open", d.open);
    d.querySelector("summary").addEventListener("click", e => {
      e.preventDefault(); const open = !d.classList.contains("open");
      if (open && group) boxes.forEach(o => { if (o !== d && o.classList.contains("open") && o.parentNode === d.parentNode) move(o, false); });
      move(d, open);
    });
    /* Find in page opens a box by itself. */
    d.addEventListener("toggle", () => { if (!run.has(d)) d.classList.toggle("open", d.open); });
  });
})();
