package com.reliquum.app

import android.annotation.SuppressLint
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.util.Log
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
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

    /** CSV aguardando o retorno do file picker (SAF CreateDocument). */
    private var pendingExportCsv: String? = null

    private val createDocumentLauncher = registerForActivityResult(
        ActivityResultContracts.CreateDocument("text/csv")
    ) { uri: Uri? ->
        val csv = pendingExportCsv
        pendingExportCsv = null
        if (uri == null) {
            Log.d("Reliquum", "Export cancelled by user")
            return@registerForActivityResult
        }
        if (csv == null) {
            Toast.makeText(this, "Export failed: no data", Toast.LENGTH_SHORT).show()
            return@registerForActivityResult
        }
        runCatching {
            contentResolver.openOutputStream(uri)?.use { out ->
                out.write(csv.toByteArray(Charsets.UTF_8))
            } ?: throw IllegalStateException("Cannot open output stream")
        }.onSuccess {
            Toast.makeText(this, "Statement saved", Toast.LENGTH_SHORT).show()
        }.onFailure { e ->
            Log.e("Reliquum", "Export write error", e)
            Toast.makeText(this, "Export failed: ${e.message}", Toast.LENGTH_LONG).show()
        }
    }

    /** Pending <input type="file"> callback from the WebView (CSV import). */
    private var fileChooserCallback: ValueCallback<Array<Uri>>? = null

    private val filePickerLauncher = registerForActivityResult(
        ActivityResultContracts.GetContent()
    ) { uri: Uri? ->
        val cb = fileChooserCallback
        fileChooserCallback = null
        if (cb == null) return@registerForActivityResult
        if (uri == null) {
            Log.d("Reliquum", "Import picker cancelled by user")
            cb.onReceiveValue(null)
            return@registerForActivityResult
        }
        cb.onReceiveValue(arrayOf(uri))
    }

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
            bridgeCache = bridgeCache,
            onExportCsv = { csv, fileName -> requestExport(csv, fileName) }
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

                /**
                 * Enables <input type="file"> inside the WebView (CSV import).
                 * Opens the system picker; the chosen file is handed back
                 * to the WebView, which reads it via FileReader.
                 */
                override fun onShowFileChooser(
                    view: WebView?,
                    filePathCallback: ValueCallback<Array<Uri>>,
                    fileChooserParams: FileChooserParams
                ): Boolean {
                    fileChooserCallback?.onReceiveValue(null)
                    fileChooserCallback = filePathCallback
                    return try {
                        filePickerLauncher.launch("*/*")
                        true
                    } catch (e: Exception) {
                        Log.e("Reliquum", "Import picker error", e)
                        fileChooserCallback = null
                        filePathCallback.onReceiveValue(null)
                        false
                    }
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

    /**
     * Opens the system file picker (SAF) so the user chooses where
     * to save the exported CSV. Called from the JS bridge thread,
     * so the launcher call is posted to the main thread.
     */
    private fun requestExport(csv: String, fileName: String) {
        pendingExportCsv = csv
        runOnUiThread {
            runCatching {
                createDocumentLauncher.launch(fileName)
            }.onFailure { e ->
                Log.e("Reliquum", "Export picker error", e)
                pendingExportCsv = null
                Toast.makeText(this, "Export failed: ${e.message}", Toast.LENGTH_LONG).show()
            }
        }
    }
}
