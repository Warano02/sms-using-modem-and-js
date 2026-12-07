# Huawei SMS Gateway

A lightweight SMS gateway built with Node.js and Axios, using the Huawei E3531 HiLink modem to send individual and bulk SMS messages.

## Features

- Send SMS to individual phone numbers
- Send bulk SMS to multiple recipients
- Reuse a single Axios client and modem session
- Automatic retry mechanism (up to 5 attempts per SMS)
- Configurable delay between bulk SMS transmissions
- No database or external SMS provider required

## Requirements

- Node.js
- A Huawei E3531 HiLink modem
- An active SIM card with SMS service
- A computer connected to the modem's local network

## Installation

Clone the repository:

```bash
git clone https://github.com/warano02/huawei-sms-gateway.git
cd huawei-sms-gateway
```

Install dependencies:

```bash
npm install
```

## Configuration

Create a `.env` file in the project root:

```env
MODEM_URL=http://192.168.8.1
```

Replace the URL with your modem's local interface address if it is different.

Make sure your application loads the `.env` file before accessing `process.env`, for example with Node.js:

```bash
node --env-file=.env index.js
```

## Usage

### Send a single SMS

```javascript
const { sendSMS } = require("/modem");

async function main() {
  const result = await sendSMS(
    "+237XXXXXXXXX",
    "Hello from Huawei SMS Gateway!"
  );

  console.log(result);
}

main();
```

### Send bulk SMS

```javascript
const { bulkSMS } = require("./src/modem");

async function main() {
  const recipients = [
    "+237XXXXXXXXX",
    "+237YYYYYYYYY",
    "+237ZZZZZZZZZ"
  ];

  const results = await bulkSMS(
    recipients,
    "Hello! This is a bulk SMS.",
    5000
  );

  console.log(results);
}

main();
```

The third argument defines the delay between messages in milliseconds. In this example, the gateway waits 5 seconds between transmissions.

## Retry Mechanism

Each SMS transmission has a maximum of 5 attempts.

If an attempt fails, the gateway waits 3 seconds before trying again. If all attempts fail, `sendSMS()` returns `false`.


## Important Notes

- The modem must be connected and accessible through its local network interface.
- The SIM card must support SMS transmission and have sufficient balance or an appropriate SMS plan.
- The retry mechanism confirms submission attempts, not successful delivery to the recipient.
- Retrying after an uncertain network error may result in duplicate SMS messages.
- Sending messages too frequently
