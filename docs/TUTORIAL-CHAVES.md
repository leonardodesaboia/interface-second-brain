# Tutorial — Configurando as Integrações

> Como obter cada credencial do `.env.local`. O chat com Claude **não precisa de chave** — usa sua assinatura.

---

## 1. Claude (chat JARVIS) — via assinatura ✅ já funcionando

O chat usa o **login do Claude Code** desta máquina (sua assinatura Pro/Max), através do Claude Agent SDK. Nada a configurar:

- Você já está logado (foi testado e está funcionando).
- Se um dia der erro de autenticação: rode `claude` no terminal e use `/login`.
- O campo `ANTHROPIC_API_KEY` no `.env.local` deve ficar **vazio** — se preenchido, a aplicação passa a usar a API paga por token em vez da assinatura.

---

## 2. ElevenLabs (voz do JARVIS) — ✅ chave já adicionada

Sua `ELEVENLABS_API_KEY` já está no `.env.local`. Sem `ELEVENLABS_VOICE_ID`, a aplicação usa a voz padrão **Rachel** — já funciona.

### Para escolher outra voz (opcional)

1. Acesse [elevenlabs.io](https://elevenlabs.io) e faça login.
2. Menu lateral → **Voices** → aba **Voice Library** (ou **Explore**).
3. Filtre por idioma **Portuguese** e ouça as amostras — o modelo usado (`eleven_multilingual_v2`) fala pt-BR com qualquer voz, mas vozes treinadas em português soam mais naturais.
4. Clique na voz → **Add to my voices** (se for da biblioteca).
5. Em **My Voices**, clique nos três pontinhos da voz → **Copy Voice ID** (algo como `pNInz6obpgDQGcFmaJgB`).
6. Cole no `.env.local`:
   ```env
   ELEVENLABS_VOICE_ID=pNInz6obpgDQGcFmaJgB
   ```
7. Reinicie o `npm run dev`.

> **Plano gratuito:** ~10.000 créditos/mês (≈ 10 minutos de áudio). Quando acabar, o JARVIS cai automaticamente para a voz nativa do navegador — nada quebra.
>
> Onde fica a chave (caso precise gerar outra): avatar no canto inferior esquerdo → **API Keys** → **Create API Key**.

---

## 3. Instagram (métricas de posts)

É a mais burocrática. Pré-requisitos: conta Instagram **profissional** (Business ou Creator) vinculada a uma **Página do Facebook**.

### Passo A — Preparar a conta

1. No app do Instagram: **Configurações → Tipo de conta e ferramentas → Mudar para conta profissional** (escolha Creator ou Business — ambas funcionam).
2. Crie uma Página no Facebook se não tiver (pode ser vazia, só sua): [facebook.com/pages/create](https://www.facebook.com/pages/create).
3. Vincule o Instagram à Página: no Facebook, **Página → Configurações → Contas vinculadas → Instagram → Conectar**.

### Passo B — Criar o app na Meta

1. Acesse [developers.facebook.com](https://developers.facebook.com) e faça login com a mesma conta do Facebook.
2. **My Apps → Create App** → caso de uso **Other** → tipo **Business** → dê um nome (ex.: "JARVIS Metrics").
3. No painel do app, anote o **App ID** e o **App Secret** (em **App Settings → Basic**).

### Passo C — Gerar o token

1. Abra o **Graph API Explorer**: [developers.facebook.com/tools/explorer](https://developers.facebook.com/tools/explorer).
2. No canto direito, selecione o seu app em **Meta App**.
3. Em **Permissions**, adicione:
   - `instagram_basic`
   - `instagram_manage_insights`
   - `pages_show_list`
   - `pages_read_engagement`
   - `business_management`
4. Clique **Generate Access Token** → autorize, selecionando a sua Página e a conta do Instagram quando perguntado.
5. Copie o token gerado (curto, dura ~1h — vamos trocar por um longo).

### Passo D — Descobrir o seu INSTAGRAM_USER_ID

Ainda no Graph API Explorer (com o token gerado):

1. Faça a query `me/accounts` → **Submit**. Copie o `id` da sua Página.
2. Faça a query `{ID_DA_PAGINA}?fields=instagram_business_account` → **Submit**.
3. O `instagram_business_account.id` retornado é o seu **INSTAGRAM_USER_ID** (um número longo, ex.: `17841405822304914`).

### Passo E — Trocar por um token de longa duração (60 dias)

No navegador (ou curl), acesse, substituindo os 3 valores:

```
https://graph.facebook.com/v21.0/oauth/access_token?grant_type=fb_exchange_token&client_id=SEU_APP_ID&client_secret=SEU_APP_SECRET&fb_exchange_token=TOKEN_CURTO
```

A resposta traz `access_token` — esse é o **INSTAGRAM_ACCESS_TOKEN** (válido por ~60 dias; depois repita os passos C e E).

### Passo F — Configurar

```env
INSTAGRAM_ACCESS_TOKEN=EAAG...token_longo
INSTAGRAM_USER_ID=17841405822304914
```

Reinicie o servidor e abra `/metrics`.

> **Observações:**
> - Insights de posts antigos (anteriores à conversão para conta profissional) podem vir zerados — é limitação da Meta, não do app.
> - O app pode ficar em "Development Mode" para sempre — como só VOCÊ usa (admin do app), não precisa passar por App Review.

---

## 4. TikTok (métricas de vídeos)

Também exige registro de desenvolvedor e tem a fricção extra de o token expirar em 24h.

### Passo A — Registrar app

1. Acesse [developers.tiktok.com](https://developers.tiktok.com) e faça login com sua conta TikTok.
2. **Manage apps → Connect an app** → preencha nome ("JARVIS Metrics"), categoria, descrição.
3. Em **Add products**, adicione **Login Kit** e **Display API**.
4. Em **Scopes**, solicite `user.info.basic` e `video.list`.
5. Anote o **Client Key** e o **Client Secret**.
6. Em Login Kit, configure um **Redirect URI** — precisa ser HTTPS. Para uso pessoal, uma opção prática é `https://localhost:3000/callback` (alguns painéis aceitam) ou usar a opção de **Sandbox** abaixo.

### Passo B — Sandbox (caminho mais fácil para uso pessoal)

1. No painel do app, crie um **Sandbox** (aba Sandbox → Create).
2. Em **Target Users**, adicione a sua própria conta TikTok.
3. O sandbox permite gerar tokens de teste para os usuários-alvo sem passar pelo App Review — suficiente para ler os SEUS vídeos.

### Passo C — Obter o access token (OAuth)

1. Monte a URL de autorização e abra no navegador:
   ```
   https://www.tiktok.com/v2/auth/authorize/?client_key=SEU_CLIENT_KEY&response_type=code&scope=user.info.basic,video.list&redirect_uri=SUA_REDIRECT_URI&state=xyz
   ```
2. Autorize → você será redirecionado para a redirect URI com `?code=...` na URL. Copie o `code`.
3. Troque o code pelo token:
   ```bash
   curl -X POST https://open.tiktokapis.com/v2/oauth/token/ \
     -H "Content-Type: application/x-www-form-urlencoded" \
     -d "client_key=SEU_CLIENT_KEY" \
     -d "client_secret=SEU_CLIENT_SECRET" \
     -d "code=CODE_COPIADO" \
     -d "grant_type=authorization_code" \
     -d "redirect_uri=SUA_REDIRECT_URI"
   ```
4. A resposta traz `access_token` (expira em **24h**) e `refresh_token` (dura 365 dias).

### Passo D — Configurar

```env
TIKTOK_ACCESS_TOKEN=act.token...
```

> **Limitação importante:** o token do TikTok expira em 24 horas. Para renovar, use o `refresh_token`:
> ```bash
> curl -X POST https://open.tiktokapis.com/v2/oauth/token/ \
>   -H "Content-Type: application/x-www-form-urlencoded" \
>   -d "client_key=SEU_CLIENT_KEY" \
>   -d "client_secret=SEU_CLIENT_SECRET" \
>   -d "grant_type=refresh_token" \
>   -d "refresh_token=SEU_REFRESH_TOKEN"
> ```
> Se quiser, dá para automatizar isso depois (guardar `refresh_token` no `.env.local` e a aplicação renovar sozinha) — me avise quando tiver as credenciais.

---

## Ordem sugerida

| Prioridade | Integração | Esforço | Status |
|---|---|---|---|
| — | Claude (chat) | zero | ✅ funcionando via assinatura |
| — | ElevenLabs | zero (voz padrão) / 5 min (escolher voz) | ✅ chave adicionada |
| 1ª | Instagram | ~30-40 min | pendente |
| 2ª | TikTok | ~30 min + renovação diária | pendente |

Sempre **reinicie o `npm run dev`** depois de editar o `.env.local`.
