(() => {
  "use strict";
  // Optical center, safe width and height as percentages of each 2:3 cabinet.
  // For two-line signs, the final number is the word count on the first line.
  const plates = {
    oneMoreLaunch:  [8.6, 59, 7.8, "#ffd477", 1],
    kontra:         [8.2, 60, 8.2, "#ffac74", 1],
    feudalism:      [7.8, 57, 7.8, "#ffdc85"],
    soulWorld:      [9.7, 58, 8.2, "#81ffdb"],
    templeRun:      [8.1, 54, 8.2, "#ffda74"],
    satoshiSystem:  [9.3, 58, 9.2, "#ffbe63"],
    unstableLaunch: [9.0, 60, 8.3, "#acff84", 1],
    rocketSimulator:[8.1, 57, 7.6, "#80f9ff", 2],
    pets:           [8.2, 57, 7.0, "#87ffc0", 2],
    paradox:        [8.1, 60, 8.1, "#ffc785"],
    pepeRun:        [6.8, 61, 7.7, "#95ffac", 1],
    towerDefense:   [8.1, 61, 7.5, "#8dffbb", 1],
    pepePoker:      [8.7, 55, 8.1, "#ffca79"],
    pepeCheckers:   [8.4, 59, 7.8, "#94ffcf"],
    pepeChess:      [7.8, 57, 8.0, "#ffdf90"],
    pepeWars:       [8.7, 61, 8.3, "#ffb777"],
    spaceUnchained: [8.8, 61, 9.0, "#94e7ff", 2],
    hands:          [7.6, 54, 8.6, "#86ffc3"],
    rush:           [7.9, 58, 8.6, "#80ffcf"],
    galaxy:         [8.2, 61, 8.6, "#93e6ff", 1],
    rumble:         [8.8, 55, 7.6, "#ffc2ff", 2],
  };

  function svgElement(name, attrs, text) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", name);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    if (text) node.textContent = text;
    return node;
  }

  // Scale the entire sign with the frame. No per-frame measurements, font
  // shrinking or new line breaks when switching between the grid and list.
  function line(value, y, size, width) {
    return svgElement("text", {
      x:150, y, "font-size":size, textLength:width, lengthAdjust:"spacingAndGlyphs",
    }, value);
  }

  for (const heading of document.querySelectorAll(".cabinet-marquee")) {
    const spec = plates[heading.closest(".cabinet").dataset.cabinet];
    if (!spec) continue;
    const [center, width, height, color, split] = spec;
    const words = heading.textContent.trim().split(/\s+/);
    const sign = svgElement("svg", {viewBox:"0 0 300 60", preserveAspectRatio:"none", "aria-hidden":"true"});
    heading.style.top = center + "%";
    heading.style.width = width + "%";
    heading.style.height = height + "%";
    heading.style.setProperty("--neon", color);
    if (split) {
      const prefix = words.slice(0, split).join(" ");
      const name = words.slice(split).join(" ");
      const span = Math.min(214, 21 * prefix.length);
      sign.append(line(prefix, 24, 29, span), " ", line(name, 56, 35, Math.min(282, 35 * name.length)));
      for (const x of [14, 286]) {
        const end = 150 + Math.sign(x - 150) * (span / 2 + 12);
        sign.append(svgElement("path", {d:`M${x} 15 H${end}`, stroke:color, "stroke-width":3}));
      }
    } else {
      const first = words.shift();
      const main = line(first + " ", 46, 44, 286);
      main.append(svgElement("tspan", {fill:color}, words.join(" ")));
      sign.append(main);
    }
    heading.replaceChildren(sign);
  }
})();
