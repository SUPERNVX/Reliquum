# Design Document: Reliquum App

## Overview

Reliquum é um aplicativo Android que monitora passivamente notificações do Samsung Pay, deduzindo automaticamente despesas de um saldo global configurado manualmente. O sistema utiliza uma arquitetura orientada a eventos para processar transações em tempo real com eficiência máxima de bateria.

### Core Architecture Principles

- **Event-Driven**: O sistema reage apenas a notificações do sistema Android, sem polling
- **MVVM Pattern**: Separação clara entre camadas de apresentação (Jetpack Compose), lógica de negócio (ViewModels) e dados (Room Database)
- **Reactive UI**: Jetpack Compose com StateFlow para atualizações automáticas da interface
- **Local-First**: Todas as operações são locais, sem comunicação de rede
- **Performance-Optimized**: Processamento de transações < 50ms, atualização de UI < 100ms

### Technology Stack

- **UI**: Jetpack Compose + Material Design 3
- **Architecture**: MVVM com ViewModels
- **Database**: Room (SQLite)
- **Reactive Programming**: Kotlin Coroutines + Flow/StateFlow
- **Background Processing**: NotificationListenerService + Foreground Service
- **Target**: Android API 24+ (Nougat), otimizado para Samsung One UI

## Architecture

### System Architecture Diagram

```mermaid
graph TB
    subgraph "Android System"
        SamsungPay[Samsung Pay App]
        NotificationSystem[Android Notification System]
    end
    
    subgraph "Reliquum App"
        subgraph "Service Layer"
            NotificationListener[NotificationListenerService]
            ForegroundService[ForegroundService]
        end
        
        subgraph "Business Logic Layer"
            TransactionParser[Transaction Parser]
            BalanceManager[Balance Manager]
        end
        
        subgraph "Data Layer"
            RoomDB[(Room Database)]
            TransactionRepo[Transaction Repository]
            BalanceRepo[Balance Repository]
        end
        
        subgraph "Presentation Layer"
            ViewModel[MainViewModel]
            ComposeUI[Compose UI]
        end
    end
    
    SamsungPay -->|Posts Notification| NotificationSystem
    NotificationSystem -->|Notification Event| NotificationListener
    NotificationListener -->|Raw Notification Data| TransactionParser
    TransactionParser -->|Validated Transaction| BalanceManager
    BalanceManager -->|Update Balance| BalanceRepo
    BalanceManager -->|Store Transaction| TransactionRepo
    BalanceRepo -->|Read/Write| RoomDB
    TransactionRepo -->|Read/Write| RoomDB
    RoomDB -->|Flow Emissions| ViewModel
    ViewModel -->|StateFlow| ComposeUI
    ComposeUI -->|User Actions| ViewModel
    ViewModel -->|Commands| BalanceManager
    ForegroundService -.->|Keeps Alive| NotificationListener
```

### Event Flow: Transaction Processing

```mermaid
sequenceDiagram
    participant SP as Samsung Pay
    participant NS as Notification System
    participant NL as NotificationListener
    participant TP as TransactionParser
    participant BM as BalanceManager
    participant DB as Room Database
    participant VM as ViewModel
    participant UI as Compose UI
    
    SP->>NS: Post payment notification
    NS->>NL: onNotificationPosted(notification)
    NL->>NL: Filter by package name
    alt Is Samsung Pay
        NL->>TP: parse(title, message)
        TP->>TP: Extract merchant & amount (Regex)
        TP->>TP: Validate & convert to Float
        alt Valid transaction
            TP->>BM: processTransaction(transaction)
            BM->>DB: Begin transaction
            DB->>DB: SELECT balance
            DB->>DB: UPDATE balance = balance - amount
            DB->>DB: INSERT transaction record
            DB->>DB: Commit transaction
            DB-->>VM: Flow emission (new balance)
            VM-->>UI: StateFlow update
            UI->>UI: Recompose with new data
        else Invalid format
            TP->>TP: Log error & discard
        end
    else Not Samsung Pay
        NL->>NL: Ignore notification
    end
```

### Layer Responsibilities

#### Service Layer
- **NotificationListenerService**: Intercepta notificações do sistema, filtra por package name do Samsung Pay
- **ForegroundService**: Mantém o processo ativo mesmo quando o app não está visível, exibe notificação persistente

