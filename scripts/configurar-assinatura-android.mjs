// Fixa a assinatura de debug no keystore reaproveitado pelo cache do
// GitHub Actions. Sem isto o Gradle usa outro caminho e gera uma chave
// nova a cada execução, impedindo atualizar o app por cima.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const keystore = join(homedir(), ".android", "debug.keystore");
const gradlePath = "android/app/build.gradle";
if (!existsSync(keystore) || !existsSync(gradlePath)) process.exit(0);

let gradle = readFileSync(gradlePath, "utf8");
if (gradle.includes("wsMusicDebug")) process.exit(0);

const signing = `    signingConfigs {
        wsMusicDebug {
            storeFile file("${keystore.replaceAll("\\", "/")}")
            storePassword "android"
            keyAlias "androiddebugkey"
            keyPassword "android"
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.wsMusicDebug
        }
`;
gradle = gradle.replace("    buildTypes {\n", signing);
writeFileSync(gradlePath, gradle);
console.log("Assinatura de debug fixada em", keystore);
