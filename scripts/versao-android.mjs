// Grava a versão do APK a partir do número da execução do GitHub Actions:
// versionCode = GITHUB_RUN_NUMBER e versionName = "1.0.<numero>", casando com
// a tag da release (v1.0.<numero>) usada na verificação de atualização.
// Roda no hook capacitor:sync:after; fora do Actions (sem a variável), não
// altera nada para não sujar o projeto local.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const runNumber = process.env.GITHUB_RUN_NUMBER;
if (!runNumber || !/^\d+$/.test(runNumber)) {
  console.log("GITHUB_RUN_NUMBER ausente; versão do Android mantida.");
  process.exit(0);
}

const buildGradle = join("android", "app", "build.gradle");
if (!existsSync(buildGradle)) {
  console.log("android/app/build.gradle não encontrado; versão não aplicada.");
  process.exit(0);
}

const content = readFileSync(buildGradle, "utf8");
const patched = content
  .replace(/versionCode\s+\d+/, `versionCode ${runNumber}`)
  .replace(/versionName\s+"[^"]*"/, `versionName "1.0.${runNumber}"`);

if (patched === content) {
  console.log("versionCode/versionName não encontrados; nada a alterar.");
  process.exit(0);
}

writeFileSync(buildGradle, patched);
console.log(`Versão do Android aplicada: 1.0.${runNumber} (código ${runNumber}).`);
