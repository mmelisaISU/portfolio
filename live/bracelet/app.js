const gallery = document.querySelector("[data-gallery]");
const slides = [...gallery.querySelectorAll(".stage-slides img")];
const dots = [...gallery.querySelectorAll(".stage-dots button")];
const live = gallery.querySelector("[data-gallery-live]");
const slidesEl = gallery.querySelector(".stage-slides");
const spinSlide = slides[0];
const spinCanvas = document.createElement("canvas");
spinCanvas.setAttribute("aria-hidden", "true");
const spinCtx = spinCanvas.getContext("2d", { alpha: false });
spinSlide.draggable = false;
const SPIN_COUNT = 36;
const SPIN_DRAG_TURN = 648;
let galleryIndex = 0;
let galleryTimer;
let spinFrames = [];
let spinImages = [];
let spinFrame = -1;
let spinPosition = 0;
let dragStartX = 0;
let dragStartPosition = 0;
let dragMoved = false;
let dragging = false;

function showPhoto(next) {
  galleryIndex = (next + slides.length) % slides.length;
  slides.forEach((img, i) => img.classList.toggle("is-shown", i === galleryIndex));
  dots.forEach((dot, i) => dot.setAttribute("aria-selected", String(i === galleryIndex)));
  if (slides.length < 2) return;
  live.textContent = `Photo ${galleryIndex + 1} of ${slides.length}`;
}

function updateSpinValue() {
  if (spinFrames.length !== SPIN_COUNT) return;
  const view = (spinFrame < 0 ? 0 : spinFrame) + 1;
  slidesEl.setAttribute("aria-valuenow", String(view));
  slidesEl.setAttribute("aria-valuetext", `View ${view} of ${SPIN_COUNT}`);
}

function turnTo(frame) {
  const count = spinImages.length;
  if (!count) return;
  spinPosition = ((frame % count) + count) % count;
  renderSpin();
  updateSpinValue();
}

function renderSpin() {
  if (!spinImages.length || !spinCanvas.width) return;
  const count = spinImages.length;
  const wrapped = ((spinPosition % count) + count) % count;
  const frame = Math.round(wrapped) % count;
  if (frame === spinFrame) return;
  const img = spinImages[frame];
  if (!img.complete || !img.naturalWidth) return;
  spinCtx.globalAlpha = 1;
  spinCtx.drawImage(img, 0, 0, spinCanvas.width, spinCanvas.height);
  spinFrame = frame;
}

function takeSpinControl() {
  gallery.classList.remove("stage--spin-playing");
  gallery.classList.add("stage--spin-manual");
}

function startGallery() {
  window.clearInterval(galleryTimer);
  if (slides.length < 2) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  galleryTimer = window.setInterval(() => showPhoto(galleryIndex + 1), 5000);
}

slidesEl.addEventListener("pointerdown", (event) => {
  if (galleryIndex !== 0 || spinFrames.length !== SPIN_COUNT) return;
  gallery.classList.add("stage--hint-done");
  takeSpinControl();
  dragging = true;
  dragMoved = false;
  dragStartX = event.clientX;
  dragStartPosition = spinPosition;
  slidesEl.setPointerCapture(event.pointerId);
});

slidesEl.addEventListener("pointermove", (event) => {
  if (!dragging) return;
  const distance = event.clientX - dragStartX;
  if (Math.abs(distance) > 5) dragMoved = true;
  spinPosition = dragStartPosition + (distance * spinImages.length) / SPIN_DRAG_TURN;
  renderSpin();
});

function endDrag() {
  if (!dragging) return;
  dragging = false;
  gallery.classList.remove("stage--hint-done");
  updateSpinValue();
}

slidesEl.addEventListener("pointerup", endDrag);
slidesEl.addEventListener("pointercancel", endDrag);

slidesEl.addEventListener("click", () => {
  if (dragMoved) {
    dragMoved = false;
    return;
  }
  if (slides.length < 2) return;
  showPhoto(galleryIndex + 1);
  startGallery();
});

dots.forEach((dot, i) => {
  dot.addEventListener("click", () => {
    showPhoto(i);
    startGallery();
  });
});

slidesEl.addEventListener("keydown", (event) => {
  if (galleryIndex !== 0 || spinFrames.length !== SPIN_COUNT) return;
  const current = spinFrame < 0 ? 0 : spinFrame;
  let next = current;
  if (event.key === "ArrowRight") next = current + 1;
  else if (event.key === "ArrowLeft") next = current - 1;
  else if (event.key === "Home") next = 0;
  else if (event.key === "End") next = SPIN_COUNT - 1;
  else return;
  event.preventDefault();
  turnTo(next);
});

gallery.addEventListener("mouseenter", () => window.clearInterval(galleryTimer));
gallery.addEventListener("mouseleave", startGallery);
gallery.addEventListener("focusin", () => window.clearInterval(galleryTimer));
gallery.addEventListener("focusout", (event) => {
  if (!gallery.contains(event.relatedTarget)) startGallery();
});

slides.forEach((img) => {
  if (img.complete) gallery.classList.add("stage--ready");
  img.addEventListener("load", () => gallery.classList.add("stage--ready"));
});

function imageExists(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = src;
  });
}

