# 🐛 Relatório de Debug — React no WebView Android

## Projeto: Reliquum
**Objetivo:** Carregar uma aplicação React (Vite + TypeScript + Tailwind CSS v4) dentro de um WebView Android.

---

## ✅ SOLUÇÃO FINAL (funcional)

### Arquitetura que funciona

```
React (Vite build) → copy-to-android.js → HTML autocontido → Android WebView
```

#### Frontend (`react-ui/`)
- **Build:** Vite 8.1 + React 19 + Tailwind CSS v4
- **`npm run deploy`** → `vite build && node copy-to-android.js`
- **Output:** Um único arquivo `app/src/main/assets/react-ui/index.html` (~2.4 MB) com CSS, JS e fontes (base64) tudo inline

#### Backend (`app/`)
- **WebView direto** via `setContentView(webView)` — **NÃO usa Compose `AndroidView`**
- `FrameLayout` como container com padding para system bars
- `loadDataWithBaseURL("http://localhost/", htmlContent, "text/html", "UTF-8", null)`
- `enableEdgeToEdge()` + `ViewCompat.setOnApplyWindowInsetsListener` para system bars

### Arquivos-chave

#### `app/.../MainActivity.kt`
```kotlin
// Cria WebView direto — SEM Compose
val container = FrameLayout(this).apply { setBackgroundColor(Color.BLACK) }
val wv = WebView(this).apply {
    settings.javaScriptEnabled = true
    settings.domStorageEnabled = true
    loadDataWithBaseURL("http://localhost/", htmlContent, "text/html", "UTF-8", null)
}
container.addView(wv, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
setContentView(container)

// System bars
ViewCompat.setOnApplyWindowInsetsListener(container) { v, insets ->
    val systemBars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
    v.setPadding(systemBars.left, systemBars.top, systemBars.right, systemBars.bottom)
    insets
}
```

#### `react-ui/copy-to-android.js`
- Lê os arquivos do `dist/` (Vite build output)
- Substitui `dvh` → `vh` no CSS (Android WebView não suporta `dvh`)
- Escapa `</script>` → `<\/script>` no JS inline
- Base64 das fontes Inter e Fraunces no CSS
- Gera HTML autocontido (tudo inline, zero requests externos)

### Pipeline de deploy
```bash
cd react-ui
npm run deploy        # vite build + gera HTML inline no assets/
cd ../
./gradlew installDebug  # compila e instala no dispositivo
```

---

## 🔴 Causa Raiz do Problema (e como foi resolvido)

### O problema final: Tela escura com barra de diagnóstico verde

**Sintoma:** O HTML carregava, JS executava, React montava o DOM (confirmado via `chrome://inspect` Elements), mas o conteúdo era **visualmente invisível**. Apenas a barra de diagnóstico fixa (`position:fixed; z-index:99999`) aparecia.

**Causa raiz:** O **Compose `AndroidView`** envolto em `Surface` com `MaterialTheme.colorScheme.background` estava causando invisibilidade do WebView. O `Surface` renderiza uma camada opaca e o `AndroidView` dentro dele, apesar de conter o DOM correto, não ficava visível.

**Solução:** Trocar de Compose para View tradicional:
```kotlin
// ANTES (não funciona — conteúdo invisível)
setContent {
    Surface(modifier = Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
        AndroidView(
            factory = { ctx -> WebView(ctx).also { /* ... */ } },
            modifier = Modifier.fillMaxSize().systemBarsPadding()
        )
    }
}

// DEPOIS (funciona)
val container = FrameLayout(this)
container.addView(webView)
setContentView(container)
ViewCompat.setOnApplyWindowInsetsListener(container) { v, insets -> /* system bars */ }
```

### Causa raiz secundária: `dvh` CSS não suportado

**Sintoma:** Mesmo após resolver o problema do Compose, o conteúdo não aparecia corretamente.

**Causa:** O CSS usava `dvh` (dynamic viewport height) que não é suportado no Android WebView em versões anteriores ao Chrome 108 (Android 7-11 e WebViews antigos). Isso causava colapso das dimensões do `.phone` frame.

**Solução:** No `copy-to-android.js`, substituir `dvh` → `vh` no CSS compilado:
```js
const cssContent = readFileSync(cssFile, 'utf-8').replace(/dvh/g, 'vh');
```

No Android WebView não há barra de navegador que reflow, então `vh` é correto.

---

## 📜 Histórico Completo de Tentativas

### Tentativa 1: `file://` protocol
- **Erro:** `Unsafe attempt to load URL file:///... 'file:' URLs are treated as unique security origins`
- **Causa:** Android WebView bloqueia `file://` protocol

### Tentativa 2: `loadDataWithBaseURL(null, ...)`
- **Erro:** `React error #299 — Target container is not a DOM element`
- **Causa:** Origem `about:blank` confunde React's `createRoot`

### Tentativa 3-4: IIFE bundle
- **Erro:** CORS + sintaxe; CSS não gerado pelo `@tailwindcss/vite` em modo IIFE
- **Causa:** IIFE incompatível com Tailwind CSS v4

### Tentativa 5: `loadDataWithBaseURL("file:///...", ...)`
- **Erro:** `ERR_FILE_NOT_FOUND`

### Tentativa 6: HTML inline + base URL null
- **Erro:** `React error #299` persiste por causa de `about:blank`

### Tentativa 7: WebViewAssetLoader + IIFE
- **Resultado:** Tela preta
- **Causa:** IIFE + Tailwind = sem CSS

### Tentativa 8-9: WebViewAssetLoader + JS inline
- **Erro:** `SyntaxError: Unexpected end of input`
- **Causa:** `</script>` no bundle JS minificado fecha a tag `<script>` inline prematuramente

### Tentativa 10: WebViewAssetLoader + Custom PathHandler
- **Resultado:** Tela preta
- **Causa:** ES modules não executavam corretamente no WebView

### Tentativa 11: HTML inline + `loadDataWithBaseURL("http://localhost/", ...)`
- **Resultado:** Barra de diagnóstico verde + React monta DOM mas conteúdo invisível
- **Causa:** Compose `AndroidView` + `Surface` causava invisibilidade visual

### Tentativa 12 ✅: `setContentView(webView)` direto (SEM Compose)
- **Resultado:** Tudo funcional!
- **Mudança:** Removido Compose, usando View tradicional

---

## 🔧 Notas Importantes

### CSS `</script>` escaping
O bundle JS do Vite pode conter `</script>` em strings minificadas. No `copy-to-android.js`, é obrigatório:
```js
const safeJs = jsContent.replace(/<\/script/gi, '<\\/script');
```

### CSS Tailwind v4 + `dvh`
Tailwind CSS v4 deduplica propriedades CSS. Se você declarar:
```css
height: 100vh;
height: 100dvh;
```
O Tailwind mantém apenas a última. A solução é substituir `dvh` → `vh` no build para Android (já feito no `copy-to-android.js`).

### `enableEdgeToEdge()` + WebView
Quando usando `enableEdgeToEdge()`, o conteúdo desenha atrás das system bars. É necessário usar `ViewCompat.setOnApplyWindowInsetsListener` para adicionar padding adequado ao container do WebView.

---

## 📦 Dependências

- `react-ui/`: React 19.2.7, Vite 8.1.1, Tailwind CSS 4.3.3, TypeScript 6.0.2
- `app/`: minSdk 24, targetSdk 34, androidx.webkit:webkit:1.12.1, Room, Kotlin
