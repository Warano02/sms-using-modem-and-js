const { sendSMS } = require("./modem");

async function main() {
  try {
    const phone = "+237XXXXXXXXX";
    const message = "Bonjour ! Ceci est un SMS envoyé depuis Node.js.";

    const result = await sendSMS(phone, message);

    console.log("SMS response:", result);
  } catch (error) {
    console.error("SMS error:", error.response?.data || error.message);
  }
}

main();
