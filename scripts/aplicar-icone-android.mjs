// Aplica o ícone do Ws Music no projeto Android gerado pelo Capacitor.
// Roda automaticamente depois de cada `cap sync` (hook capacitor:sync:after).
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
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
  const drawable = join(res, `drawable-${density}`);
  mkdirSync(mipmap, { recursive: true });
  mkdirSync(drawable, { recursive: true });
  copyFileSync(icon, join(mipmap, "ic_launcher.png"));
  copyFileSync(icon, join(mipmap, "ic_launcher_round.png"));
  copyFileSync(maskable, join(drawable, "ic_launcher_foreground.png"));
}

console.log("Ícone do Ws Music aplicado no Android.");
