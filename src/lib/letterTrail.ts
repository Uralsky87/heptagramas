let textMetrics: CanvasRenderingContext2D | null = null;

export function animateLetterTrail(
  layer: HTMLDivElement,
  label: SVGTextElement,
  input: HTMLInputElement,
  letter: string,
) {
  const source = label.getBoundingClientRect();
  const target = input.getBoundingClientRect();
  const style = getComputedStyle(input);
  textMetrics ??= document.createElement('canvas').getContext('2d');
  if (!textMetrics) return;
  textMetrics.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const textWidth = textMetrics.measureText(input.value + letter).width;
  const letterWidth = textMetrics.measureText(letter).width;
  const startX = source.left + source.width / 2;
  const startY = source.top + source.height / 2;
  const inset = input.clientLeft + parseFloat(style.paddingLeft);
  const endX = Math.min(target.right - parseFloat(style.paddingRight),
    target.left + inset + textWidth - letterWidth / 2 - input.scrollLeft);
  const dx = endX - startX;
  const dy = target.top + target.height / 2 - startY;

  for (const [index, spread] of [0, -5, 5].entries()) {
    const pixel = document.createElement('i');
    pixel.className = 'letter-trail-pixel';
    pixel.style.left = `${startX}px`;
    pixel.style.top = `${startY}px`;
    layer.append(pixel);
    const flight = pixel.animate([
      { transform: `translate(${spread}px, 0) scale(.7)`, opacity: 0 },
      { transform: `translate(${dx * .36 + spread * 2}px, ${dy * .28}px)`, opacity: .9, offset: .32 },
      { transform: `translate(${dx}px, ${dy}px) scale(.5)`, opacity: 0 },
    ], { duration: 235, delay: index * 15, easing: 'ease-out' });
    flight.onfinish = flight.oncancel = () => pixel.remove();
  }
}
