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

  const state = {
    sessionId: session.sessionId,
    token: session.token,
  };

  modemClient = axios.create({
    baseURL: MODEM_URL,
    timeout: 15000,
  });

  modemClient.interceptors.request.use((config) => {
    config.headers.Cookie = state.sessionId;
    config.headers.__RequestVerificationToken = state.token;
    config.headers["X-Requested-With"] = "XMLHttpRequest";

    return config;
  });

  modemClient.interceptors.response.use((response) => {
    const headers = response.headers;

    const newToken = headers["__requestverificationtoken"];

    if (newToken) {
      state.token = newToken.split("#")[0];
    }

    const cookies = headers["set-cookie"];

    if (cookies) {
      const cookieList = Array.isArray(cookies) ? cookies : [cookies];

      const sessionCookie = cookieList.find((cookie) =>
        cookie.startsWith("SessionID="),
      );

      if (sessionCookie) {
        state.sessionId = sessionCookie.split(";")[0];
      }
    }

    return response;
  });

  return modemClient;
}

async function sendSMS(phone, message) {
  const client = await getModemClient();
  // console.log({ client });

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
