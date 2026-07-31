# Implementation Plan: Reliquum App

## Overview

This implementation plan breaks down the Reliquum Android app into discrete coding tasks following the MVVM architecture. The app monitors Samsung Pay notifications passively, parses transaction data, and automatically deducts expenses from a local balance stored in Room Database. All tasks build incrementally, with core infrastructure first, followed by business logic, then UI integration.

## Tasks

- [x] 1. Set up Android project structure and dependencies
  - Create Android project with Kotlin and Jetpack Compose
  - Add dependencies: Room, Coroutines, Flow, Material Design 3, Kotest
  - Configure Room database and declare entities (BalanceEntity, Transaction)
  - Set up MVVM folder structure (data, domain, presentation layers)
  - Configure Android manifest with required permissions (BIND_NOTIFICATION_LISTENER_SERVICE, FOREGROUND_SERVICE, FOREGROUND_SERVICE_SPECIAL_USE for API 34+)
  - _Requirements: 9.1, 9.2, 9.3, 10.1, 10.4_

- [x] 2. Implement Room Database and repositories
  - [x] 2.1 Create Room entities, DAOs, and database class
    - Implement BalanceEntity with single-row structure (id=1)
    - Implement Transaction entity with auto-generated id and timestamp index
    - Create BalanceDao with Flow-based queries and transaction support
    - Create TransactionDao with insert and chronological query
    - Create AppDatabase class with migrations
    - _Requirements: 6.1, 6.2, 6.3, 1.5_
  
  - [x]* 2.2 Write property test for Balance Storage Round-Trip
    - **Property 1: Balance Storage Round-Trip** (BalanceDaoTest)
    - **Validates: Requirements 1.2, 1.4**
  
  - [x]* 2.3 Write property test for Transaction Storage Completeness
    - **Property 10: Transaction Storage Completeness** (TransactionDaoTest)
    - **Validates: Requirements 6.1, 6.2**
  
  - [x]* 2.4 Write property test for Transaction Chronological Ordering
    - **Property 11: Transaction Chronological Ordering** (TransactionDaoTest)
    - **Validates: Requirements 6.3, 6.5**
  
  - [x] 2.5 Create Repository classes
    - Implement BalanceRepository with Flow exposure and transaction execution
    - Implement TransactionRepository with insert and query methods
    - Add retry logic for database write failures (1 retry with 100ms delay)
    - _Requirements: 5.4, 10.4_
  
  - [x]* 2.6 Write unit tests for database initialization and retry logic
    - Test balance initialization defaults to zero on first access (BalanceDaoTest + BalanceManagerTest)
    - Test database write failure triggers single retry (BalanceManagerTest)
    - Test negative balance persistence (BalanceDaoTest + BalanceManagerTest)
    - _Requirements: 1.5, 5.4_

- [x] 3. Checkpoint - Verify database layer
  - DAO tests + BalanceManager tests created
  - Ensure all tests pass, ask the user if questions arise.

- [x] 4. Implement Transaction Parser
  - [x] 4.1 Create TransactionParser interface and implementation
    - Define ParseResult data class (merchant, amount, timestamp)
    - Define ParseError sealed class (InvalidFormat, InvalidAmount, EmptyFields)
    - Implement RegexTransactionParser with amountRegex pattern
    - Extract merchant from title field
    - Extract amount from message field using Regex
    - Clean monetary symbols (R$, $, commas, periods)
    - Validate and convert to Float with error handling
    - Add performance constraint check (< 50ms)
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 4.1, 4.2_
  
  - [x]* 4.2 Write property test for Transaction Parser Round-Trip
    - **Property 5: Transaction Parser Round-Trip** (TransactionParserPropertyTest)
    - **Validates: Requirements 4.3, 3.1, 3.2, 3.3, 3.4**
  
  - [x]* 4.3 Write property test for Invalid Notification Format Rejection
    - **Property 6: Invalid Notification Format Rejection** (TransactionParserPropertyTest)
    - **Validates: Requirements 3.5, 4.2**
  
  - [x]* 4.4 Write property test for Monetary Symbol Cleaning
    - **Property 7: Monetary Symbol Cleaning** (TransactionParserPropertyTest)
    - **Validates: Requirements 3.3, 3.4**
  
  - [x]* 4.5 Write unit tests for parser edge cases
    - Test empty title rejection
    - Test message without amount pattern
    - Test various currency formats (R$ 1.234,56, $1,234.56, 123.45)
    - Test parsing performance (< 50ms constraint)
    - _Requirements: 3.5, 3.6_

