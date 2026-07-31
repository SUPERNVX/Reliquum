# Regras ProGuard para o Reliquum App
# Este arquivo pode ser expandido conforme necessário para releases.

# Mantém as entidades do Room (usadas por反射)
-keep class com.reliquum.app.data.local.entity.** { *; }

# Mantém os DAOs do Room
-keep class com.reliquum.app.data.local.dao.** { *; }

# Mantém ReactBridge e seus métodos JavascriptInterface
-keep class com.reliquum.app.webview.ReactBridge { *; }

# Mantém Application class
-keep class com.reliquum.app.ReliquumApp { *; }
