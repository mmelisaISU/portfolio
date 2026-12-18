const treeLoop = document.querySelector("[data-tree-loop]");

if (treeLoop) {
  const numbers = [];
  for (let n = 1; n <= 47; n += 1) {
    if (n !== 12) numbers.push(n);
  }
  const sources = numbers.map(
    (n) => `../assets/illustration/trees/treenew${n}.png`
  );
  const hold = 150;

  Promise.all(
    sources.map((src) => {
      const image = new Image();
      image.src = src;
      return image.decode();
    })
  )
    .then(() => {
      let index = 0;
      treeLoop.src = sources[0];
      let next = performance.now() + hold;

      const frame = (now) => {
        if (now >= next) {
          index = (index + 1) % sources.length;
          treeLoop.src = sources[index];
          next += hold;
          if (next < now) next = now + hold;
        }
        requestAnimationFrame(frame);
      };

      requestAnimationFrame(frame);
    })
    .catch(() => {});
}