imageExists("assets/spin/01.jpg?v=4").then(async (ready) => {
  if (!ready) {
    showPhoto(0);
    startGallery();
    return;
  }
  const frames = [];
  for (let number = 1; number <= SPIN_COUNT; number += 1) {
    const src = `assets/spin/${String(number).padStart(2, "0")}.jpg?v=4`;
    if (!(await imageExists(src))) break;
    frames.push(src);
  }
  if (frames.length === SPIN_COUNT) {
    spinFrames = frames;
    spinImages = frames.map((src) => {
      const img = new Image();
      img.src = src;
      return img;
    });
    await Promise.all(
      spinImages.map(
        (img) =>
          new Promise((resolve) => {
            if (img.complete && img.naturalWidth) resolve();
            else {
              img.onload = () => resolve();
              img.onerror = () => resolve();
            }
          })
      )
    );
    const first = spinImages[0];
    spinCanvas.width = first.naturalWidth;
    spinCanvas.height = first.naturalHeight;
    slidesEl.appendChild(spinCanvas);
    gallery.classList.add("stage--spin");
    slidesEl.setAttribute("role", "slider");
    slidesEl.setAttribute("aria-label", "Turn the bracelet");
    slidesEl.setAttribute("aria-orientation", "horizontal");
    slidesEl.setAttribute("aria-valuemin", "1");
    slidesEl.setAttribute("aria-valuemax", String(SPIN_COUNT));
    slidesEl.setAttribute("aria-describedby", "spin-help");
    spinSlide.alt = "";
    spinSlide.setAttribute("aria-hidden", "true");
    renderSpin();
    updateSpinValue();
  }
  showPhoto(0);
  startGallery();
  if (spinFrames.length === SPIN_COUNT) takeSpinControl();
});

const PRICE = 168;
const bag = [];

const countEl = document.querySelector("[data-bag-count]");
const statusEl = document.querySelector("[data-status]");
const listEl = document.querySelector("[data-bag-list]");
const emptyEl = document.querySelector("[data-empty]");
const totalEl = document.querySelector("[data-total]");
const drawer = document.getElementById("bag");
const bagButton = document.querySelector(".bag-button");

function selectedSize() {
  const checked = document.querySelector('.size[aria-checked="true"]');
  return checked ? checked.dataset.size : "16.5 cm";
}

const sizeButtons = [...document.querySelectorAll(".size")];

function selectSize(button) {
  sizeButtons.forEach((item) => {
    const selected = item === button;
    item.setAttribute("aria-checked", String(selected));
    item.tabIndex = selected ? 0 : -1;
  });
}

sizeButtons.forEach((button) => {
  button.addEventListener("click", () => selectSize(button));
  button.addEventListener("keydown", (event) => {
    const keys = ["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown", "Home", "End"];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    const index = sizeButtons.indexOf(button);
    let next = index;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (index + 1) % sizeButtons.length;
    if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (index - 1 + sizeButtons.length) % sizeButtons.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = sizeButtons.length - 1;
    selectSize(sizeButtons[next]);
    sizeButtons[next].focus();
  });
});

function money(amount) {
  return `$${amount}`;
}

function renderBag() {
  countEl.textContent = String(bag.length);
  const items = bag.length === 1 ? "1 item" : `${bag.length} items`;
  bagButton.setAttribute("aria-label", `Bag, ${items}`);
  listEl.replaceChildren();
  emptyEl.hidden = bag.length > 0;
  if (bag.length === 0) {
    totalEl.textContent = "";
    return;
  }
  bag.forEach((item) => {
    const li = document.createElement("li");
    const copy = document.createElement("div");
    const name = document.createElement("strong");
    name.textContent = item.name;
    const meta = document.createElement("span");
    meta.textContent = item.size;
    copy.append(name, meta);
    const price = document.createElement("span");
    price.textContent = money(item.price);
    li.append(copy, price);
    listEl.append(li);
  });
  const total = bag.reduce((sum, item) => sum + item.price, 0);
  totalEl.textContent = "";
  const label = document.createElement("span");
  label.textContent = "Total";
  const value = document.createElement("span");
  value.textContent = money(total);
  totalEl.append(label, value);
}

const pageRoots = [...document.querySelectorAll(".skip, .nav, main, .footer")];
const closeButton = document.querySelector("[data-close-bag]");

function openBag() {
  drawer.hidden = false;
  bagButton.setAttribute("aria-expanded", "true");
  pageRoots.forEach((el) => {
    el.inert = true;
  });
  closeButton.focus();
}

function closeBag() {
  if (drawer.hidden) return;
  drawer.hidden = true;
  bagButton.setAttribute("aria-expanded", "false");
  pageRoots.forEach((el) => {
    el.inert = false;
  });
  bagButton.focus();
}

document.querySelector(".add").addEventListener("click", () => {
  const size = selectedSize();
  bag.push({ name: "Clover bracelet", size, price: PRICE });
  renderBag();
  statusEl.textContent = `Added · Clover, ${size}`;
});

bagButton.addEventListener("click", openBag);
closeButton.addEventListener("click", closeBag);

drawer.addEventListener("click", (event) => {
  if (event.target === drawer) closeBag();
});

drawer.addEventListener("keydown", (event) => {
  if (event.key !== "Tab" || drawer.hidden) return;
  const items = [...drawer.querySelectorAll("button, a[href]")].filter((el) => !el.closest("[hidden]"));
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !drawer.hidden) closeBag();
});

renderBag();
