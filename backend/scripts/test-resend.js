
import "dotenv/config";
import { Resend } from "resend";

const apiKey = process.env.RESEND_API_KEY;
const sender = process.env.EMAIL_FROM;
const recipient = process.env.RESEND_TEST_EMAIL;

if (!apiKey || !sender || !recipient) {
  console.error("Missing configuration. Check your backend/.env file.");
  process.exit(1);
}

const resend = new Resend(apiKey);

async function testResend() {
  console.log("Testing Police Zebra email configuration...");

  try {
    const { data, error } = await resend.emails.send({
      from: sender,
      to: recipient,
      subject: "Police Zebra - Resend Email Test",
      html: `
        <div style="font-family:Arial,sans-serif;padding:30px;
          background:#F7F5F0;color:#080808;max-width:550px;margin:auto;">
          <div style="background:#0B294D;padding:25px;text-align:center;">
            <h1 style="color:white;letter-spacing:3px;">
              POLICE ZEBRA
            </h1>
          </div>
          <div style="padding:25px;background:white;">
            <h2 style="color:#0B294D;">Email test successful!</h2>
            <p>Your Police Zebra email service is connected to Resend.</p>
            <p>This is a test message, not an order receipt.</p>
          </div>
        </div>
      `,
    });

    if (error) {
      console.error("RESEND REJECTED THE EMAIL:");
      console.error(error);
      process.exitCode = 1;
      return;
    }

    console.log("EMAIL SUBMITTED SUCCESSFULLY!");
    console.log("Resend email ID:", data?.id);
    console.log("Recipient:", recipient);
  } catch (error) {
    console.error("EMAIL TEST FAILED:");
    console.error(error.message);
    process.exitCode = 1;
  }
}

testResend();
