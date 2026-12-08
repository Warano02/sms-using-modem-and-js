const axios = require("axios");

const MODEM_URL = process.env.MODEM_URL || "http://192.168.8.1";

let modemClient = null;

function getFormattedDate() {
  const date = new Date();
  const pad = (value) => String(value).padStart(2, "0");

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function escapeXML(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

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
      Cookie: `${session.sessionId}`,
      __requestverificationtoken: session.token,
      "X-Requested-With": "XMLHttpRequest",
      referer: "http://192.168.8.1/html/smsinbox.html",
      "User-agent": `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36`,
    },
  });

  return modemClient;
}

async function sendSMS(phone, message) {
  const client = await getModemClient();
  // console.log({ client });
  console.log(client);

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<request>
  <Index>-1</Index>
  <Phones>
    <Phone>${escapeXML(phone)}</Phone>
  </Phones>
  <Sca></Sca>
  <Content>${escapeXML(message)}</Content>
  <Length>-1</Length>
  <Reserved>1</Reserved>
  <Date>${getFormattedDate()}</Date>
</request>`;

  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      const response = await client.post("/api/sms/send-sms", xml, {
        headers: {
          "Content-Type": "text/xml",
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
