// Aplica o ícone do Ws Music no projeto Android gerado pelo Capacitor.
// Roda automaticamente depois de cada `cap sync` (hook capacitor:sync:after).
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const res = join("android", "app", "src", "main", "res");
if (!existsSync(res)) {
  console.log("Projeto Android não encontrado; ícone não aplicado.");
  process.exit(0);
}

const icon = join("public", "icons", "icon-512.png");
const maskable = join("public", "icons", "icon-maskable-512.png");
const densities = ["mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"];

for (const density of densities) {
  const mipmap = join(res, `mipmap-${density}`);
  mkdirSync(mipmap, { recursive: true });
  copyFileSync(icon, join(mipmap, "ic_launcher.png"));
  copyFileSync(icon, join(mipmap, "ic_launcher_round.png"));
  // O ícone adaptativo (Android 8+) usa @mipmap/ic_launcher_foreground
  // sobre a cor de fundo; sem isso aparece o logo padrão do Capacitor.
  copyFileSync(maskable, join(mipmap, "ic_launcher_foreground.png"));
}

// Fundo do ícone adaptativo em azul, combinando com o degradê da logo.
const values = join(res, "values");
mkdirSync(values, { recursive: true });
writeFileSync(
  join(values, "ic_launcher_background.xml"),
  `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#0B5FFF</color>
</resources>
`,
);

console.log("Ícone do Ws Music aplicado no Android.");
