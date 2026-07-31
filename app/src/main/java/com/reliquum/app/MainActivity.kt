package com.reliquum.app

import android.annotation.SuppressLint
import android.graphics.Color
import android.os.Bundle
import android.util.Log
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.reliquum.app.data.local.AppDatabase
import com.reliquum.app.data.repository.BalanceRepository
import com.reliquum.app.data.repository.TransactionRepository
import com.reliquum.app.domain.manager.BalanceManagerImpl
import com.reliquum.app.service.BridgeCache
import com.reliquum.app.service.ServiceController
import com.reliquum.app.webview.ReactBridge

class MainActivity : ComponentActivity() {

    private var webView: WebView? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        if (BuildConfig.DEBUG) {
            WebView.setWebContentsDebuggingEnabled(true)
        }

        // Initialize backend
        val database = AppDatabase.getInstance(this)
        val balanceRepo = BalanceRepository(
            balanceDao = database.balanceDao(),
            database = database
        )
        val transactionRepo = TransactionRepository(
            transactionDao = database.transactionDao()
        )
        val balanceManager = AppContainer.balanceManager
            ?: BalanceManagerImpl(balanceRepo = balanceRepo, transactionRepo = transactionRepo).also {
                AppContainer.balanceManager = it
            }
        val serviceController = ServiceController(this)

        val bridgeCache = BridgeCache(balanceRepo, transactionRepo)
        AppContainer.bridgeCache = bridgeCache
        bridgeCache.start()

        val reactBridge = ReactBridge(
            context = this,
            balanceManager = balanceManager,
            balanceRepo = balanceRepo,
            transactionRepository = transactionRepo,
            serviceController = serviceController,
            bridgeCache = bridgeCache
        )

        // Load self-contained HTML from assets (all CSS/JS/fonts inlined)
        val htmlContent = assets.open("react-ui/index.html")
            .bufferedReader().use { it.readText() }
        Log.d("Reliquum", "HTML loaded from assets, size: ${htmlContent.length} chars")

        // Create WebView directly (no Compose)
        val container = FrameLayout(this).apply {
            setBackgroundColor(Color.BLACK)
        }

        val wv = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            setBackgroundColor(Color.BLACK)
            webChromeClient = object : WebChromeClient() {
                override fun onConsoleMessage(msg: android.webkit.ConsoleMessage?): Boolean {
                    Log.d("Reliquum-JS", "${msg?.messageLevel()}: ${msg?.message()} [${msg?.sourceId()}:${msg?.lineNumber()}]")
                    return true
                }
            }
            addJavascriptInterface(reactBridge, ReactBridge.NAME)
            Log.d("Reliquum", "Calling loadDataWithBaseURL")
            loadDataWithBaseURL(
                "http://localhost/",
                htmlContent,
                "text/html",
                "UTF-8",
                null
            )
            Log.d("Reliquum", "loadDataWithBaseURL called successfully")
        }

        webView = wv
        container.addView(wv, FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.MATCH_PARENT
        ))

        setContentView(container)

        // Push new-transaction events from PaymentNotificationListener → React
        AppContainer.onNewTransaction = Runnable {
            webView?.evaluateJavascript("window.__reliquumOnNewTransaction?.()") {}
        }

        // Handle edge-to-edge system bar insets
        ViewCompat.setOnApplyWindowInsetsListener(container) { v, insets ->
            val systemBars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            v.setPadding(systemBars.left, systemBars.top, systemBars.right, systemBars.bottom)
            insets
        }
    }

    override fun onDestroy() {
        AppContainer.onNewTransaction = null
        AppContainer.bridgeCache?.stop()
        webView?.destroy()
        webView = null
        super.onDestroy()
    }
}
