// WCAG 2 contrast ratios for the theme's color pairs (spec §2). Run: node scripts/contrast.mjs
const c = {
  bg: "#0a0a0a", surface: "#171717", surface2: "#0f0c16", border: "#2e2638", text: "#fafafa", text2: "#c9c1d6", muted: "#a8a0b8",
  primary: "#ff8a5c", primaryHover: "#ffa47d", onPrimary: "#0a0a0a", link: "#a0c3ec",
  warning: "#f5c84c", warningBg: "#2a2410", simBg: "#17150c", danger: "#ff4f7b", dangerBg: "#2a1018",
  success: "#4ade80", successBg: "#12241a", neutral: "#2a2433", plum: "#221522",
  soft: "#e2dbec", plumInk: "#e2c9d6", plumMuted: "#c9b8c6", btn2Hover: "#2a2236",
};
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const pairs = [
  ["onPrimary", "primary"], ["onPrimary", "primaryHover"], ["primary", "bg"], ["primary", "surface"],
  ["warning", "bg"], ["warning", "surface"], ["warning", "warningBg"], ["warning", "simBg"],
  ["danger", "bg"], ["danger", "surface"], ["danger", "dangerBg"],
  ["success", "bg"], ["success", "surface"], ["success", "successBg"],
  ["link", "bg"], ["link", "surface"], ["link", "plum"],
  ["text", "bg"], ["text", "surface"], ["text", "neutral"], ["text", "border"], ["text", "surface2"], ["text", "plum"],
  ["muted", "bg"], ["muted", "surface"], ["muted", "surface2"], ["text2", "surface"], ["text2", "plum"], ["text2", "simBg"],
  ["soft", "surface"], ["plumInk", "plum"], ["plumMuted", "plum"], ["text", "btn2Hover"],
];
let fail = 0;
for (const [f, b] of pairs) {
  const r = ratio(c[f], c[b]);
  if (r < 4.5) fail++;
  console.log(`${f.padEnd(12)} on ${b.padEnd(12)} ${r.toFixed(2)}${r < 4.5 ? "  < 4.5 FAIL" : ""}`);
}
process.exit(fail ? 1 : 0);
