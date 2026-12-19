const root = document.querySelector("[data-deck]");
const hint = document.querySelector("[data-deck-hint]");
const restackButton = document.querySelector("[data-deck-restack]");

if (root) {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cards = [
    ["spades-queen.png", "Queen of spades"],
    ["diamonds-queen.png", "Queen of diamonds"],
    ["clubs-queen.png", "Queen of clubs"],
    ["hearts-queen.png", "Queen of hearts"],
    ["spades-king.png", "King of spades"],
    ["diamonds-king.png", "King of diamonds"],
    ["clubs-king.png", "King of clubs"],
    ["hearts-king.png", "King of hearts"],
    ["spades-joker.png", "Black joker"],
    ["diamonds-joker.png", "Red joker"],
    ["clubs-joker.png", "Yellow joker"],
    ["hearts-joker.png", "Purple joker"],
    ["spades-1.png", "1 of spades"],
    ["diamonds-1.png", "1 of diamonds"],
    ["clubs-1.png", "1 of clubs"],
    ["hearts-1.png", "1 of hearts"],
    ["spades-2.png", "2 of spades"],
    ["diamonds-2.png", "2 of diamonds"],
    ["clubs-2.png", "2 of clubs"],
    ["hearts-2.png", "2 of hearts"],
    ["spades-3.png", "3 of spades"],
    ["diamonds-3.png", "3 of diamonds"],
    ["clubs-3.png", "3 of clubs"],
    ["hearts-3.png", "3 of hearts"],
    ["spades-4.png", "4 of spades"],
    ["diamonds-4.png", "4 of diamonds"],
    ["clubs-4.png", "4 of clubs"],
    ["hearts-4.png", "4 of hearts"],
    ["spades-5.png", "5 of spades"],
    ["diamonds-5.png", "5 of diamonds"],
    ["clubs-5.png", "5 of clubs"],
    ["hearts-5.png", "5 of hearts"],
    ["spades-6.png", "6 of spades"],
    ["diamonds-6.png", "6 of diamonds"],
    ["clubs-6.png", "6 of clubs"],
    ["hearts-6.png", "6 of hearts"],
  ];

  const shuffle = (list) => {
    const next = list.slice();
    for (let index = next.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(Math.random() * (index + 1));
      [next[index], next[swap]] = [next[swap], next[index]];
    }
    return next;
  };

  let busy = false;
  let holding = false;
  let suppressClick = false;

  const narrow = () => window.matchMedia("(max-width: 720px)").matches;
  const remaining = () => [...root.querySelectorAll(".playing-card:not(.is-dealt)")];

  const placeDealt = (card, index, total) => {
    const fromTop = total - 1 - index;
    const depth = Math.min(fromTop, 8);
    const isTop = fromTop === 0;
    const shiftX = isTop ? 0 : depth * -1.1;
    const shiftY = isTop ? 0 : depth * 1.5;
    if (narrow()) {
      card.style.setProperty("--deal-x", `${shiftX}px`);
      card.style.setProperty("--deal-y", `calc(100% + 1.75rem + ${shiftY}px)`);
    } else {
      card.style.setProperty("--deal-x", `calc(100% + 2.25rem + ${shiftX}px)`);
      card.style.setProperty("--deal-y", `${shiftY}px`);
    }
    card.style.setProperty("--tilt", "0deg");
    card.style.zIndex = String(300 + index);
  };

  const layout = () => {
    const cardsInDeck = remaining();
    cardsInDeck.forEach((card, index) => {
      const fromTop = cardsInDeck.length - 1 - index;
      const depth = Math.min(fromTop, 8);
      const isTop = fromTop === 0;
      card.classList.toggle("is-top", isTop);
      card.style.zIndex = String(index + 1);
      card.style.setProperty("--ox", isTop ? "0px" : `${depth * -1.2}px`);
      card.style.setProperty("--oy", isTop ? "0px" : `${depth * 2}px`);
      card.tabIndex = isTop ? 0 : -1;
    });
    const dealt = [...root.querySelectorAll(".playing-card.is-dealt")];
    dealt.forEach((card, index) => placeDealt(card, index, dealt.length));
  };

  shuffle(cards)
    .reverse()
    .forEach(([file, label], index) => {
      const card = document.createElement("div");
      card.className = "playing-card";
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.dataset.label = label;
      card.dataset.order = String(index);
      card.setAttribute("aria-label", `Flip the top card. Next face: ${label}`);
      card.innerHTML = `<span class="playing-card__inner">
        <img class="playing-card__back" src="../assets/deck-back.png" alt="" draggable="false" />
        <img class="playing-card__face" src="../assets/deck/${file}" alt="${label}" width="240" height="336" draggable="false" />
        <span class="playing-card__facets" aria-hidden="true"></span>
        <span class="playing-card__shine" aria-hidden="true"></span>
      </span>`;
      root.appendChild(card);
    });

  const finishDeal = (card) => {
    card.style.transition = "none";
    card.classList.add("is-dealt", "is-flipped");
    card.classList.remove("is-dealing");
    card.tabIndex = -1;
    root.appendChild(card);
    card.style.zIndex = "1000";
    layout();
    void card.offsetWidth;
    card.style.transition = "";
    if (hint) hint.textContent = card.dataset.label;
    busy = false;
    if (!remaining().length && hint) hint.textContent = `${card.dataset.label}. End of the deck.`;
  };

  const watchTurn = (card) => {
    const look = () => {
      if (!card.classList.contains("is-dealing") || card.classList.contains("is-flipped")) return;
      const motion = card.getAnimations().find((item) => item.animationName === "card-deal");
      if (motion && motion.currentTime >= 1200 * 0.46) {
        card.classList.add("is-flipped");
        return;
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  };

  const dealtCards = () => [...root.querySelectorAll(".playing-card.is-dealt")];

  const movingTimers = new WeakMap();

  const clearMoving = (card) => {
    card.classList.remove("is-moving");
    const timer = movingTimers.get(card);
    if (timer) window.clearTimeout(timer);
    movingTimers.delete(card);
  };

  const markMoving = (card) => {
    card.classList.add("is-moving");
    const previous = movingTimers.get(card);
    if (previous) window.clearTimeout(previous);
    movingTimers.set(
      card,
      window.setTimeout(() => {
        card.classList.remove("is-moving");
        movingTimers.delete(card);
      }, 280)
    );
  };

  const clearShine = (card) => {
    card.classList.remove("is-shining");
    clearMoving(card);
  };

  const setShine = (card, clientX, clientY) => {
    if (!card.classList.contains("is-flipped")) return;
    const rect = card.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));
    card.style.setProperty("--shine-x", `${x}%`);
    card.style.setProperty("--shine-y", `${y}%`);
    card.style.setProperty("--shine-angle", `${118 + (x - 50) * 0.35}deg`);
    card.classList.add("is-shining");
    markMoving(card);
  };

  const clearInspect = () => {
    dealtCards().forEach((card) => {
      card.classList.remove("is-inspected");
      clearShine(card);
      card.style.setProperty("--nudge-x", "0px");
      card.style.setProperty("--nudge-y", "0px");
      card.style.setProperty("--pop", "1");
      card.style.setProperty("--tilt-x", "0deg");
      card.style.setProperty("--tilt-y", "0deg");
      card.style.zIndex = card.style.getPropertyValue("--fan-z") || card.style.zIndex;
    });
  };

  const layoutFan = () => {
    const cards = dealtCards();
    const count = cards.length;
    if (!count) return;
    const cardW = cards[0].offsetWidth;
    const cardH = cards[0].offsetHeight;
    const pile = root.getBoundingClientRect();
    const scale = Math.min(count === 1 ? 1.48 : 1.26, (window.innerHeight * 0.56) / cardH);
    const span = count === 1 ? 0 : Math.min(window.innerWidth * 0.7, cardW * scale * 0.42 * (count - 1));
    const maxRot = count === 1 ? 0 : Math.min(24, 6 + count * 1.35);
    const centerX = window.innerWidth / 2;
    const centerY = window.innerHeight * 0.5;
    const baseX = centerX - pile.left - cardW / 2;
    const baseY = centerY - pile.top - cardH / 2;

    cards.forEach((card, index) => {
      const t = count === 1 ? 0.5 : index / (count - 1);
      const centered = t - 0.5;
      card.style.setProperty("--fan-x", `${baseX + centered * span}px`);
      card.style.setProperty("--fan-y", `${baseY + Math.abs(centered) * cardH * 0.18}px`);
      card.style.setProperty("--fan-rot", `${centered * maxRot * 2}deg`);
      card.style.setProperty("--fan-scale", String(scale));
      card.style.setProperty("--nudge-x", "0px");
      card.style.setProperty("--nudge-y", "0px");
      card.style.setProperty("--pop", "1");
      card.style.setProperty("--tilt-x", "0deg");
      card.style.setProperty("--tilt-y", "0deg");
      card.style.setProperty("--fan-z", String(400 + index));
      card.style.zIndex = String(400 + index);
    });
  };

  const holdCards = () => {
    if (holding || busy || !dealtCards().length) return;
    layoutFan();
    holding = true;
    root.classList.add("is-holding");
    if (hint) hint.textContent = "Hover a card. Click outside to set them down.";
  };

  const releaseCards = () => {
    if (!holding) return;
    holding = false;
    clearInspect();
    root.classList.remove("is-holding");
    layout();
    const topDealt = dealtCards().at(-1);
    if (hint) hint.textContent = topDealt ? topDealt.dataset.label : "Click the top card";
  };

  const inspectCard = (card, clientX, clientY) => {
    const cards = dealtCards();
    const index = cards.indexOf(card);
    if (index < 0) return;
    cards.forEach((other, otherIndex) => {
      const inspected = other === card;
      other.classList.toggle("is-inspected", inspected);
      other.style.setProperty("--nudge-x", inspected ? "0px" : `${otherIndex < index ? -26 : 26}px`);
      other.style.setProperty("--nudge-y", inspected ? "-46px" : "0px");
      other.style.setProperty("--pop", inspected ? "1.14" : "1");
      other.style.zIndex = inspected ? "920" : other.style.getPropertyValue("--fan-z");
      if (!inspected) {
        other.style.setProperty("--tilt-x", "0deg");
        other.style.setProperty("--tilt-y", "0deg");
      }
    });
    const rect = card.getBoundingClientRect();
    const px = (clientX - rect.left) / rect.width - 0.5;
    const py = (clientY - rect.top) / rect.height - 0.5;
    card.style.setProperty("--tilt-y", `${Math.max(-1, Math.min(1, px)) * 18}deg`);
    card.style.setProperty("--tilt-x", `${Math.max(-1, Math.min(1, py)) * -14}deg`);
    setShine(card, clientX, clientY);
    if (hint) hint.textContent = card.dataset.label;
  };

  root.addEventListener("dragstart", (event) => {
    event.preventDefault();
  });

  root.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const card = event.target.closest(".playing-card");
    if (!card) return;
    event.preventDefault();
    card.click();
  });

  document.addEventListener("pointerdown", (event) => {
    if (!holding) return;
    if (event.target.closest(".playing-card.is-dealt")) return;
    releaseCards();
    if (!event.target.closest("[data-deck-restack]")) suppressClick = true;
  });

  document.addEventListener(
    "click",
    (event) => {
      if (!suppressClick) return;
      suppressClick = false;
      event.preventDefault();
      event.stopPropagation();
    },
    true
  );

  document.addEventListener("pointermove", (event) => {
    const hit = document.elementFromPoint(event.clientX, event.clientY);
    const card = hit?.closest?.(".playing-card.is-dealt.is-flipped");
    if (!holding) {
      dealtCards().forEach((dealt) => {
        if (dealt !== card) clearShine(dealt);
      });
      if (card) setShine(card, event.clientX, event.clientY);
      return;
    }
    if (!card) {
      if (root.querySelector(".is-inspected")) clearInspect();
      return;
    }
    inspectCard(card, event.clientX, event.clientY);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") releaseCards();
  });

  root.addEventListener("click", (event) => {
    if (suppressClick) return;
    const card = event.target.closest(".playing-card");
    if (card?.classList.contains("is-dealt")) {
      if (!holding) holdCards();
      return;
    }
    if (holding) return;
    const top = remaining().at(-1);
    if (!card || card !== top || busy) return;
    busy = true;
    if (reduceMotion) {
      card.classList.add("is-flipped");
      finishDeal(card);
      return;
    }
    const dealtCount = root.querySelectorAll(".playing-card.is-dealt").length;
    placeDealt(card, dealtCount, dealtCount + 1);
    card.style.zIndex = "1000";
    card.classList.add("is-dealing");
    watchTurn(card);
    const land = (event) => {
      if (event.target !== card || event.animationName !== "card-deal") return;
      card.removeEventListener("animationend", land);
      finishDeal(card);
    };
    card.addEventListener("animationend", land);
  });

  restackButton?.addEventListener("click", () => {
    busy = false;
    holding = false;
    root.classList.remove("is-holding");
    const ordered = shuffle([...root.querySelectorAll(".playing-card")]);
    ordered.forEach((card, index) => {
      card.getAnimations().forEach((item) => item.cancel());
      card.querySelector(".playing-card__inner")?.getAnimations().forEach((item) => item.cancel());
      clearMoving(card);
      card.classList.remove("is-flipped", "is-dealt", "is-dealing", "is-turning", "is-inspected", "is-shining");
      card.dataset.order = String(index);
      card.style.transition = "";
      root.appendChild(card);
    });
    layout();
    if (hint) hint.textContent = "Click the top card";
  });

  window.addEventListener("resize", () => {
    layout();
    if (holding) layoutFan();
  });
  layout();
}
