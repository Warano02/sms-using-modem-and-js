const axios = require("axios");

const MODEM_URL = process.env.MODEM_URL || "http://192.168.8.1";

let modemClient = null;

async function getSession() {
  const response = await axios.get(`${MODEM_URL}/api/webserver/SesTokInfo`);

  const xml = response.data;
  const sessionMatch = xml.match(/<SesInfo>(.*?)<\/SesInfo>/);
  const tokenMatch = xml.match(/<TokInfo>(.*?)<\/TokInfo>/);

  if (!sessionMatch || !tokenMatch) {
    throw new Error("Unable to retrieve modem session and token");
  }

  return {
    sessionId: sessionMatch[1],
    token: tokenMatch[1],
  };
}

async function getModemClient() {
  if (modemClient) return modemClient;

  const session = await getSession();

  modemClient = axios.create({
    baseURL: MODEM_URL,
    headers: {
      Cookie: session.sessionId,
      __RequestVerificationToken: session.token,
    },
  });

  return modemClient;
}

async function sendSMS(phone, message) {
  const client = await getModemClient();

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<request>
  <Index>-1</Index>
  <Phones>
    <Phone>${phone}</Phone>
  </Phones>
  <Sca></Sca>
  <Content>${message}</Content>
  <Length>${message.length}</Length>
  <Reserved>1</Reserved>
  <Date></Date>
</request>`;

  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      const response = await client.post("/api/sms/send-sms", xml, {
        headers: {
          "Content-Type": "application/xml; charset=UTF-8",
        },
      });

      return response.data;
    } catch (error) {
      console.log(`SMS attempt ${attempt}/5 failed for ${phone}`);

      if (attempt < 5) {
        await sleep(3000);
      }
    }
  }

  return false;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function bulkSMS(phones, message, delay = 3000) {
  const results = [];

  for (let i = 0; i < phones.length; i++) {
    const phone = phones[i];

    try {
      const response = await sendSMS(phone, message);

      results.push({
        phone,
        success: true,
        response,
      });
    } catch (error) {
      results.push({
        phone,
        success: false,
        error: error.response?.data || error.message,
      });
    }

    if (i < phones.length - 1) {
      await sleep(delay);
    }
  }

  return results;
}

module.exports = {
  getModemClient,
  sendSMS,
  bulkSMS,
};
