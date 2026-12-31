# Expire365 project todos

Agents: read this at session start; update when items are added, done, or dropped.
Keep entries short. Prefer `open` / `doing` / `done` / `dropped`.

**Todo list** = curated work below (Build next).  
**Feature triage** = full catalog 1–74 only (✅/🔴/⚪). Do not add new numbers there; pick into Build next instead.

## Ops (not product features)

- [x] **Object storage for photos** prod photos copied to `expire365-uploads`. Owner check uses bucket metadata only; photo downloaded once. User reported the speed fix is on prod. Disk copies kept.
- [x] **Admin audit filters** — free-text search no OOM; Expires from/to; removed hour/minute filters
- [x] **Admin minimart Place pin black map** — Tailwind img max-width collapsed tiles after zoom; verified in browser (local)
- [x] **Admin broadcast push** — Admin → What's new: free-text EN/BG push to owners+staff / owners / staff only
- [x] **login_failed audit** — restored to master; admin audit logs failed logins (usernames tried).
- [x] **Homepage branch** — merged to `master` (`e33db5c`); redeploy prod for homepage + revert.
- [x] **Security hardening** — opaque login tickets (no JWT in URL); trusted redirect origin; Gemini key header; OCR error sanitize; OFF image SSRF allowlist; Secure cookie fail-closed.

## Build next (todo — important only)

- [x] **Team hours: projected + month history** — worked 1st–yesterday; projected full month from schedule; previous 12 months worked
- [x] **Schedule audit logs** — shifts, participants, finalize/reopen, hours/access settings in Team Activity + Admin audit
- [x] **Owner open own Team card** — same as other users (see hours worked / edit self)
- [x] **OCR keep Godnost when lot encodes same day** printed DD.MM.YYYY kept when lot encodes the same day (Rostar milk L13112027)
- [x] **Schedule see-all whole account** — Show all locations covers every non-disabled store, including private
- [x] **OCR same SKU own expiry** — second pass keeps each same-SKU line on its own date
- [x] **OCR full-document recheck** — expired scan rechecks the whole page; pass 3 only if pass 1 and 2 differ
- [ ] **PWA sharper stills** — keep one install; use ImageCapture.takePhoto in Safari/PWA, gallery upload as backup
- [x] **Card icon size unify** : same 48px tiles, one drawing size, not too small
- [x] **Card icon mint border** : health books, temperature, incoming files match expiry mint border
- [x] **Temp kind order** : hot display last before Other
- [x] **Detail sheet consistency** : Save/Cancel screens aligned
- [x] **Save button behavior** : new needs required fields, edit needs a change, then close
- [x] **Settings module locations** — account master on, Details picks locations, all on by default
- [x] **Settings Details All** — All marks every location; unchecking one turns All off, and the reverse
- [x] **Settings Details stores last** — extra Details settings stay above; location selection stays at the bottom
- [x] **OCR ISO Godnost vs lot date** — printed ISO Godnost kept when lot also shows a production date (honey 08.12.26 / 2027-06-08)
- [x] **Admin expiry edit** — open/edit/remove inventory per account location from Admin → Clients → Expiry list
- [x] **OCR Godnost year vs lot** — never rewrite Godnost from lot digits; lot only as last-resort date when Godnost missing (no alert vs lot)
- [x] **OCR expired 2nd pass** — before review, re-OCR only rows with Godnost before today