- [x] 5. Implement Balance Manager
  - [x] 5.1 Create BalanceManager interface and implementation
    - Define BalanceManager interface with suspend functions
    - Implement BalanceManagerImpl with repository dependencies
    - Implement deductTransaction with atomic database transaction
    - Implement updateBalance for manual balance changes
    - Expose getBalanceFlow and getTransactionsFlow
    - Add performance constraint check (< 50ms for DB operations)
    - _Requirements: 5.1, 5.2, 5.3, 5.5, 1.4, 6.4_
  
  - [x]* 5.2 Write property test for Balance Deduction Arithmetic
    - **Property 8: Balance Deduction Arithmetic** (BalanceManagerPropertyTest)
    - **Validates: Requirements 5.1, 5.3**
  
  - [x]* 5.3 Write property test for Balance Update Persistence Guarantee
    - **Property 9: Balance Update Persistence Guarantee** (BalanceManagerPropertyTest)
    - **Validates: Requirements 5.5, 1.4**
  
  - [x]* 5.4 Write unit tests for balance manager operations
    - Test atomic transaction (balance + transaction insert together)
    - Test negative balance allowed after deduction
    - Test manual balance update
    - _Requirements: 5.2, 5.3_

- [x] 6. Checkpoint - Verify business logic layer
  - Parser tests + BalanceManager tests created
  - Ensure all tests pass, ask the user if questions arise.

- [x] 7. Implement NotificationListenerService
  - [x] 7.1 Create PaymentNotificationListener service
    - Extend NotificationListenerService
    - Implement onNotificationPosted callback
    - Filter notifications by package name (com.samsung.android.spay)
    - Extract title and message from notification extras
    - Delegate to TransactionParser and BalanceManager
    - Add error handling for parse failures (log and discard)
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_
  
  - [ ]* 7.2 Write property test for Notification Package Filtering
    - **Property 3: Notification Package Filtering**
    - **Validates: Requirements 2.2, 2.4, 9.5**
  
  - [ ]* 7.3 Write property test for Samsung Pay Notification Field Extraction
    - **Property 4: Samsung Pay Notification Field Extraction**
    - **Validates: Requirements 2.3**
  
  - [ ]* 7.4 Write unit tests for notification listener
    - Test Samsung Pay notification triggers processing
    - Test non-Samsung Pay notification is ignored
    - Test parse error handling (no crash)
    - _Requirements: 2.4, 3.5_

- [x] 8. Implement ForegroundService
  - [x] 8.1 Create MonitoringForegroundService
    - Extend Service class
    - Implement onStartCommand with START_STICKY flag
    - Create notification channel for API 26+
    - Build persistent notification with "Smart Ledger ativo" text
    - Call startForeground with notification
    - Implement onDestroy to stop foreground and clear notification
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5_
  
  - [ ]* 8.2 Write property test for Foreground Service Notification Persistence
    - **Property 14: Foreground Service Notification Persistence**
    - **Validates: Requirements 8.2**
  
  - [ ]* 8.3 Write unit tests for service lifecycle
    - Test service starts and displays notification
    - Test service stops and removes notification
    - Test notification content matches requirements
    - _Requirements: 8.2, 8.3, 8.5_

- [x] 9. Implement ViewModel and UI State
  - [x] 9.1 Create MainViewModel with StateFlow
    - Define UiState data class (balance, transactions, isMonitoring, errors)
    - Create MutableStateFlow and expose as StateFlow
    - Implement init block to collect from BalanceManager Flows
    - Use combine to aggregate balance and transactions
    - Implement updateBalance function (validate input, call BalanceManager)
    - Implement toggleMonitoring function (start/stop ForegroundService)
    - Add ServiceController interface for service interaction
    - _Requirements: 10.2, 10.5, 7.1, 7.2, 8.1, 8.5, 1.1, 1.2, 1.3, 1.4_
  
  - [x]* 9.2 Write property test for Invalid Balance Input Rejection
    - **Property 2: Invalid Balance Input Rejection** (MainViewModelTest)
    - **Validates: Requirements 1.3**
  
  - [x]* 9.3 Write property test for Reactive Balance Updates
    - **Property 13: Reactive Balance Updates** (MainViewModelTest)
    - **Validates: Requirements 7.1, 7.4**
  
  - [x]* 9.4 Write unit tests for ViewModel logic
    - Test StateFlow emits on database changes
    - Test invalid balance input shows error
    - Test service toggle updates monitoring state
    - _Requirements: 1.3, 7.1, 8.1_

- [x] 10. Implement Compose UI components
  - [x] 10.1 Create MainScreen composable
    - Implement MainScreen with Column layout
    - Create Balance Card with current balance display
    - Add TextField and Button for manual balance input
    - Add Switch for monitoring toggle with label
    - Display transaction history with LazyColumn
    - Collect UiState from ViewModel using collectAsState
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 10.2, 7.3, 6.5_
  
  - [x] 10.2 Create TransactionItem composable
    - Display merchant name and timestamp
    - Display transaction amount in red with minus sign
    - Display resulting balance
    - Use Card with Row layout for horizontal alignment
    - Apply Material Design 3 styling
    - _Requirements: 11.1, 11.3, 7.3, 6.5_
  
  - [x] 10.3 Create utility functions for formatting
    - Implement formatCurrency (Float to "R$ X,XX" format)
    - Implement formatTimestamp (Long to "dd/MM/yyyy HH:mm" format)
    - _Requirements: 7.3_
  
  - [x]* 10.4 Write property test for Balance Formatting Consistency
    - **Property 12: Balance Formatting Consistency** (FormattingPropertyTest)
    - **Validates: Requirements 7.3**
  
  - [x]* 10.5 Write UI tests for components
    - Test balance input field accepts numeric values (MainScreenTest)
    - Test validation error displays for invalid input (MainScreenTest)
    - Test transaction list renders correctly (MainScreenTest)
    - Test monitoring toggle interaction (MainScreenTest)
    - _Requirements: 1.1, 1.3, 11.3, 11.5_