#### Business Logic Layer
- **TransactionParser**: Extrai e valida dados de notificações usando Regex, converte strings monetárias para Float
- **BalanceManager**: Orquestra operações de saldo (dedução atômica, persistência de histórico)

#### Data Layer
- **Room Database**: Persistência SQLite com entidades Balance e Transaction
- **Repositories**: Abstraem acesso ao banco de dados, expõem Flows para reatividade

#### Presentation Layer
- **ViewModel**: Gerencia estado da UI, expõe StateFlow/LiveData, processa ações do usuário
- **Compose UI**: Interface declarativa com Material Design 3, reage automaticamente a mudanças de estado

## Components and Interfaces

### 1. NotificationListenerService

```kotlin
class PaymentNotificationListener : NotificationListenerService() {
    interface Callback {
        fun onPaymentNotificationReceived(title: String, message: String)
    }
    
    override fun onNotificationPosted(sbn: StatusBarNotification) {
        if (sbn.packageName == SAMSUNG_PAY_PACKAGE) {
            val notification = sbn.notification
            val title = notification.extras.getString(Notification.EXTRA_TITLE) ?: ""
            val message = notification.extras.getString(Notification.EXTRA_TEXT) ?: ""
            callback.onPaymentNotificationReceived(title, message)
        }
    }
}
```

**Responsibilities**:
- Bind to Android NotificationListenerService API
- Filter notifications by package name (com.samsung.android.spay)
- Extract title and message fields
- Delegate to TransactionParser via callback

**Performance Constraint**: Event-driven (no polling), minimal processing time

---

### 2. ForegroundService

```kotlin
class MonitoringForegroundService : Service() {
    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val notification = createNotification()
        startForeground(NOTIFICATION_ID, notification)
        return START_STICKY
    }
    
    private fun createNotification(): Notification {
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Smart Ledger ativo")
            .setContentText("Monitorando transações do Samsung Pay")
            .setSmallIcon(R.drawable.ic_notification)
            .build()
    }
}
```

**Responsibilities**:
- Keep app process alive on Samsung One UI
- Display persistent notification while monitoring
- Start/stop based on user toggle

**Constraints**:
- Must use FOREGROUND_SERVICE permission
- API 34+ requires FOREGROUND_SERVICE_SPECIAL_USE

---

### 3. TransactionParser

```kotlin
data class ParseResult(
    val merchant: String,
    val amount: Float,
    val timestamp: Long
)

sealed class ParseError {
    object InvalidFormat : ParseError()
    object InvalidAmount : ParseError()
    object EmptyFields : ParseError()
}

interface TransactionParser {
    fun parse(title: String, message: String): Result<ParseResult, ParseError>
}

class RegexTransactionParser : TransactionParser {
    private val amountRegex = Regex("""R?\$?\s?([0-9]+[,.]?[0-9]*)""")
    
    override fun parse(title: String, message: String): Result<ParseResult, ParseError> {
        val startTime = System.currentTimeMillis()
        
        // Extract merchant from title
        val merchant = title.trim()
        if (merchant.isEmpty()) return Err(ParseError.EmptyFields)
        
        // Extract amount from message
        val matchResult = amountRegex.find(message)
            ?: return Err(ParseError.InvalidFormat)
        
        val cleanedAmount = matchResult.groupValues[1]
            .replace(",", ".")
            .replace("R$", "")
            .replace("$", "")
            .trim()
        
        val amount = cleanedAmount.toFloatOrNull()
            ?: return Err(ParseError.InvalidAmount)
        
        val elapsed = System.currentTimeMillis() - startTime
        require(elapsed < 50) { "Parsing exceeded 50ms limit" }
        
        return Ok(ParseResult(merchant, amount, System.currentTimeMillis()))
    }
}
```

**Responsibilities**:
- Extract merchant name from notification title
- Extract monetary amount from message using Regex
- Clean monetary symbols (R$, $, commas, periods)
- Validate and convert to Float
- Return structured ParseResult or ParseError

**Performance Constraint**: Must complete within 50ms

**Validation Rules**:
- Title must be non-empty
- Message must contain a pattern matching amountRegex
- Cleaned amount string must convert to valid Float

