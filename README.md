# Ws Music

Player de música em português do Brasil, com tema azul, biblioteca automática e aplicativo Android nativo via Capacitor.

## Desenvolvimento web

```sh
npm install
npm run dev
```

No navegador, a biblioteca legada já importada continua disponível. O acesso automático ao MediaStore, as permissões Android e a reprodução nativa em segundo plano funcionam no aplicativo Android.

## Gerar e baixar o APK usando apenas o celular

Conecte o código do projeto ao GitHub em **Configurações do projeto > Git** no Lovable. A rotina **Gerar APK do Ws Music** roda no GitHub quando o código é enviado e também pode ser iniciada manualmente. Não é necessário instalar Android Studio no celular.

1. Abra o repositório no site do GitHub e entre na sua conta.
2. Abra **Actions** e selecione **Gerar APK do Ws Music**. Se a aba não aparecer, use a opção **Site para computador** do navegador.
3. Abra a execução mais recente. Aguarde o resultado verde; a primeira execução pode levar vários minutos.
4. Na seção **Artifacts**, toque em **Ws-Music-APK** para baixar o ZIP. O arquivo fica disponível por 30 dias.
5. Extraia o ZIP no gerenciador de arquivos do celular e abra **Ws-Music.apk**.
6. Se solicitado, permita **Instalar apps desconhecidos** para o gerenciador usado, toque em **Instalar** e depois desative essa permissão.
7. Abra o Ws Music e permita acesso às músicas do aparelho.

Para gerar novamente sem alterar o código, use **Actions > Gerar APK do Ws Music > Run workflow** e selecione a mesma branch sincronizada com o Lovable. Se o GitHub pedir para ativar Actions, autorize a execução nesse repositório. Se uma etapa falhar, abra a etapa vermelha para ver o motivo: um APK só estará disponível depois que a compilação terminar com sucesso.

Esta rotina gera um **APK de teste**, não uma versão para a Play Store. A assinatura de teste é mantida em cache para permitir atualizações enquanto esse cache existir. Se o GitHub apagar o cache, poderá ser necessário desinstalar a versão anterior, removendo os dados locais; faça backup das playlists antes. O GitHub pode aplicar limites ou cobranças de Actions conforme o plano e a cota do repositório; confira **Settings > Billing** na sua conta.

Adicionar o site à tela inicial não substitui o APK e não permite o escaneamento automático do MediaStore.

## Gerar o APK Android com computador (alternativa)

Pré-requisitos: Node.js 24 ou mais recente, JDK 21, Android Studio e o SDK Android exigido pelo Capacitor instalado.

```sh
git pull
npm install
npm run build
npx cap add android
npx cap sync
npx cap open android
```

O `npx cap add android` só deve ser executado na primeira vez. Nas próximas atualizações, use `npm run build` e `npx cap sync`.

No Android Studio:

1. Aguarde a sincronização do Gradle terminar.
2. Conecte um aparelho ou crie um emulador e use **Run** para testar.
3. Para gerar um APK de teste, abra **Build > Build App Bundle(s) / APK(s) > Build APK(s)**.
4. O APK ficará em `android/app/build/outputs/apk/debug/app-debug.apk`.

O identificador do aplicativo é `com.wsmusic.app`. O plugin local em `native-plugins/media-store` solicita as permissões, consulta o MediaStore e mantém a notificação de reprodução com um serviço nativo.

## Tecnologias

- TanStack Start, React e TypeScript
- Tailwind CSS
- Capacitor Android
- IndexedDB para metadados, favoritos, histórico e contagens; arquivos do Android não são copiados
