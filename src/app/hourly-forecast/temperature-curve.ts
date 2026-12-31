export function temperatureCurve(temperatures: number[]) {
  const min = Math.min(...temperatures);
  const max = Math.max(...temperatures);
  const middle = (min + max) / 2;
  const scale = 45 / Math.max(5, max - min);
  const heights = temperatures.map((t) => 32 - (t - middle) * scale);

  let line = 'M 0 ' + heights[0] + ' H 50';
  for (let i = 1; i < heights.length; i++) {
    const x = i * 100;
    line += ` C ${x} ${heights[i - 1]}, ${x} ${heights[i]}, ${x + 50} ${heights[i]}`;
  }
  line += ' H 2400';
  return { heights, line, area: line + ' V 76 H 0 Z' };
}