---

### 4. BalanceManager

```kotlin
interface BalanceManager {
    suspend fun deductTransaction(transaction: ParseResult)
    suspend fun updateBalance(newBalance: Float)
    fun getBalanceFlow(): Flow<Float>
    fun getTransactionsFlow(): Flow<List<Transaction>>
}

class BalanceManagerImpl(
    private val balanceRepo: BalanceRepository,
    private val transactionRepo: TransactionRepository
) : BalanceManager {
    
    override suspend fun deductTransaction(transaction: ParseResult) {
        val startTime = System.currentTimeMillis()
        
        balanceRepo.executeInTransaction {
            val currentBalance = balanceRepo.getBalance()
            val newBalance = currentBalance - transaction.amount
            balanceRepo.setBalance(newBalance)
            
            transactionRepo.insert(
                Transaction(
                    merchant = transaction.merchant,
                    amount = transaction.amount,
                    timestamp = transaction.timestamp,
                    resultingBalance = newBalance
                )
            )
        }
        
        val elapsed = System.currentTimeMillis() - startTime
        require(elapsed < 50) { "Database operation exceeded 50ms limit" }
    }
    
    override suspend fun updateBalance(newBalance: Float) {
        balanceRepo.setBalance(newBalance)
    }
    
    override fun getBalanceFlow(): Flow<Float> = balanceRepo.balanceFlow
    
    override fun getTransactionsFlow(): Flow<List<Transaction>> = 
        transactionRepo.getAllTransactions()
}
```

**Responsibilities**:
- Atomic balance deduction and transaction storage
- Manual balance updates
- Expose reactive Flows for UI consumption
- Retry logic on database failure (1 retry attempt)

**Performance Constraint**: Database operations < 50ms

**Transaction Semantics**:
- All operations within `deductTransaction` execute atomically
- Negative balances are allowed
- Transactions stored chronologically

---

### 5. Room Database Entities

```kotlin
@Entity(tableName = "balance")
data class BalanceEntity(
    @PrimaryKey val id: Int = 1,
    val amount: Float
)

@Entity(tableName = "transactions")
data class Transaction(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val merchant: String,
    val amount: Float,
    val timestamp: Long,
    val resultingBalance: Float
)

@Dao
interface BalanceDao {
    @Query("SELECT amount FROM balance WHERE id = 1")
    fun getBalanceFlow(): Flow<Float>
    
    @Query("SELECT amount FROM balance WHERE id = 1")
    suspend fun getBalance(): Float
    
    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun setBalance(balance: BalanceEntity)
    
    @Transaction
    suspend fun executeInTransaction(block: suspend () -> Unit)
}

@Dao
interface TransactionDao {
    @Insert
    suspend fun insert(transaction: Transaction)
    
    @Query("SELECT * FROM transactions ORDER BY timestamp DESC")
    fun getAllTransactions(): Flow<List<Transaction>>
}
```

**Schema Design**:
- **balance** table: Single-row table (id=1) storing current balance
- **transactions** table: Append-only log with chronological index

**Indexing**: Default index on `timestamp` for efficient chronological queries

---

### 6. ViewModel

```kotlin
data class UiState(
    val balance: Float = 0f,
    val transactions: List<Transaction> = emptyList(),
    val isMonitoring: Boolean = false
)

class MainViewModel(
    private val balanceManager: BalanceManager,
    private val serviceController: ServiceController
) : ViewModel() {
    
    private val _uiState = MutableStateFlow(UiState())
    val uiState: StateFlow<UiState> = _uiState.asStateFlow()
    
    init {
        viewModelScope.launch {
            combine(
                balanceManager.getBalanceFlow(),
                balanceManager.getTransactionsFlow()
            ) { balance, transactions ->
                _uiState.update { 
                    it.copy(balance = balance, transactions = transactions)
                }
            }.collect()
        }
    }
    
    fun updateBalance(newBalance: Float) {
        viewModelScope.launch {
            balanceManager.updateBalance(newBalance)
        }
    }
    
    fun toggleMonitoring() {
        val newState = !_uiState.value.isMonitoring
        if (newState) {
            serviceController.startForegroundService()
        } else {
            serviceController.stopForegroundService()
        }
        _uiState.update { it.copy(isMonitoring = newState) }
    }
}
```

