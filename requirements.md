# Requirements Document

## Introduction

Reliquum (Automatic Expense Reader) é um aplicativo Android que monitora passivamente notificações de transações do Samsung Pay no dispositivo local. O sistema deduz automaticamente despesas de um saldo global configurado manualmente e atualiza a interface em tempo real. O caso de uso principal é controle de saldo offline, ideal para cartões de viagem compartilhados (ex: Nomad).

O aplicativo utiliza arquitetura orientada a eventos, processando notificações apenas quando elas ocorrem (não há polling), garantindo eficiência de bateria. O processamento (parsing via Regex + escrita no Room) leva menos de 50ms por transação.

## Glossary

- **Reliquum_App**: O aplicativo Android completo de monitoramento de despesas
- **Notification_Listener**: O serviço NotificationListenerService que intercepta notificações do Samsung Pay
- **Foreground_Service**: Serviço Android em primeiro plano que mantém o processo ativo
- **Balance_Manager**: Componente que gerencia o saldo global no banco de dados Room
- **Transaction_Parser**: Componente que extrai e valida dados de transações das notificações
- **UI_Layer**: Interface do usuário construída com Jetpack Compose e Material Design 3
- **Room_Database**: Banco de dados SQLite local para persistência de saldo e histórico
- **Samsung_Pay**: Aplicativo Samsung Pay (package: com.samsung.android.spay)
- **Transaction**: Registro de uma despesa contendo nome do comerciante, valor e timestamp
- **Global_Balance**: Saldo atual armazenado no Room Database
- **Monetary_Value**: Valor numérico Float extraído de strings com símbolos monetários
- **System_Notification**: Notificação persistente exibida pelo Foreground_Service

## Requirements

### Requisito 1: Configuração Inicial do Saldo

**User Story:** Como usuário, eu quero configurar manualmente o saldo inicial, para que o aplicativo possa rastrear meus gastos a partir de um valor conhecido.

#### Acceptance Criteria

1. THE UI_Layer SHALL provide an input field for entering the initial balance as a numeric value
2. WHEN the user submits a valid initial balance, THE Balance_Manager SHALL store the value in the Room_Database
3. WHEN the user submits an invalid balance (negative or non-numeric), THE UI_Layer SHALL display a validation error message
4. THE Balance_Manager SHALL allow updating the global balance manually at any time
5. WHEN the Room_Database is accessed for the first time, THE Balance_Manager SHALL initialize the Global_Balance to zero if no value exists

### Requisito 2: Interceptação de Notificações do Samsung Pay

**User Story:** Como usuário, eu quero que o aplicativo detecte automaticamente transações do Samsung Pay, para que eu não precise inserir despesas manualmente.

#### Acceptance Criteria

1. THE Notification_Listener SHALL bind to the Android NotificationListenerService API
2. WHEN a notification is posted, THE Notification_Listener SHALL check if the source package matches com.samsung.android.spay
3. WHEN a notification is from Samsung_Pay, THE Notification_Listener SHALL extract the title field and message text field
4. WHEN a notification is not from Samsung_Pay, THE Notification_Listener SHALL ignore the notification
5. THE Notification_Listener SHALL operate reactively and wake only when new notifications are posted

### Requisito 3: Parsing e Validação de Valores Monetários

**User Story:** Como usuário, eu quero que o aplicativo extraia corretamente valores monetários das notificações, para que as deduções sejam precisas.

#### Acceptance Criteria

1. WHEN the Transaction_Parser receives notification text, THE Transaction_Parser SHALL extract the merchant name from the title field
2. WHEN the Transaction_Parser receives notification text, THE Transaction_Parser SHALL extract the monetary amount from the message field using Regex
3. THE Transaction_Parser SHALL remove monetary symbols (R$, $, commas, periods) from the extracted string before conversion
4. WHEN the cleaned string is numeric, THE Transaction_Parser SHALL convert it to a Float value
5. WHEN the cleaned string is not numeric or empty, THE Transaction_Parser SHALL reject the transaction and log an error
6. THE Transaction_Parser SHALL complete parsing and validation within 50 milliseconds per notification

