# Connect and test the app, step by step

The backend is live. Work through the parts in order: each one uses data created in the part before it.

API problems and what to change in the app are described in [`FRONTEND_GUIDE.md`](FRONTEND_GUIDE.md).

## Server

| | |
|---|---|
| API address | `http://162.62.62.80/api/v1` |
| Is it running? | `http://162.62.62.80/api/health/` |
| Try calls in the browser | `http://162.62.62.80/api/docs/` |

`frontend/saylan-crm/.env`:

```bash
EXPO_PUBLIC_API_URL=http://162.62.62.80/api/v1
EXPO_PUBLIC_ENABLE_MOCK_FALLBACK=false
```

Restart with `npx expo start --web --clear`.

## Test logins

This repository is public, so the passwords are not here. Ask Dayanch for `TEST_LOGINS.local.md`.

| Username | Role | Panel | Backend |
|---|---|---|---|
| `test_baslyk` | Başlyk | `BOSS` | Ready |
| `test_satyjy` | Satyjy | `SATYJY` | Ready |
| `test_kassir` | Kassir | `KASSIR` | Ready |
| `test_skladcy` | Skladçy | `SKLADCY` | Ready |
| `test_eltip` | Eltip beriji | `ELTIP_BERIJI` | Ready |
| `test_buhgalter` | Buhgalter | `BUHGALTER` | Ready |
| `test_operator` | Tiger operatory | `TIGER_OPERATOR` | Login and lists ready, no screen yet |
| `test_kommersiya` | Kommersiýa Dir. | `KOMMERSIYA_DIR` | All pages |
| `test_logistika` | Logistikaçy | `LOGISTIKACY` | All pages |
| `test_upjuncilik` | Üpjünçilik | `UPJUNCILIK` | All pages |
| `test_hr` | Otdel Kadr | `HR` | All pages except attendance and leave |

`test_operator` logs in through `/auth/login` like everyone else.

---

## Part 1. Login, any account

- [ ] A correct login opens the right panel.
- [ ] A wrong password shows an error and stays on the login page.
- [ ] Reloading the page keeps you logged in when "remember me" is on.
- [ ] Logging out returns to the login page.

## Part 2. Başlyk, `test_baslyk`

- [ ] Home: `GET /boss/dashboard` and `GET /sales/weekly` load. Today's sales are `0`, because the Tiger data ends on 21 December 2026.
- [ ] Management: `GET /boss/rbac/roles` and `GET /boss/employees` fill the lists with server data, not the built-in names.
- [ ] Add an employee: `POST /boss/employees`. The screen shows `temporaryPassword`.
- [ ] Log in as that employee. `user.mustChangePassword` is `true`, and the app asks for a new password.
- [ ] Switch that employee off. They can no longer log in.
- [ ] Send a task to `dept-satyjy`: `POST /boss/directives`.

Do not switch off whole roles while others are testing: it logs out everyone with that role.

## Part 3. Seller, `test_satyjy`

- [ ] Tasks: the task from part 2 is in the list. Start it, then send a report. Başlyk sees it as `Tamamlandy` once every seller has finished.
- [ ] Stock: `GET /inventory` returns about 1,500 products. Test search and categories.
- [ ] Sale: `POST /seller/sales` with a product that has a price. The status is `Kassire iberildi`. **Write down the code, for example `#1001`.**
- [ ] A product without a price answers `400`, and the message is shown.
- [ ] Checklist: tick a step, then complete a duty.

## Part 4. Cashier, `test_kassir`

- [ ] The sale from part 3 is in `GET /cashier/pending-payments`.
- [ ] Confirm it: `POST /cashier/payments/{id}/confirm`. It moves to the transactions.
- [ ] Confirm the same sale again. The answer is `409`, and the app reloads the list.
- [ ] Z-report: the total matches the payment. Close it with `POST /cashier/z-report/close`.

## Part 5. Warehouse, `test_skladcy`

- [ ] The paid sale is in `GET /warehouse/loading` as `Bron edildi`.
- [ ] Prepare it, tick the checklist, then dispatch it. The status becomes `Ýüklendi ✓`.
- [ ] Inventory count: scan a product code with a quantity, then finish the count.

## Part 6. Driver, `test_eltip`

- [ ] The loaded order is in `GET /delivery/orders`.
- [ ] Send the steps `loaded`, `departed` and `installed`, one after another.
- [ ] Upload a photo with the real file: `POST /delivery/orders/{id}/photos`.
- [ ] Save the signature, then complete the order.
- [ ] The seller now sees `Gurnaldy / Tamam`.

## Part 7. Accountant, `test_buhgalter`

- [ ] Accounts: 7 cashboxes and 10 bank accounts with their real names.
- [ ] Sales: the sale from part 3 is at the top as `Garaşylýar`.
- [ ] Add an expense. It appears as waiting, and no balance changes.
- [ ] `GET /accountant/payroll` answers `403`. This is correct: Başlyk has not allowed payroll. The app shows "no access".

## Part 8. Tiger operator, `test_operator`

- [ ] `GET /crm/tiger-queue/` contains the sale, and `GET /crm/tiger-queue/finance/` contains the expense.
- [ ] Mark the sale as entered with any number: `POST /crm/tiger-queue/{id}/entered/` with `{ "fiche_no": "TEST-1" }`.
- [ ] In the cashier's list, `logoTigerSynced` is now `true`.

## Part 9. Purchasing, `test_upjuncilik`

- [ ] As `test_skladcy`, ask for a material: `POST /procurement/requests`. It appears on the purchasing page.
- [ ] Turn it into an order and send it. It waits for Başlyk, whatever the amount.
- [ ] As `test_baslyk`, approve it on `/boss/approvals`. As `test_kommersiya`, accept it. Only then is it "Ýolda".
- [ ] Refuse another order without a reason: it is not possible. With a reason the order goes back to purchasing.
- [ ] Changing the limit in settings answers `403`. This is correct: only Başlyk may do it.
- [ ] Add an invoice. As `test_buhgalter`: `POST /accountant/purchase-payments/{id}/pay`.
- [ ] Create a receiving act and confirm it. As `test_operator`, the goods are in `GET /crm/tiger-queue/movements/`.

## Part 10. Başlyk's pages, `test_baslyk`

- [ ] `/boss/bonuses`: set "plan 100%: 2%" and save. A seller whose plan is reached gets 2% of the month's sales, and the seller sees the same amount.
- [ ] Give a bonus by hand. The person gets a notification and sees it on their bonus page.
- [ ] `/boss/sales-archive` and `/boss/monthly-report` show Logo Tiger's figures.
- [ ] `/boss/settings`: "Backup now" answers with a time. The Logo Tiger test answers in milliseconds.
- [ ] As `test_kassir`, close the shift with a wrong amount: a reason is required, and Başlyk gets a notification.

## Part 11. Chat, two accounts

- [ ] Send a message in `# Umumy`. The other person sees it, with an unread count.
- [ ] Send a direct message. A third account cannot see it.

---

## If something fails

| What you see | Likely cause |
|---|---|
| Invented names or numbers | Sample data is still on. Check `.env` and restart with `--clear` |
| `404` | Wrong path, or a slash at the end |
| `401` right after login | The `Authorization` header is missing |
| `403` | Wrong account for this panel |
| `503` | Logo Tiger is not answering. Tell Dayanch |

When you report a problem, send the path, the status code, the answer and the username.

**Test data only.** Use invented customer names and phone numbers. Do not post screenshots of the accountant's or Başlyk's pages: the Tiger figures are real.