**Responsibilities**:
- Aggregate state from multiple data sources
- Expose single StateFlow to UI
- Handle user actions (balance update, service toggle)

**Reactive Flow**: Database changes automatically propagate through Flow → StateFlow → UI recomposition

---

### 7. Compose UI

```kotlin
@Composable
fun MainScreen(viewModel: MainViewModel) {
    val uiState by viewModel.uiState.collectAsState()
    
    Column(modifier = Modifier.fillMaxSize().padding(16.dp)) {
        // Balance Card
        Card(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(16.dp)) {
                Text("Saldo Atual", style = MaterialTheme.typography.titleMedium)
                Text(
                    text = formatCurrency(uiState.balance),
                    style = MaterialTheme.typography.headlineLarge
                )
                
                // Manual balance input
                var balanceInput by remember { mutableStateOf("") }
                Row {
                    TextField(
                        value = balanceInput,
                        onValueChange = { balanceInput = it },
                        label = { Text("Atualizar saldo") }
                    )
                    Button(onClick = {
                        balanceInput.toFloatOrNull()?.let { 
                            viewModel.updateBalance(it)
                            balanceInput = ""
                        }
                    }) {
                        Text("OK")
                    }
                }
            }
        }
        
        // Monitoring toggle
        Row(modifier = Modifier.padding(vertical = 8.dp)) {
            Text("Monitoramento ativo")
            Switch(
                checked = uiState.isMonitoring,
                onCheckedChange = { viewModel.toggleMonitoring() }
            )
        }
        
        // Transaction history
        Text("Histórico", style = MaterialTheme.typography.titleMedium)
        LazyColumn {
            items(uiState.transactions) { transaction ->
                TransactionItem(transaction)
            }
        }
    }
}

@Composable
fun TransactionItem(transaction: Transaction) {
    Card(modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp)) {
        Row(
            modifier = Modifier.padding(8.dp),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Column {
                Text(transaction.merchant, style = MaterialTheme.typography.bodyLarge)
                Text(formatTimestamp(transaction.timestamp), style = MaterialTheme.typography.bodySmall)
            }
            Column(horizontalAlignment = Alignment.End) {
                Text("-${formatCurrency(transaction.amount)}", color = Color.Red)
                Text("Saldo: ${formatCurrency(transaction.resultingBalance)}", 
                     style = MaterialTheme.typography.bodySmall)
            }
        }
    }
}

fun formatCurrency(value: Float): String = "R$ %.2f".format(value).replace('.', ',')
fun formatTimestamp(timestamp: Long): String = 
    SimpleDateFormat("dd/MM/yyyy HH:mm", Locale.getDefault()).format(Date(timestamp))
```

**UI Components**:
- **Balance Card**: Displays current balance + manual input field
- **Monitoring Toggle**: Switch to enable/disable foreground service
- **Transaction History**: LazyColumn with reverse chronological order

**Reactivity**: `collectAsState()` ensures automatic recomposition when StateFlow emits

## Data Models

### BalanceEntity

| Field | Type | Description | Constraints |
|-------|------|-------------|-------------|
| id | Int | Primary key (always 1) | NOT NULL, PRIMARY KEY |
| amount | Float | Current balance | Allows negative values |

### Transaction

| Field | Type | Description | Constraints |
|-------|------|-------------|-------------|
| id | Long | Auto-generated primary key | NOT NULL, PRIMARY KEY, AUTO INCREMENT |
| merchant | String | Business/store name | NOT NULL |
| amount | Float | Transaction amount | NOT NULL, > 0 |
| timestamp | Long | Unix timestamp (milliseconds) | NOT NULL |
| resultingBalance | Float | Balance after this transaction | NOT NULL |

**Indexes**:
- Primary key index on `id` (auto-created)
- Implicit index on `timestamp` for ORDER BY queries

### ParseResult (In-Memory)

| Field | Type | Description |
|-------|------|-------------|
| merchant | String | Extracted merchant name |
| amount | Float | Validated monetary value |
| timestamp | Long | Time of extraction |

### UiState (ViewModel State)

