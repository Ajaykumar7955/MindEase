function round(value, decimals = 2) {
  const factor = 10 ** decimals;
  return Math.round((Number(value) + Number.EPSILON) * factor) / factor;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function mean(values) {
  if (!values || values.length === 0) return 0;
  return values.reduce((acc, v) => acc + Number(v), 0) / values.length;
}

function stdDev(values) {
  if (!values || values.length < 2) return 0;
  const avg = mean(values);
  const variance =
    values.reduce((acc, v) => acc + (Number(v) - avg) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

/**
 * Simple Ordinary Least Squares slope across ordered observations (x = 0, 1, 2, ...).
 */
function linearSlope(values) {
  if (!values || values.length < 2) return 0;
  const n = values.length;
  const xMean = (n - 1) / 2;
  const yMean = mean(values);
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = i - xMean;
    num += dx * (Number(values[i]) - yMean);
    den += dx * dx;
  }
  return den === 0 ? 0 : num / den;
}

/**
 * Pearson correlation coefficient between two equal-length numeric arrays.
 */
function pearsonCorrelation(xs, ys) {
  if (!xs || !ys || xs.length !== ys.length || xs.length < 3) return 0;
  const xMean = mean(xs);
  const yMean = mean(ys);
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < xs.length; i += 1) {
    const dx = Number(xs[i]) - xMean;
    const dy = Number(ys[i]) - yMean;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const den = Math.sqrt(denX * denY);
  return den === 0 ? 0 : num / den;
}

module.exports = {
  round,
  clamp,
  mean,
  stdDev,
  linearSlope,
  pearsonCorrelation,
};

