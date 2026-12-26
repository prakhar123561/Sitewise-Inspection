ID	Scenario	Expected
T01	Biometric unlock	Dashboard opens only after a successful match
T02	Cancelled biometric prompt	Login screen shows the reason, and no tab is reachable
T03	Session timeout	Returns to Login after the configured inactivity period
T04	Create building	Appears in the list, and the dashboard total rises
T05	Duplicate building code	Form blocks save and shows the message under the code field
T06	Delete building	Hidden from lists, and its code can be reused
T07	Search and filters	List narrows immediately
T08	Start outside radius	Start button disabled, with the distance shown
T09	Start inside radius	Inspection opens and the building shows In Progress
T10	Complete without checklists or photo	Every missing item is listed at once
T11	Critical defect without photo	Save blocked
T12	Completed inspection edit	Blocked, with the locked banner shown
T13	Reopen inspection	Allowed, and logged as REOPEN
T14	Full workflow in airplane mode	Completes with no errors
T15	Sync succeeds	Items show Success, and last synced time is set
T16	Sync fails	Items retry 3 times, then show Failed
T17	Retry failed items	Items become Success once the network works
T18	Dashboard updates without refresh	Counts change right after a save
T19	Settings bounds	Out-of-range values rejected, valid values kept after restart
T20	500 buildings	Dashboard loads in under 2 seconds (automated: Integration test)