| Field | Type | Description | Default |
|-------|------|-------------|---------|
| balance | Float | Current balance | 0f |
| transactions | List<Transaction> | Transaction history | emptyList() |
| isMonitoring | Boolean | Service status | false |



## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

This feature is well-suited for property-based testing because it contains pure functions with clear input/output behavior (transaction parsing, balance calculations, data transformations) and universal properties that should hold across a wide input space. The following properties will be validated using property-based tests with minimum 100 iterations each.

### Property 1: Balance Storage Round-Trip

*For any* valid Float balance value, storing the balance in the Room Database and then retrieving it SHALL produce the same value (with Float precision tolerance).

**Validates: Requirements 1.2, 1.4**

**Rationale**: This ensures data persistence integrity. Any balance value the user enters or the system calculates must be stored and retrieved without loss or corruption.

---

### Property 2: Invalid Balance Input Rejection

*For any* invalid balance input (negative number or non-numeric string), attempting to update the balance SHALL result in validation error and the current balance SHALL remain unchanged.

**Validates: Requirements 1.3**

**Rationale**: This protects data integrity by ensuring only valid values can modify the balance state.

---

### Property 3: Notification Package Filtering

*For any* notification with package name different from "com.samsung.android.spay", the NotificationListener SHALL ignore the notification and SHALL NOT trigger any parsing or processing.

**Validates: Requirements 2.2, 2.4, 9.5**

**Rationale**: This ensures the app only processes Samsung Pay notifications, maintaining privacy and preventing incorrect data from other apps.

---

### Property 4: Samsung Pay Notification Field Extraction

*For any* notification from Samsung Pay package, the NotificationListener SHALL successfully extract both the title field and message text field, producing non-null strings.

**Validates: Requirements 2.3**

**Rationale**: This ensures the parser receives the necessary data to extract transaction information.

---

### Property 5: Transaction Parser Round-Trip

*For any* valid Transaction object, formatting it to notification text format and then parsing it back SHALL produce an equivalent Transaction object (same merchant, amount within Float precision, timestamp preserved).

**Validates: Requirements 4.3, 3.1, 3.2, 3.3, 3.4**

**Rationale**: This is the strongest validation for parser correctness. If the parser can round-trip data, it correctly handles extraction, symbol removal, and type conversion.

---

### Property 6: Invalid Notification Format Rejection

*For any* notification text that does not match valid Samsung Pay format (missing amount, invalid format, empty fields), the TransactionParser SHALL return an error and SHALL NOT create a Transaction object.

**Validates: Requirements 3.5, 4.2**

**Rationale**: This ensures the parser fails safely on malformed input rather than producing incorrect data.

---

### Property 7: Monetary Symbol Cleaning

*For any* string containing monetary symbols (R$, $, commas, periods in thousand separators), the TransactionParser SHALL remove all symbols and produce a clean numeric string that converts to Float.

**Validates: Requirements 3.3, 3.4**

**Rationale**: This ensures amounts like "R$ 1.234,56" or "$1,234.56" are correctly parsed regardless of locale formatting.

---

### Property 8: Balance Deduction Arithmetic

*For any* initial balance B and transaction amount A (where A > 0), deducting the transaction SHALL result in a new balance equal to (B - A), allowing negative results.

**Validates: Requirements 5.1, 5.3**

**Rationale**: This verifies the core arithmetic of expense tracking works correctly for all value combinations.

---

### Property 9: Balance Update Persistence Guarantee

*For any* balance update operation, the new balance value SHALL be persisted to the Room Database before the operation returns, and subsequent queries SHALL reflect the new value.

**Validates: Requirements 5.5, 1.4**

**Rationale**: This ensures balance updates are durable and visible to all subsequent operations (no stale reads).

---

### Property 10: Transaction Storage Completeness

*For any* valid Transaction, storing it in the Room Database SHALL preserve all fields (merchant, amount, timestamp, resultingBalance), and retrieving it SHALL produce an equivalent Transaction object.

**Validates: Requirements 6.1, 6.2**

**Rationale**: This ensures transaction history is stored completely and accurately for audit purposes.

---

### Property 11: Transaction Chronological Ordering

*For any* set of Transactions with varying timestamps, querying the transaction history SHALL return them ordered by timestamp in descending order (newest first).

**Validates: Requirements 6.3, 6.5**

