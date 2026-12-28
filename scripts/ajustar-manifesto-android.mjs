// Bibliotecas antigas trazidas pelo Capacitor declaram atributos de
// <application> conflitantes com os do app (allowBackup, appComponentFactory).
// Declaramos tools:replace no manifesto gerado para o valor do app prevalecer.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const manifest = join("android", "app", "src", "main", "AndroidManifest.xml");
if (!existsSync(manifest)) {
  console.log("AndroidManifest não encontrado; ajuste ignorado.");
  process.exit(0);
}

let content = readFileSync(manifest, "utf8");
if (content.includes("tools:replace")) {
  console.log("Ajuste de manifesto já aplicado.");
  process.exit(0);
}

if (!content.includes("xmlns:tools")) {
  content = content.replace(
    'xmlns:android="http://schemas.android.com/apk/res/android"',
    'xmlns:android="http://schemas.android.com/apk/res/android"\n    xmlns:tools="http://schemas.android.com/tools"',
  );
}
content = content.replace(
  "<application",
  '<application\n        android:appComponentFactory="androidx.core.app.CoreComponentFactory"\n        tools:replace="android:allowBackup,android:appComponentFactory"',
);

writeFileSync(manifest, content);
console.log("Ajuste de manifesto aplicado.");
