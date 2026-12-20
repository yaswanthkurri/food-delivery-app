export const sendOtpSms = async (mobileNumber, otp) => {
  const apiToken = process.env.TEXTPLATE_API_TOKEN;
  const templateId = process.env.TEXTPLATE_TEMPLATE_ID;

  if (!apiToken || !templateId) {
    throw new Error("Textplate environment variables are not configured");
  }

  const form = new FormData();
  form.append("mobileNumber", mobileNumber);
  form.append("templateId", templateId);
  form.append("otpValue", String(otp));
  form.append("expiryValue", "5 minutes");

  const response = await fetch("https://api.textplate.in/v1/send-sms", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiToken}`
    },
    body: form
  });

  const result = await response.text();

  if (!response.ok) {
    throw new Error(`Textplate request failed (${response.status}): ${result}`);
  }

  return result;
};