- [x] 11. Checkpoint - Verify UI layer
  - Formatting + ViewModel + UI tests created
  - Ensure all tests pass, ask the user if questions arise.

- [x] 12. Implement permission handling UI
  - [x] 12.1 Add permission check and settings navigation
    - Create isNotificationAccessGranted utility function
    - Add permission prompt state to UiState
    - Display permission instructions when access not granted
    - Create deep link to system notification settings (Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)
    - Add button to open settings
    - _Requirements: 9.4_
  
  - [x]* 12.2 Write unit tests for permission flows
    - Test permission check returns correct status (MainViewModelTest)
    - Test UI displays prompt when permission missing (MainScreenTest)
    - Test settings deep link opens correct intent (MainViewModelTest)
    - _Requirements: 9.4_

- [x] 13. Integration and end-to-end wiring
  - [x] 13.1 Wire all components in MainActivity
    - Initialize Room Database instance
    - Create Repository instances with DAOs
    - Create BalanceManager with repositories
    - Create TransactionParser instance
    - Initialize MainViewModel with dependencies
    - Set up PaymentNotificationListener with BalanceManager callback
    - Implement ServiceController for ForegroundService management
    - Set Compose content with MainScreen
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 2.1, 8.1_
  
  - [ ]* 13.2 Write integration tests for notification flow
    - Test notification triggers balance update and UI refresh
    - Test balance persists across app restarts
    - Test parsing completes within 50ms
    - Test UI update completes within 100ms after database change
    - _Requirements: 2.2, 3.6, 7.2, 12.1, 12.2, 12.3_
  
  - [ ]* 13.3 Write end-to-end smoke tests
    - Test complete flow: notification → parse → database → UI
    - Test service lifecycle with notification processing
    - Test manual balance update persists and updates UI
    - _Requirements: 5.1, 5.5, 7.1, 7.2_

- [x] 14. Create project state documentation
  - Create PROJECT_STATE.md in repository root
  - Document folder structure (data, domain, presentation layers)
  - List important files and their responsibilities
  - Include architecture overview with MVVM pattern explanation
  - Add instructions for future structural changes
  - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5_
  
- [x] 15. Test infrastructure fixes
  - Fixed Espresso InputManager issue (3.5.1 → 3.7.0)
  - Switched MockK → Mockito Android for instrumented tests
  - Made MainViewModel `open class` + `open` methods
  - Added testTags to UI components
  - Fixed encoding and test text mismatches
  - **Resultado: 121/121 testes passando ✅**

- [ ] 16. Final checkpoint - End-to-end validation (pendente)
  - ~~Ensure all tests pass~~ ✅ **(121/121 passando!)**
  - Verify performance constraints met (< 50ms parsing, < 100ms UI)
  - Test on physical device with Samsung Pay (if available)
  - **Testes de serviço pendentes (7.2, 7.3, 7.4, 8.2, 8.3, 13.2, 13.3)**

## Notes

- Tasks marked with `*` are optional test-related sub-tasks and can be skipped for faster MVP
- Each task references specific requirements from the requirements document for traceability
- Checkpoints ensure incremental validation at key integration points
- Property tests validate universal correctness properties with 100+ iterations
- Unit tests validate specific examples, edge cases, and error conditions
- Integration tests verify end-to-end flows and performance constraints
- The implementation uses Kotlin throughout, following the design document specifications
- All code follows MVVM architecture with clear separation of concerns
- Room Database provides reactive Flows for automatic UI updates via StateFlow

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["2.2", "2.3", "2.4", "2.5"] },
    { "id": 3, "tasks": ["2.6", "4.1"] },
    { "id": 4, "tasks": ["4.2", "4.3", "4.4", "4.5", "5.1"] },
    { "id": 5, "tasks": ["5.2", "5.3", "5.4"] },
    { "id": 6, "tasks": ["7.1", "8.1"] },
    { "id": 7, "tasks": ["7.2", "7.3", "7.4", "8.2", "8.3", "9.1"] },
    { "id": 8, "tasks": ["9.2", "9.3", "9.4", "10.1", "10.2", "10.3"] },
    { "id": 9, "tasks": ["10.4", "10.5", "12.1"] },
    { "id": 10, "tasks": ["12.2", "13.1"] },
    { "id": 11, "tasks": ["13.2", "13.3", "14"] }
  ]
}
```
