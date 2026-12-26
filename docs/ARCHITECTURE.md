Layers: screens, hooks, services, repositories, and the database, and why the UI never touches SQL.
Offline and local persistence: SQLite is the single source of truth, and the app makes no network calls.
Transactions: every write runs inside withTransaction, so data and its queue entry commit together.
Change tracking: each repository write creates an outbound log entry and a queue item.
Sync: the queue lifecycle, retry rules, and the simulated transport.
Validation and error handling: where rules live, and how the error boundary and service results work.
Known limitations: simulated sync only, one user (ACTING_USER_ID), English only, no conflict resolution, and settings are queued with record id 0 and a text reference.