# Free Fire Top Up — Online Server Version

## What this version does

Customer:
1. Selects a package.
2. Enters Player ID.
3. Sees OPay payment details.
4. Copies the OPay number.
5. Uploads a receipt.
6. Taps SUBMIT PAYMENT.
7. Receives an order reference and PROCESSING status.
8. The page polls the server and changes to CONFIRMED or REJECTED.

Owner:
1. Taps OWNER LOGIN.
2. Enters the owner password.
3. Sees processing orders from ALL customers.
4. Confirms or rejects an order.
5. The customer's status updates automatically.

## Run locally

Install Node.js, then in this folder:

```bash
npm install
npm start
```

Open http://localhost:3000

## Production

Set these environment variables on your host:
- `ADMIN_PASSWORD` — choose a strong owner password instead of the demo 4253.
- `SESSION_SECRET` — a long random secret.
- `NODE_ENV=production`

Use HTTPS. Keep `data/` private and backed up. Do not commit `data/` or uploaded receipts to a public Git repository.

## Important

The OPay number and account name are displayed exactly as supplied for this project. This app does NOT automatically verify an OPay payment. The owner manually reviews the submitted receipt and chooses CONFIRMED or REJECTED.

The receipt is stored on the server and is only exposed through the authenticated owner receipt endpoint.