**Rationale**: This ensures users see their most recent transactions first, which is the most common use case for reviewing history.

---

### Property 12: Balance Formatting Consistency

*For any* Float balance value, formatting it for display SHALL produce a string in the format "R$ X,XX" with exactly two decimal places and comma as decimal separator.

**Validates: Requirements 7.3**

**Rationale**: This ensures consistent currency display following Brazilian Real conventions regardless of system locale.

---

### Property 13: Reactive Balance Updates

*For any* balance change in the Room Database, the ViewModel's StateFlow SHALL emit an update within the next Flow collection cycle, causing the UI to reflect the new value.

**Validates: Requirements 7.1, 7.4**

**Rationale**: This ensures the UI stays synchronized with the database state through reactive programming, eliminating manual refresh needs.

---

### Property 14: Foreground Service Notification Persistence

*For any* time period while the ForegroundService is active, querying the system notification list SHALL always return the monitoring notification with correct content.

**Validates: Requirements 8.2**

**Rationale**: This ensures the service maintains its foreground status and user visibility throughout its lifetime.



## Error Handling

### Error Categories and Strategies

#### 1. Parse Errors (TransactionParser)

**Error Types**:
- `InvalidFormat`: Notification text doesn't match expected pattern
- `InvalidAmount`: Amount string cannot convert to Float
- `EmptyFields`: Required fields (title/message) are empty

**Handling Strategy**:
```kotlin
when (parseResult) {
    is Result.Error -> {
        Log.e("TransactionParser", "Failed to parse: ${parseResult.error}")
        // Do NOT crash - discard invalid notification
        // Optionally: Show non-intrusive toast to user
    }
    is Result.Ok -> processTransaction(parseResult.value)
}
```

**Rationale**: Invalid notifications should not interrupt the app. Most parse errors are caused by Samsung Pay format changes or unrelated notifications that passed the package filter. Logging provides diagnostics without user disruption.

---

#### 2. Database Errors (Room)

**Error Types**:
- Write failures (disk full, corruption)
- Transaction rollback
- Constraint violations

**Handling Strategy**:
```kotlin
suspend fun deductTransaction(transaction: ParseResult) {
    try {
        balanceRepo.executeInTransaction { /* ... */ }
    } catch (e: SQLiteException) {
        // Retry once
        delay(100)
        try {
            balanceRepo.executeInTransaction { /* ... */ }
        } catch (e2: SQLiteException) {
            Log.e("BalanceManager", "Database write failed after retry", e2)
            // Optionally: Show error dialog to user
            // Do NOT crash - user can manually recover by checking balance
        }
    }
}
```

**Rationale**: Transient database errors (e.g., concurrent access) can be resolved by retry. Persistent failures are logged and optionally surfaced to the user, but should not crash the app since the data is local and recoverable.

---

#### 3. Permission Errors

**Error Types**:
- Notification access not granted
- Foreground service permission denied

**Handling Strategy**:
```kotlin
if (!isNotificationAccessGranted()) {
    // Show UI with instructions
    _uiState.update { 
        it.copy(
            showPermissionPrompt = true,
            permissionMessage = "Acesse Configurações > Notificações > Acesso a notificações e ative para Reliquum"
        )
    }
    // Provide deep link to settings
    openNotificationSettings()
}
```

**Rationale**: These are user-resolvable errors. The app provides clear instructions and deep links to system settings. No retry logic needed since permissions require explicit user action.

---

#### 4. Service Lifecycle Errors

**Error Types**:
- ForegroundService start failure
- NotificationListenerService unbind

**Handling Strategy**:
```kotlin
try {
    startForegroundService(intent)
} catch (e: SecurityException) {
    Log.e("ServiceController", "Failed to start foreground service", e)
    _uiState.update { it.copy(isMonitoring = false, errorMessage = "Falha ao iniciar monitoramento") }
} catch (e: IllegalStateException) {
    // Android < 26 or background restrictions
    Log.e("ServiceController", "Service start blocked by system", e)
    _uiState.update { it.copy(errorMessage = "Sistema bloqueou o serviço. Verifique restrições de bateria.") }
}
```

**Rationale**: Service failures are often due to system restrictions (battery optimization, background limits). The app surfaces these errors to the user with actionable guidance.

