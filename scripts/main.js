const toggle = document.querySelector(".nav-toggle");
const nav = document.querySelector("#primary-nav");

if (toggle && nav) {
  toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(open));
  });

  nav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      nav.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
    });
  });
}

document.querySelectorAll("[data-carousel]").forEach((carousel) => {
  const slides = [...carousel.querySelectorAll("img")];
  if (slides.length < 2) return;

  const dotsWrap = carousel.querySelector(".featured-carousel__dots");
  const dots = slides.map((_, index) => {
    const dot = document.createElement("span");
    if (index === 0) dot.classList.add("is-active");
    dotsWrap?.appendChild(dot);
    return dot;
  });

  let index = 0;
  let timer;

  const show = (next) => {
    slides[index].classList.remove("is-active");
    dots[index]?.classList.remove("is-active");
    index = next;
    slides[index].classList.add("is-active");
    dots[index]?.classList.add("is-active");
  };

  const play = () => {
    stop();
    timer = window.setInterval(() => {
      show((index + 1) % slides.length);
    }, 2000);
  };

  const stop = () => {
    if (timer) window.clearInterval(timer);
  };

  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    play();
    carousel.addEventListener("mouseenter", stop);
    carousel.addEventListener("mouseleave", play);
  }
});

document.querySelectorAll("[data-slideshow]").forEach((slideshow) => {
  const slides = [...slideshow.querySelectorAll("img")];
  const caption = slideshow.querySelector(".case-slideshow__caption");
  if (!slides.length) return;

  let index = Math.max(0, slides.findIndex((slide) => slide.classList.contains("is-active")));

  const show = (next) => {
    index = (next + slides.length) % slides.length;
    slides.forEach((slide, slideIndex) => {
      slide.classList.toggle("is-active", slideIndex === index);
    });
    if (caption) caption.textContent = slides[index].dataset.caption || "";
  };

  slideshow.querySelector("[data-prev]")?.addEventListener("click", () => show(index - 1));
  slideshow.querySelector("[data-next]")?.addEventListener("click", () => show(index + 1));
});

const reveals = document.querySelectorAll(".reveal");
if (reveals.length && "IntersectionObserver" in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
  );
  reveals.forEach((el) => observer.observe(el));
} else {
  reveals.forEach((el) => el.classList.add("is-visible"));
}

const logo = document.querySelector(".header-bar .logo");
if (logo) {
  const syncLogo = () => {
    const dark = document.documentElement.dataset.theme === "dark";
    logo.setAttribute("aria-pressed", String(dark));
    logo.setAttribute(
      "aria-label",
      dark ? "Melisa Mrzljak, switch to light mode" : "Melisa Mrzljak, switch to dark mode"
    );
  };

  syncLogo();
  logo.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    syncLogo();
  });
}
