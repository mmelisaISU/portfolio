const track = document.querySelector(".promise-track");
const seed = track && track.querySelector(".promise-set");

function fillCarousel() {
  if (!track || !seed) return;
  track.querySelectorAll(".promise-set").forEach((set, index) => {
    if (index > 0) set.remove();
  });
  const wrap = track.parentElement;
  const width = seed.getBoundingClientRect().width;
  if (!width) return;
  const copies = Math.max(2, Math.ceil(wrap.offsetWidth / width) + 1);
  for (let i = 1; i < copies; i += 1) {
    const clone = seed.cloneNode(true);
    clone.setAttribute("aria-hidden", "true");
    track.appendChild(clone);
  }
  track.style.setProperty("--loop", `${width}px`);
  track.style.animation = "none";
  void track.offsetWidth;
  track.style.animation = "";
}

if (track) {
  const start = () => fillCarousel();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(start);
  } else {
    start();
  }
  window.addEventListener("resize", fillCarousel);
}

const logo = document.querySelector(".logo");
if (logo) {
  logo.addEventListener("mouseenter", () => {
    logo.classList.remove("is-shining");
    void logo.offsetWidth;
    logo.classList.add("is-shining");
  });
  logo.addEventListener("animationend", () => {
    logo.classList.remove("is-shining");
  });
}

const form = document.querySelector("#signup");
if (form) {
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const note = form.querySelector(".form-note");
    if (note) note.hidden = false;
    form.reset();
  });
}