### Requisito 4: Parser de Notificações

**User Story:** Como desenvolvedor, eu quero parsear o texto das notificações do Samsung Pay, para que os dados estruturados possam ser usados pelo sistema.

#### Acceptance Criteria

1. WHEN a valid Samsung Pay notification text is provided, THE Transaction_Parser SHALL parse it into a Transaction object
2. WHEN an invalid notification format is provided, THE Transaction_Parser SHALL return a descriptive error message
3. FOR ALL valid Transaction objects, parsing then formatting then parsing SHALL produce an equivalent object (round-trip property)

### Requisito 5: Dedução Automática do Saldo

**User Story:** Como usuário, eu quero que o saldo seja deduzido automaticamente quando uma transação é detectada, para que meu saldo permaneça atualizado.

#### Acceptance Criteria

1. WHEN a valid Monetary_Value is extracted, THE Balance_Manager SHALL subtract the value from the current Global_Balance
2. THE Balance_Manager SHALL execute the subtraction within a database transaction to ensure atomicity
3. WHEN the subtraction would result in a negative balance, THE Balance_Manager SHALL still perform the operation and allow negative values
4. WHEN a database write fails, THE Balance_Manager SHALL retry the operation once before logging an error
5. THE Balance_Manager SHALL persist the updated Global_Balance in the Room_Database before returning

### Requisito 6: Persistência de Histórico de Transações

**User Story:** Como usuário, eu quero visualizar um histórico de todas as transações, para que eu possa revisar meus gastos.

#### Acceptance Criteria

1. WHEN a Transaction is validated, THE Balance_Manager SHALL store the Transaction record in the Room_Database
2. THE Transaction record SHALL include merchant name, monetary value, timestamp, and resulting balance
3. THE Room_Database SHALL maintain a chronological index of Transaction records ordered by timestamp
4. THE Balance_Manager SHALL provide a query interface for retrieving Transaction history
5. THE UI_Layer SHALL display Transaction history in reverse chronological order (newest first)

### Requisito 7: Atualização da Interface em Tempo Real

**User Story:** Como usuário, eu quero ver o saldo atualizado imediatamente na interface, para que eu sempre saiba quanto dinheiro resta.

#### Acceptance Criteria

1. WHEN the Global_Balance changes in the Room_Database, THE Balance_Manager SHALL emit an observable update event
2. WHEN an update event is emitted, THE UI_Layer SHALL refresh the displayed balance within 100 milliseconds
3. THE UI_Layer SHALL display the Global_Balance with two decimal places in the format "R$ X,XX"
4. WHEN a new Transaction is persisted, THE UI_Layer SHALL add the transaction to the displayed history without requiring manual refresh
5. THE UI_Layer SHALL use Jetpack Compose state management to ensure reactivity

### Requisito 8: Serviço em Primeiro Plano

**User Story:** Como usuário, eu quero que o aplicativo continue monitorando transações mesmo quando não está visível, para que nenhuma despesa seja perdida.

#### Acceptance Criteria

1. THE Foreground_Service SHALL start when the user enables monitoring
2. WHILE the Foreground_Service is active, THE Foreground_Service SHALL display a persistent System_Notification
3. THE System_Notification SHALL display the text "Smart Ledger is monitoring transactions" or equivalent in Portuguese
4. THE Foreground_Service SHALL prevent the Samsung One UI system from terminating the Reliquum_App process
5. WHEN the user disables monitoring, THE Foreground_Service SHALL stop and remove the System_Notification

### Requisito 9: Permissões e Segurança

**User Story:** Como usuário, eu quero conceder as permissões necessárias de forma clara, para que o aplicativo funcione corretamente enquanto entendo o que está sendo autorizado.

#### Acceptance Criteria

