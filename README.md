# BolKhata – Round 2 Prototype

A simple voice-first digital udhaar ledger for kirana shops, vegetable vendors and tea stalls.

## What works in this prototype
- Add credit entries by typing or using browser speech recognition where supported.
- Understands simple Hindi/English-style commands such as: "Ramesh 240 doodh aur atta".
- Customer-wise balances and transaction history.
- Search customers.
- Daily outstanding summary.
- Prepare a WhatsApp reminder preview (no WhatsApp API key required).
- Stores demo data in the browser's local storage.
- Runs in Docker on port 3000 without secret keys.

## Run locally
Requirements: Node.js 20+

```bash
npm install
npm start
```
Open http://localhost:3000

## Run with Docker
Requirements: Docker and Docker Compose

```bash
docker compose up --build
```
Open http://localhost:3000

Health check: http://localhost:3000/health

## Voice support
The prototype uses the browser's built-in Web Speech API when available. Microphone access requires a secure context (HTTPS) or localhost and user permission. Browser support and language recognition vary by device. If voice recognition is unavailable, use the text command box; the ledger functions still work.

## Important prototype limitations
- Data is stored locally in the browser, not synced between devices.
- WhatsApp reminders are generated as shareable previews; this prototype does not send messages automatically.
- Speech recognition quality depends on the browser, device, selected language and surrounding noise.
- Sample customers and transactions are demonstration data, not real customer records.

## Suggested demo commands
- "Ramesh 240 doodh aur atta"
- "Suresh 150 chai aur snacks"
- "How much udhaar is pending"
- "Show Ramesh balance"

## GitHub submission checklist
1. Create a public GitHub repository named `bolkhata`.
2. Upload all files in this folder, including `docker-compose.yml`.
3. Confirm the repository is public.
4. Test `docker compose up --build` before submitting.
5. Do not upload a real `.env` file or private customer data.