- [x] **Schedule board redesign** — multi-store columns, day rows with +, add-shift popup; live shifts (no finalize UI / day strip); cross-store overlap; fill bar; hold multi-select export; header calendar+disk; no auto-schedule
- [x] **Location module settings** — `/app/settings` per store: schedule 3-state, checklists/temp toggles; incoming disabled; Team links here
- [x] **Schedule see-all stores** — Details when Everyone; view all columns vs selected only; owner edits all, manager edits managed only
- [x] **Schedule working hours** — Details: default hours for all stores + Custom per store; fill % and shift bounds use resolved window
- [x] **Checklist multi comment photos** — Add photo stays below; up to 5 per task
- [x] **Home icon hub (gradient)** — local only for now; long-press rearrange, free 9 slots/page, drop=save
- [x] **Home hub only** — removed `newUiEnabled` / classic home; hub is always on
- [x] **Per-account new UI switch** — removed (hub only)
- [x] **App UI token unify** — buttons/toggles/spinners/header glow/paddings across `/app/*`
- [x] **Tablet wider layout** — `appContentMaxW` (`md:max-w-2xl` / `lg:max-w-3xl`) on shell, nav, sheets
- [ ] **2.** Bluetooth barcode scanner
- [ ] **3.** PDA / warehouse handheld scan
- [x] **Samsung A53 document scan** — prefer main rear; taller preview only on SM-A536 (UA)
- [x] **Document scan name priority** — OCR name from photo wins; barcode/DB name only if OCR empty
- [x] **Document scan lot/batch** — extract Партида/Лот/Серия/Емисия → `InventoryEntry.lot`
- [x] **Document upload PDF/Excel** — Upload → Picture or File; PDF/CSV/Excel OCR via Gemini
- [x] **Checklists MVP** — per location; daily/weekly/monthly/once; list = working items; favourites = catalog to pull from; mark done + 12‑mo retention; home glow
- [x] **Checklists polish + re-enable** — `CHECKLISTS_FEATURE_ENABLED=true`; hub badge + page-1 default slot; activity/uncheck/owner mark-done
- [x] **Tasks assignee** — Everyone or one store user; staff see only shared + own
- [x] **Store manager role** — owner-like in assigned stores only; no billing; HQ owner sees all
- [x] **33.** Daily shortlist — dropped (expiry filters/list already cover it)
- [ ] **34.** Staff accountability — who checked what / when (feeds analytics #8)
- [x] **AI assistant** — Expired Mustard / Изтекла горчица on Home for owners and staff; reads what the user can see; explains how current screens work; not for Regulatory; free Gemini only
- [ ] **43.** Scales sync
- [ ] **48.** Return to supplier workflow
- [ ] **52.** Relocate stock between locations
- [x] **Write-off (брак)** — on remove: mark qty scrapped (needed for waste analytics)
- [x] **Owner analytics MVP** (owners only) — `/app/analytics`
  1–9: missed, waste week/month/trend, markdowns, markdown→waste, store spikes, staff leaders, coverage gaps, reverts
- [ ] **61.** POS integration
- [ ] **62.** ERP / API integration
- [ ] **63.** Label printer integration
- [ ] **42.** Electronic price tags (ESL sync)
- [ ] **74.** Share list via QR
- [x] **Temperature monitoring logs** — checklist-like °C дневник (always-daily, no periods/assignees); local only (not pushed)
- [x] **Temp hub staff lock** — disabled icon until fridge/freezer exists; owner/manager add; staff fill only
- [x] **Temp point UX** — kind dropdown, °C steppers; comment+photo only on measure
- [x] **Temp name + kind icons** — Наименование display; type only sets icon (витрина/хладилник/фризер)
- [x] **Temp save °C + stepper clip** — Save persists day reading; CelsiusStepper text not cut off; integration tests
- [x] **Temp kinds hot + other** — Топла витрина / Друго + icons and defaults
- [x] **Schedule owner see-all** — owners always multi-column; toggle only managers/staff
- [x] **Schedule single-store center** — 1 column centered; 2+ left-aligned
- [x] **Toggle InfoHint (i)** — settings modules, see-all, push, alert tiers, price reduced

### БАБХ (open)

Already have: Задачи (типове + шаблони), °C дневник, OCR доставки, брак, здравни книжки. No second checklist product.

- [x] **Здравни книжки** — отделен модул: настройки по локации, икона за собственик/мениджър, списък CRUD
- [x] **Здравни книжки известия** — напомняния преди изтичане, дни в Известия, собственик/мениджър
- [x] **БАБХ templates** — dropped: магазинът сам прави шаблони в Задачи (хигиена, лична хигиена, обучение)
- [x] **БАБХ inbound audit** — log incoming actions; soft-delete with 3-month file purge; restore from audit; incoming audit filter.
- [x] **БАБХ DDD** : card list, next/passed icons, date+note+photos, mark passed
- [x] **БАБХ pack** : Regulatory screen pack (°C + tasks + write-off + incoming + health books + DDD)
- [x] **БАБХ inspector** : REGULATORY role, only Regulatory, create user with that role
- [x] **БАБХ inspector details** : open every pack entry read-only

- [ ] Warehouse replenishment / morning orders
- [ ] Offline floor mode
- [x] Revert actions — owners restore inventory/list changes from Team → Activity (incl. multi-select)

## Later / parked

- [ ] Failed-login usernames in prod (needs deploy of login_failed stash)
- [ ] **barcode.bg name refresh** — local `clean-product-names` first; remote dirty = missing/digits/symbols/barcode-clone/leading digit|symbol/bad specials

## Feature triage (catalog only — ✅23 · 🔴34 · ⚪17)

Legend: ✅ have · 🔴 missing · ⚪ not worth it now  
(Not a backlog. Copy into **Build next** when you want to build it.)

1. ✅ Camera barcode scan
2. 🔴 Bluetooth barcode scanner
3. 🔴 PDA / warehouse handheld scan
4. ✅ OCR date from label/photo (document AI)
5. ✅ AI scan: barcode + date together
6. ✅ Manual date entry
7. ✅ Calendar / date picker
8. ⚪ Date spinner
9. ✅ Quantity for same expiry date
10. ✅ Add with photo, no barcode
11. ✅ Receipt scan (document AI)
12. ✅ Auto-fill name/image from product DB
13. ⚪ Offline scan + auto sync
14. ✅ Batch inventory by expiry date
15. ⚪ Locations: aisle / shelf
16. ⚪ Locations: fridge
17. ⚪ Locations: freezer
18. ⚪ Locations: back room / warehouse
19. ⚪ Product categories
20. ⚪ Per-category alert lead time
21. ✅ Multi-store
22. ⚪ Multi-department in one store
23. ✅ Receiving-at-delivery (scan + document AI)
24. ⚪ Hold / quarantine
25. ✅ FEFO (via expiry list)
26. 🔴 Excel / CSV import
27. ✅ Excel / CSV export (selected expiry: JPG or Excel; full CSV migration later)
28. ✅ Push notifications before expiry
29. ⚪ Email alerts / daily digest (needs email provider)
30. ⚪ WhatsApp alerts (bot possible, QR session awkward)
31. ✅ Configurable days-before-expiry alerts
32. ⚪ Priority engine (margin / section / regulation)
33. ⚪ Daily shortlist “what to check today” (dropped — expiry list covers it)
34. 🔴 Staff accountability (who / when / which section)
35. 🔴 Compliance / HACCP reports
36. ✅ Manual price markdown
37. 🔴 Rule-based markdown by days left
38. ⚪ AI markdown (later, after real sales/waste analytics)
39. 🔴 Bulk markdown
40. 🔴 Print REDUCED / markdown labels
41. 🔴 New barcode on markdown label
42. ⚪ ESL price sync (later, when stores have ESL hardware)
43. 🔴 Scales sync
44. 🔴 POS / till price sync
45. 🔴 Block expired sales at till
46. 🔴 Write-off with reason
47. 🔴 Write-off with manager approval
48. 🔴 Return to supplier + debit note
49. 🔴 Donate workflow
50. 🔴 Marketplace / Surprise Bags
51. 🔴 Reduced-to-clear / yellow sticker workflow
52. 🔴 Relocate stock
53. 🔴 Sell-through / shrink forecast
54. 🔴 Optimal discount timing / % forecast
55. 🔴 Waste analytics (loss value)
56. 🔴 Trends by week / month
57. 🔴 Top waste categories
58. 🔴 Supplier reliability scoring
59. 🔴 Shelf-life prediction from ERP
60. 🔴 Smart recommendations (markdown / bag / donate)
61. 🔴 POS integration
62. 🔴 ERP / API integration
63. 🔴 Label printer integration
64. 🔴 Donation platform integration
65. 🔴 Consumer marketplace integration
66. ✅ Roles: owner / member
67. ✅ Multiple staff scan at once
68. ✅ Team shared list per store
69. ✅ Web + mobile sync (PWA)
70. 🔴 Recipes from inventory (household)
71. ✅ Shopping list
72. ⚪ Fridge / pantry / medicine zones (household)
73. 🔴 AI buying / waste habit analytics
74. 🔴 Share list via QR

## Done (recent)

- [x] **Homepage redesign** — full-width desktop hero + grids; mobile still stacked; hydration fix in `MobileI18nProvider`.
- [x] **Local Prisma sync** — `prisma generate` + restarting dev on `:3001`; `/api/auth/me` returns `canRemoveExpiry` when logged in.
- [x] Pull `origin/Homepage` locally (branch `Homepage` @ `b5722aa`).
- [x] Prod backup to PC (`E:\Work_Home\Backups\backup_expire365\…`).
- [x] IP `46.10.148.243` review — Vivacom Sofia; usernames tried: Irina/irina, deq/Deq (~not classic brute force).