---

#### 5. Validation Errors

**Error Types**:
- Invalid balance input (non-numeric)
- Negative balance input (rejected by requirement 1.3)

**Handling Strategy**:
```kotlin
fun updateBalance(input: String) {
    val value = input.toFloatOrNull()
    if (value == null) {
        _uiState.update { it.copy(balanceError = "Valor inválido") }
        return
    }
    if (value < 0) {
        _uiState.update { it.copy(balanceError = "Saldo não pode ser negativo") }
        return
    }
    
    viewModelScope.launch {
        balanceManager.updateBalance(value)
        _uiState.update { it.copy(balanceError = null) }
    }
}
```

**Rationale**: Input validation errors are immediately surfaced to the user via error text in the UI. No retry logic needed since these are user input errors.

---

### Error Propagation Philosophy

- **Parser Errors**: Log and discard (fail silently to user)
- **Database Errors**: Retry once, then log and optionally notify user
- **Permission Errors**: Immediate UI feedback with instructions
- **Service Errors**: Log and notify user with actionable guidance
- **Validation Errors**: Immediate inline validation feedback

**No Crashes**: The app uses defensive programming - no error should cause a crash. All exceptions are caught at component boundaries and handled gracefully.

## Testing Strategy

### Overview

The testing strategy employs a dual approach combining property-based testing for universal correctness and example-based testing for specific scenarios, edge cases, and integration points.

### Property-Based Testing (PBT)

