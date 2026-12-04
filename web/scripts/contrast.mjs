// WCAG 2 contrast ratios for the theme's color pairs. Run: node scripts/contrast.mjs
const c = {
  bg: "#0a0a0a", surface: "#171717", surface2: "#111111", text: "#fafafa", muted: "#8a8f96",
  primary: "#a0c3ec", onPrimary: "#0a0a0a", success: "#4ade80", warning: "#ff7a17", danger: "#f26b6b",
};
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const pairs = [
  ["text", "bg"], ["text", "surface"], ["muted", "bg"], ["onPrimary", "primary"],
  ["muted", "surface"], ["muted", "surface2"], ["text", "surface2"], ["primary", "bg"], ["primary", "surface"],
  ["success", "surface"], ["warning", "surface"], ["danger", "surface"], ["bg", "warning"], ["success", "bg"], ["danger", "bg"], ["warning", "bg"],
];
let fail = 0;
for (const [f, b] of pairs) {
  const r = ratio(c[f], c[b]);
  if (r < 4.5) fail++;
  console.log(`${f.padEnd(10)} on ${b.padEnd(9)} ${r.toFixed(2)}${r < 4.5 ? "  < 4.5 FAIL" : ""}`);
}
process.exit(fail ? 1 : 0);
