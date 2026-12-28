// O Capacitor 9 usa compileSdk 37, mas o pacote do SDK do Google se chama
// "platforms;android-37.0" (com .0). O workflow lê o compileSdkVersion do
// variables.gradle para montar o nome do pacote, então inserimos uma primeira
// linha com 37.0 só para essa leitura; a linha seguinte, sem espaços ao redor
// do "=", define o valor inteiro 37 que o Gradle realmente usa.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const variables = join("android", "variables.gradle");
if (!existsSync(variables)) {
  console.log("variables.gradle não encontrado; ajuste de SDK ignorado.");
  process.exit(0);
}

const content = readFileSync(variables, "utf8");
if (content.includes("compileSdkVersion = 37.0")) {
  console.log("Ajuste de SDK já aplicado.");
  process.exit(0);
}

const patched = content.replace(
  /compileSdkVersion = 37\b/,
  "compileSdkVersion = 37.0\n    compileSdkVersion=37",
);
if (patched === content) {
  console.log("compileSdkVersion 37 não encontrado; nada a ajustar.");
  process.exit(0);
}

writeFileSync(variables, patched);
console.log("Ajuste de SDK aplicado: pacote android-37.0, compileSdk 37.");