**Framework**: [Kotest Property Testing](https://kotest.io/docs/proptest/property-based-testing.html) for Kotlin

**Scope**: All 14 correctness properties defined in the Correctness Properties section

**Configuration**:
- Minimum iterations per property: **100**
- Generators: Custom generators for `Transaction`, `Float` ranges, `Notification` objects, timestamp ranges
- Shrinking: Enabled to find minimal failing examples

**Tag Format**: Each property test includes a comment tag:
```kotlin
// Feature: reliquum-app, Property 5: Transaction Parser Round-Trip
@Test
fun `property 5 - transaction parser round trip`() = runTest {
    checkAll(100, Arb.transaction()) { transaction ->
        val formatted = formatter.format(transaction)
        val parsed = parser.parse(formatted.title, formatted.message)
        
        parsed.shouldBeRight()
        parsed.value shouldBe transaction
    }
}
```

**Custom Generators**:
```kotlin
fun Arb.Companion.transaction() = arbitrary {
    Transaction(
        merchant = Arb.string(5..50).bind(),
        amount = Arb.float(0.01f..10000f).bind(),
        timestamp = Arb.long(1000000000000L..2000000000000L).bind(),
        resultingBalance = Arb.float(-10000f..10000f).bind()
    )
}

fun Arb.Companion.monetaryString() = arbitrary {
    val amount = Arb.float(0.01f..10000f).bind()
    val formats = listOf(
        "R$ %.2f",
        "$%.2f",
        "%.2f",
        "R$ %,.2f"
    )
    formats.random().format(amount)
}
```

---

### Unit Testing

**Framework**: JUnit 5 + MockK (for Android dependencies)

**Scope**:
- Specific examples demonstrating correct behavior
- Edge cases identified in prework (negative balances, empty database initialization)
- Error conditions (invalid inputs, parse failures)
- Component integration (ViewModel + Repository)

**Example Tests**:
```kotlin
@Test
fun `balance initialization defaults to zero on first access`() = runTest {
    val db = createEmptyDatabase()
    val manager = BalanceManagerImpl(BalanceRepository(db), TransactionRepository(db))
    
    manager.getBalanceFlow().first() shouldBe 0f
}

@Test
fun `database write failure triggers single retry`() = runTest {
    val mockRepo = mockk<BalanceRepository>()
    var attempts = 0
    coEvery { mockRepo.executeInTransaction(any()) } answers {
        attempts++
        if (attempts == 1) throw SQLiteException("Transient failure")
        // Success on retry
    }
    
    val manager = BalanceManagerImpl(mockRepo, mockk())
    manager.deductTransaction(ParseResult("Merchant", 10f, 123456789L))
    
    attempts shouldBe 2
}

@Test
fun `negative balance is allowed after deduction`() = runTest {
    val manager = BalanceManagerImpl(balanceRepo, transactionRepo)
    manager.updateBalance(50f)
    
    manager.deductTransaction(ParseResult("Merchant", 100f, System.currentTimeMillis()))
    
    manager.getBalanceFlow().first() shouldBe -50f
}
```

---

### Integration Testing

**Framework**: Android Instrumentation Tests (Espresso for UI, Room in-memory database)

**Scope**:
- End-to-end notification processing flow
- Database persistence across app restarts
- Service lifecycle (ForegroundService start/stop)
- UI reactivity (StateFlow → Compose recomposition)
- Performance requirements (< 50ms parsing, < 100ms UI update)

**Example Integration Tests**:
```kotlin
@Test
fun `notification triggers balance update and UI refresh`() = runTest {
    // Setup
    val scenario = launchActivity<MainActivity>()
    scenario.onActivity { activity ->
        activity.viewModel.updateBalance(100f)
    }
    
    // Simulate notification
    val notification = createSamsungPayNotification(
        title = "Starbucks",
        message = "R$ 15,50"
    )
    simulateNotification(notification)
    
    // Verify UI updated
    onView(withText("R$ 84,50")).check(matches(isDisplayed()))
    onView(withText("Starbucks")).check(matches(isDisplayed()))
}

@Test
fun `balance persists across app restarts`() = runTest {
    // First launch
    val scenario1 = launchActivity<MainActivity>()
    scenario1.onActivity { it.viewModel.updateBalance(200f) }
    scenario1.close()
    
    // Second launch
    val scenario2 = launchActivity<MainActivity>()
    onView(withText("R$ 200,00")).check(matches(isDisplayed()))
}

@Test
fun `parsing completes within 50ms`() = runTest {
    val parser = RegexTransactionParser()
    val notification = createSamsungPayNotification("Merchant", "R$ 123,45")
    
    val elapsed = measureTimeMillis {
        parser.parse(notification.title, notification.message)
    }
    
    elapsed shouldBeLessThan 50
}
```

---

### UI Testing

**Framework**: Compose Testing API + Screenshot Testing (optional)

**Scope**:
- Component rendering (balance display, transaction list)
- User interactions (balance input, service toggle)
- Error states (validation errors, permission prompts)
- Layout verification (balance at top, history in LazyColumn)

**Example UI Tests**:
```kotlin
@Test
fun `balance input field accepts numeric values`() {
    composeTestRule.setContent {
        MainScreen(viewModel = mockViewModel)
    }
    
    composeTestRule.onNodeWithTag("balance_input")
        .performTextInput("250.50")
    
    composeTestRule.onNodeWithTag("update_button")
        .performClick()
    
    verify { mockViewModel.updateBalance(250.50f) }
}

@Test
fun `validation error displays for negative input`() {
    composeTestRule.setContent {
        val uiState = UiState(balanceError = "Saldo não pode ser negativo")
        MainScreen(viewModel = mockViewModel, uiState = uiState)
    }
    
    composeTestRule.onNodeWithText("Saldo não pode ser negativo")
        .assertIsDisplayed()
}
```

---

### Smoke Testing

**Scope**: Configuration and setup checks identified in prework
- Android manifest permissions declared
- MVVM architecture structure exists (code review)
- Room entities defined
- Compose components used

**Approach**: Automated checks in CI pipeline + manual code review

---

### Test Coverage Goals

- **Property Tests**: 100% coverage of all 14 correctness properties
- **Unit Tests**: 80%+ coverage of business logic classes (Parser, BalanceManager)
- **Integration Tests**: Critical paths (notification → database → UI)
- **UI Tests**: Key user flows (balance update, transaction history view)

### Test Execution

**Local Development**:
```bash
./gradlew test                    # Unit + property tests
./gradlew connectedAndroidTest    # Integration + UI tests (requires emulator)
```

**CI Pipeline**:
- Run property tests (100 iterations) on every PR
- Run integration tests on merge to main
- Performance tests (50ms parsing, 100ms UI) as regression checks

### Test Data Strategy

**Property Tests**: Use random generators with seed control for reproducibility
**Unit Tests**: Use fixed examples covering edge cases
**Integration Tests**: Use realistic Samsung Pay notification samples from actual devices