1. THE Reliquum_App SHALL declare android.permission.BIND_NOTIFICATION_LISTENER_SERVICE in the Android manifest
2. THE Reliquum_App SHALL declare android.permission.FOREGROUND_SERVICE in the Android manifest
3. WHERE the Android API level is 34 or higher, THE Reliquum_App SHALL declare android.permission.FOREGROUND_SERVICE_SPECIAL_USE in the Android manifest
4. WHEN the notification listener permission is not granted, THE UI_Layer SHALL display instructions for enabling it in system settings
5. THE Reliquum_App SHALL only access notifications from Samsung_Pay and SHALL NOT read notifications from other applications

### Requisito 10: Arquitetura MVVM

**User Story:** Como desenvolvedor, eu quero seguir o padrão MVVM, para que o código seja testável, manutenível e siga as melhores práticas Android.

#### Acceptance Criteria

1. THE Reliquum_App SHALL implement the Model-View-ViewModel architecture pattern
2. THE UI_Layer (View) SHALL be implemented using Jetpack Compose with Material Design 3 components
3. THE ViewModel layer SHALL mediate between UI_Layer and data repositories
4. THE Model layer SHALL include Room_Database entities and repository classes
5. THE ViewModel SHALL expose observable state to the UI_Layer using Kotlin StateFlow or LiveData

### Requisito 11: Interface Provisória

**User Story:** Como desenvolvedor, eu quero criar uma interface provisória funcional, para que a lógica de negócio possa ser testada antes do design final.

#### Acceptance Criteria

1. THE UI_Layer SHALL use basic Jetpack Compose components (Card, Text, LazyColumn, Button, TextField)
2. THE UI_Layer SHALL display the current Global_Balance at the top of the screen
3. THE UI_Layer SHALL display a scrollable list of Transaction history using LazyColumn
4. THE UI_Layer SHALL provide a button or input field for manually updating the Global_Balance
5. THE UI_Layer SHALL provide a toggle or button for enabling/disabling the monitoring service

### Requisito 12: Eficiência de Bateria

**User Story:** Como usuário, eu quero que o aplicativo consuma bateria minimamente, para que eu possa usá-lo durante o dia todo sem preocupações.

#### Acceptance Criteria

1. THE Notification_Listener SHALL use event-driven architecture and SHALL NOT poll for notifications
2. WHEN a notification is received, THE Transaction_Parser SHALL complete processing within 50 milliseconds
3. WHEN a notification is received, THE Balance_Manager SHALL complete the database write within 50 milliseconds
4. THE Reliquum_App SHALL NOT maintain wake locks except during active notification processing
5. THE Reliquum_App SHALL NOT perform background network requests

### Requisito 13: Documentação do Projeto

**User Story:** Como desenvolvedor, eu quero manter um documento de estado do projeto, para que o contexto e estrutura sejam facilmente consultáveis no futuro.

#### Acceptance Criteria

1. THE Reliquum_App repository SHALL include a project state document in Markdown format
2. THE project state document SHALL describe the purpose of each major folder
3. THE project state document SHALL list important files and their responsibilities
4. THE project state document SHALL include the general context and architecture overview
5. WHEN significant structural changes are made, THE project state document SHALL be updated to reflect the changes

## Requisitos Não-Funcionais

### Performance
- Processamento de notificações: < 50ms
- Atualização de UI após mudança de saldo: < 100ms
- Operações de banco de dados: < 50ms

### Confiabilidade
- Arquitetura orientada a eventos (sem polling)
- Transações atômicas no banco de dados
- Retry automático em caso de falha de escrita

### Usabilidade
- Interface provisória com componentes básicos do Material Design 3
- Feedback visual claro para ações do usuário
- Instruções de permissões quando necessário

### Manutenibilidade
- Arquitetura MVVM
- Separação clara de responsabilidades
- Documentação de código e estado do projeto

### Compatibilidade
- Android API level 24+ (Android 7.0 Nougat) mínimo
- Suporte específico para Samsung Pay (com.samsung.android.spay)
- Otimizado para Samsung One UI

### Segurança
- Acesso apenas a notificações do Samsung Pay
- Dados armazenados localmente (sem transmissão de rede)
- Permissões mínimas necessárias
