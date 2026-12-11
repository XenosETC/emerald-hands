(() => {
  const marquees = [...document.querySelectorAll(".cabinet-marquee")];
  for (const marquee of marquees) {
    const title = marquee.getAttribute("aria-label") || marquee.textContent.trim();
    marquee.textContent = title;
    marquee.setAttribute("aria-label", title);
  }
  // Fit full, stationary names inside the artwork, including narrow phones.
  function fit(marquee) {
    marquee.style.fontSize = "";
    let size = parseFloat(getComputedStyle(marquee).fontSize);
    while (size > 6 && (marquee.scrollHeight > marquee.clientHeight + 1 || marquee.scrollWidth > marquee.clientWidth + 1)) {
      size -= .5;
      marquee.style.fontSize = `${size}px`;
    }
  }
  const observer = new ResizeObserver(entries => entries.forEach(({ target }) => fit(target)));
  marquees.forEach(marquee => observer.observe(marquee));
  document.fonts.ready.then(() => marquees.forEach(fit));
})();
