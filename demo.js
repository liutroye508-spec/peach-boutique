// Set to false after installing your own art/ and works/ folders.
window.demoMode = true;
if (!window.demoMode) {
  for (const t of document.querySelectorAll(".scene-art")) t.replaceWith(t.content.cloneNode(true));
} else {
  document.documentElement.classList.add("demo");
  window.addEventListener("DOMContentLoaded", () => {
    for (const scene of document.querySelectorAll(".scene")) {
      const a = document.createElement("a");
      a.textContent = "Full experience ↗";
      a.href = "https://peach-boutique.netlify.app/";
      a.target = "_blank";
      a.rel = "noopener";
      scene.append(a);
    }
  });
  const colors = ["#ffcee4", "#c6e9ff", "#ffdfaa", "#d9d1ff"];
  function sample(label, i, slot) {
    const c = document.createElement("canvas");
    const tile = slot === undefined;
    c.width = 360;
    c.height = tile ? 360 : 932;
    const pen = c.getContext("2d");
    const [y, height] = tile
      ? [0, 360]
      : [
          [15, 180],
          [213, 156],
          [394, 370],
          [792, 125],
        ][slot];
    pen.fillStyle = colors[i % 4];
    pen.fillRect(55, y, 250, height);
    pen.fillStyle = "#72205a";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.font = "bold 36px sans-serif";
    pen.fillText(label, 180, y + height / 2, 215);
    return c.toDataURL();
  }
  window.artwork = {};
  window.portfolioFiles = {};
  for (const [k, part] of ["hair", "top", "bottom", "shoes"].entries()) {
    for (let i = 0; i < 4; i++)
      window.artwork[part + i] = sample(part.toUpperCase() + " " + (i + 1), i, k);
  }
  for (let i = 0; i < 9; i++) {
    window.artwork["cover" + i] = sample("CD " + (i + 1), i);
    window.portfolioFiles["w" + (i + 1)] = sample("POSTER " + (i + 1), i);
  }
  for (const [i, key] of ["poster1", "poster2", "poster3", "feedposter"].entries())
    window.portfolioFiles[key] = sample("VIDEO " + (i + 1), i);
}
