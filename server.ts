import express from "express";
import path from "path";
import nodemailer from "nodemailer";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Use JSON parsing middleware with a higher limit for potential photo uploads/base64 handling
  app.use(express.json({ limit: '10mb' }));

  // API routes FIRST
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // ─── Payment Gateway Helpers ─────────────────────────────────────────────────

  const hasEvcConfig = () => !!(process.env.EVC_MERCHANT_ACCOUNT && process.env.EVC_API_PASSWORD);
  const hasZaadConfig = () => !!(process.env.ZAAD_MERCHANT_UID && process.env.ZAAD_API_KEY);
  const hasEdahabConfig = () => !!(process.env.EDAHAB_API_KEY && process.env.EDAHAB_MERCHANT_ID);

  // Generate a realistic transaction reference
  const genTransactionId = (prefix: string) =>
    `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

  // ─── POST /api/payments/initiate ─────────────────────────────────────────────
  // Sends a USSD Push / payment request to the customer's phone via the gateway.
  // Body: { gateway: 'EVC'|'ZAAD'|'EDAHAB', phone, amount, reference, merchantId? }
  // Returns: { transactionId, status: 'PENDING'|'FAILED', message, simulated }
  app.post('/api/payments/initiate', async (req, res) => {
    try {
      const { gateway, phone, amount, reference } = req.body;

      if (!gateway || !phone || !amount || !reference) {
        return res.status(400).json({ error: 'Missing required fields: gateway, phone, amount, reference' });
      }

      const cleanPhone = String(phone).replace(/\D/g, '');
      const amountNum = parseFloat(amount);
      if (isNaN(amountNum) || amountNum <= 0) {
        return res.status(400).json({ error: 'Invalid amount' });
      }

      console.log(`[Payment Gateway] Initiating ${gateway} payment | Phone: ${cleanPhone} | Amount: $${amountNum} | Ref: ${reference}`);

      // ── EVC Plus (Hormuud) ────────────────────────────────────────────────
      if (gateway === 'EVC') {
        if (hasEvcConfig()) {
          // Real EVC Plus SOAP/REST API call
          const evcUrl = process.env.EVC_API_URL || 'https://api.hormuud.com/api';
          const payload = {
            merchantAccount: process.env.EVC_MERCHANT_ACCOUNT,
            merchantPassword: process.env.EVC_API_PASSWORD,
            customerMobileNumber: `252${cleanPhone.slice(-9)}`,
            description: `HMS Payment - Ref: ${reference}`,
            amount: amountNum,
            withdrawAmount: amountNum,
            currency: 'USD',
            transactionReference: reference,
          };
          const evcRes = await fetch(`${evcUrl}/TokenizeCard`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          const evcData = await evcRes.json();
          if (evcData?.TransactionId) {
            return res.json({
              transactionId: evcData.TransactionId,
              status: 'PENDING',
              message: 'USSD push sent to customer phone. Awaiting PIN confirmation.',
              simulated: false,
            });
          }
          return res.status(502).json({ error: 'EVC gateway rejected the request', details: evcData });
        }
        // Simulation mode
        const txId = genTransactionId('EVC');
        console.log(`[Payment Gateway] EVC SIMULATION — TxID: ${txId}`);
        return res.json({ transactionId: txId, status: 'PENDING', message: 'USSD push simulated. Enter any 4-digit PIN to confirm.', simulated: true });
      }

      // ── Zaad (Telesom) ────────────────────────────────────────────────────
      if (gateway === 'ZAAD') {
        if (hasZaadConfig()) {
          const zaadUrl = process.env.ZAAD_API_URL || 'https://api.telesom.com/merchant';
          const payload = {
            merchant_uid: process.env.ZAAD_MERCHANT_UID,
            api_key: process.env.ZAAD_API_KEY,
            mobile: `252${cleanPhone.slice(-9)}`,
            amount: amountNum,
            description: `HMS Payment - ${reference}`,
            ref: reference,
          };
          const zaadRes = await fetch(`${zaadUrl}/transfer`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          const zaadData = await zaadRes.json();
          if (zaadData?.txn_id || zaadData?.transaction_id) {
            return res.json({
              transactionId: zaadData.txn_id || zaadData.transaction_id,
              status: 'PENDING',
              message: 'ZAAD USSD push sent. Customer must approve on their phone.',
              simulated: false,
            });
          }
          return res.status(502).json({ error: 'ZAAD gateway rejected request', details: zaadData });
        }
        // Simulation mode
        const txId = genTransactionId('ZAAD');
        console.log(`[Payment Gateway] ZAAD SIMULATION — TxID: ${txId}`);
        return res.json({ transactionId: txId, status: 'PENDING', message: 'Zaad USSD push simulated. Enter any 4-digit PIN to confirm.', simulated: true });
      }

      // ── eDahab (Dahabshiil) ───────────────────────────────────────────────
      if (gateway === 'EDAHAB') {
        if (hasEdahabConfig()) {
          const edahabUrl = process.env.EDAHAB_API_URL || 'https://edahab.net/api';
          const payload = {
            apiKey: process.env.EDAHAB_API_KEY,
            merchantId: process.env.EDAHAB_MERCHANT_ID,
            phoneNumber: `252${cleanPhone.slice(-9)}`,
            transactionAmount: amountNum,
            agentCode: reference,
            description: `HMS - ${reference}`,
            currency: 'USD',
          };
          const edahabRes = await fetch(`${edahabUrl}/api/Issuecode`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify(payload),
          });
          const edahabData = await edahabRes.json();
          if (edahabData?.TransactionId || edahabData?.transactionId) {
            return res.json({
              transactionId: edahabData.TransactionId || edahabData.transactionId,
              status: 'PENDING',
              message: 'eDahab push sent. Customer must approve on eDahab app.',
              simulated: false,
            });
          }
          return res.status(502).json({ error: 'eDahab gateway rejected request', details: edahabData });
        }
        // Simulation mode
        const txId = genTransactionId('EDH');
        console.log(`[Payment Gateway] eDahab SIMULATION — TxID: ${txId}`);
        return res.json({ transactionId: txId, status: 'PENDING', message: 'eDahab push simulated. Enter any 4-digit PIN to confirm.', simulated: true });
      }

      return res.status(400).json({ error: `Unsupported gateway: ${gateway}` });

    } catch (err: any) {
      console.error('[Payment Initiate Error]:', err);
      return res.status(500).json({ error: err.message || 'Payment initiation failed' });
    }
  });

  // ─── POST /api/payments/verify ───────────────────────────────────────────────
  // Verifies the status of a transaction (after PIN entry or polling).
  // Body: { transactionId, gateway, pin? }
  // Returns: { success, status, receipt? }
  app.post('/api/payments/verify', async (req, res) => {
    try {
      const { transactionId, gateway, pin } = req.body;

      if (!transactionId || !gateway) {
        return res.status(400).json({ error: 'Missing transactionId or gateway' });
      }

      console.log(`[Payment Gateway] Verifying ${gateway} TxID: ${transactionId}`);

      // ── EVC Plus Verification ─────────────────────────────────────────────
      if (gateway === 'EVC' && hasEvcConfig()) {
        const evcUrl = process.env.EVC_API_URL || 'https://api.hormuud.com/api';
        const verifyRes = await fetch(`${evcUrl}/verify/${transactionId}`, {
          method: 'GET',
          headers: { 
            'Authorization': `Basic ${Buffer.from(`${process.env.EVC_MERCHANT_ACCOUNT}:${process.env.EVC_API_PASSWORD}`).toString('base64')}`,
          },
        });
        const verifyData = await verifyRes.json();
        const success = verifyData?.Status === 'Success' || verifyData?.status === 'APPROVED';
        return res.json({
          success,
          status: success ? 'APPROVED' : 'PENDING',
          receipt: success ? { transactionId, gateway, timestamp: new Date().toISOString(), ...verifyData } : null,
          simulated: false,
        });
      }

      // ── Zaad Verification ─────────────────────────────────────────────────
      if (gateway === 'ZAAD' && hasZaadConfig()) {
        const zaadUrl = process.env.ZAAD_API_URL || 'https://api.telesom.com/merchant';
        const verifyRes = await fetch(`${zaadUrl}/status/${transactionId}`, {
          method: 'GET',
          headers: { 'Authorization': `Bearer ${process.env.ZAAD_API_KEY}` },
        });
        const verifyData = await verifyRes.json();
        const success = verifyData?.status === 'COMPLETED' || verifyData?.state === 'SUCCESS';
        return res.json({
          success,
          status: success ? 'APPROVED' : 'PENDING',
          receipt: success ? { transactionId, gateway, timestamp: new Date().toISOString(), ...verifyData } : null,
          simulated: false,
        });
      }

      // ── eDahab Verification ───────────────────────────────────────────────
      if (gateway === 'EDAHAB' && hasEdahabConfig()) {
        const edahabUrl = process.env.EDAHAB_API_URL || 'https://edahab.net/api';
        const verifyRes = await fetch(`${edahabUrl}/api/checkTransactionStatus`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ apiKey: process.env.EDAHAB_API_KEY, transactionId }),
        });
        const verifyData = await verifyRes.json();
        const success = verifyData?.TransactionStatus === 'Success';
        return res.json({
          success,
          status: success ? 'APPROVED' : 'PENDING',
          receipt: success ? { transactionId, gateway, timestamp: new Date().toISOString(), ...verifyData } : null,
          simulated: false,
        });
      }

      // ── Simulation mode for all gateways ─────────────────────────────────
      // Simulate: any 4-digit PIN triggers approval
      const isValidPin = pin && String(pin).replace(/\D/g, '').length >= 4;
      console.log(`[Payment Gateway] SIMULATION verify — PIN valid: ${isValidPin}`);
      if (isValidPin) {
        return res.json({
          success: true,
          status: 'APPROVED',
          receipt: {
            transactionId,
            gateway,
            pin: '****',
            timestamp: new Date().toISOString(),
            message: 'Payment approved (simulation mode)',
          },
          simulated: true,
        });
      }
      return res.json({ success: false, status: 'PENDING', message: 'PIN not yet confirmed', simulated: true });

    } catch (err: any) {
      console.error('[Payment Verify Error]:', err);
      return res.status(500).json({ error: err.message || 'Payment verification failed' });
    }
  });

  // ─── POST /api/payments/webhook ──────────────────────────────────────────────
  // Receives asynchronous payment confirmations pushed from the gateway servers.
  // The gateway POSTs to this endpoint once the customer confirms on their phone.
  app.post('/api/payments/webhook', async (req, res) => {
    try {
      const body = req.body;
      const gateway = body?.gateway || body?.Gateway || 'UNKNOWN';
      const transactionId = body?.transactionId || body?.TransactionId || body?.txn_id || '';
      const status = body?.status || body?.Status || '';

      console.log(`[Payment Webhook] Received from ${gateway} | TxID: ${transactionId} | Status: ${status}`);

      // Acknowledge the webhook immediately
      res.json({ received: true, transactionId, gateway });

      // (Future): Update Supabase payment record status here using transactionId
      // This would use the supabase admin client to look up the payment by transactionId
      // and set its status to 'Paid' if approved.

    } catch (err: any) {
      console.error('[Webhook Error]:', err);
      return res.status(500).json({ error: 'Webhook processing failed' });
    }
  });

  // API Route to generate property placeholder image based on location and type
  app.post("/api/properties/generate-image", async (req, res) => {

    try {
      const { type, location, name } = req.body;
      
      if (!type || !location) {
        return res.status(400).json({ error: "Property type and location are required parameters." });
      }

      console.log(`[AI Image Generation] Generating image for Property: "${name || 'Unnamed'}" | Type: "${type}" | Location: "${location}"`);

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ 
          error: "GEMINI_API_KEY is not configured. Please check your Secrets panel in the Settings menu." 
        });
      }

      // Initialize Gemini AI Client
      const ai = new GoogleGenAI({
        apiKey: apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      // Craft a professional, detailed architectural prompt matching the location and property type
      const prompt = `A professional, high-quality, architectural photograph of a beautiful real estate property. 
Property Type: ${type}. 
Location Context: ${location}. 
${name ? `Property Name: ${name}.` : ''} 
Style: modern architecture, beautiful daytime soft lighting, photorealistic, cinematic composition, rule of thirds, architectural digest showcase listing photo, clean sky, inviting front facade view. No text, watermark, or people.`;

      // Call Gemini model to generate the image
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite-image',
        contents: {
          parts: [
            {
              text: prompt,
            },
          ],
        },
        config: {
          imageConfig: {
            aspectRatio: "4:3"
          }
        }
      });

      let base64Image = null;
      if (response.candidates?.[0]?.content?.parts) {
        for (const part of response.candidates[0].content.parts) {
          if (part.inlineData) {
            base64Image = part.inlineData.data;
            break;
          }
        }
      }

      if (base64Image) {
        const imageUrl = `data:image/png;base64,${base64Image}`;
        return res.json({ imageUrl });
      } else {
        return res.status(500).json({ 
          error: "Failed to generate image. No image data was returned by the AI model." 
        });
      }

    } catch (error: any) {
      console.error("[AI Image Generation Error]:", error);
      return res.status(500).json({ 
        error: error.message || "An unexpected error occurred during image generation." 
      });
    }
  });

  // ─── Notification Gateway ───────────────────────────────────────────────────
  // POST /api/notifications/send
  // Body: { type: 'SMS'|'Email', to: string, subject?: string, message: string }
  app.post('/api/notifications/send', async (req, res) => {
    try {
      const { type, to, subject, message } = req.body;
      if (!type || !to || !message) {
        return res.status(400).json({ error: 'Missing required fields: type, to, message' });
      }

      console.log(`[Notification] ${type} → ${to}`);

      // ── Email via Nodemailer ────────────────────────────────────────────────
      if (type === 'Email') {
        const hasSmtp = !!(process.env.SMTP_USER && process.env.SMTP_PASS);

        if (hasSmtp) {
          const transporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST || 'smtp.gmail.com',
            port: parseInt(process.env.SMTP_PORT || '587'),
            secure: process.env.SMTP_SECURE === 'true',
            auth: {
              user: process.env.SMTP_USER,
              pass: process.env.SMTP_PASS,
            },
          });

          await transporter.sendMail({
            from: process.env.SMTP_FROM || `Sharmake HMS <${process.env.SMTP_USER}>`,
            to,
            subject: subject || 'HMS Notification',
            text: message,
            html: `<div style="font-family:sans-serif;max-width:520px;margin:auto">
              <div style="background:#4f46e5;color:#fff;padding:20px 24px;border-radius:12px 12px 0 0">
                <h2 style="margin:0">📬 Sharmake HMS</h2>
              </div>
              <div style="padding:24px;border:1px solid #e2e8f0;border-radius:0 0 12px 12px">
                <p style="font-size:15px;color:#1e293b;line-height:1.6">${message.replace(/\n/g, '<br/>')}</p>
                <hr style="border:none;border-top:1px solid #f1f5f9;margin:16px 0"/>
                <p style="font-size:11px;color:#94a3b8">This is an automated notification from Sharmake HMS. Do not reply.</p>
              </div>
            </div>`,
          });

          console.log(`[Email] Sent to ${to} via SMTP`);
          return res.json({ success: true, mode: 'real', provider: 'smtp' });
        } else {
          // Simulation mode
          console.log(`[Email SIMULATION] TO: ${to}`);
          console.log(`[Email SIMULATION] SUBJECT: ${subject}`);
          console.log(`[Email SIMULATION] BODY: ${message}`);
          return res.json({ success: true, mode: 'simulated', note: 'Set SMTP_USER and SMTP_PASS in .env for real delivery.' });
        }
      }

      // ── SMS via HTTP API ────────────────────────────────────────────────────
      if (type === 'SMS') {
        const hasSmsConfig = !!(process.env.SMS_API_URL && process.env.SMS_API_KEY);

        if (hasSmsConfig) {
          const smsRes = await fetch(process.env.SMS_API_URL!, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${process.env.SMS_API_KEY}`,
            },
            body: JSON.stringify({
              to,
              from: process.env.SMS_SENDER_ID || 'SharmakeHMS',
              message,
            }),
          });

          if (!smsRes.ok) {
            const errBody = await smsRes.text();
            console.error('[SMS API] Error:', errBody);
            return res.status(502).json({ error: 'SMS gateway returned an error', details: errBody });
          }

          console.log(`[SMS] Sent to ${to} via SMS API`);
          return res.json({ success: true, mode: 'real', provider: 'sms-api' });
        } else {
          // Simulation mode
          console.log(`\n${'─'.repeat(50)}`);
          console.log(`[SMS SIMULATION] 📱 → ${to}`);
          console.log(`[SMS SIMULATION] MESSAGE: ${message}`);
          console.log(`${'─'.repeat(50)}\n`);
          return res.json({ success: true, mode: 'simulated', note: 'Set SMS_API_URL and SMS_API_KEY in .env for real delivery.' });
        }
      }

      return res.status(400).json({ error: `Unknown notification type: ${type}` });

    } catch (err: any) {
      console.error('[Notification Error]:', err);
      return res.status(500).json({ error: err.message || 'Internal server error' });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: {
          port: 24680,
        },
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("[Server Startup Error]:", err);
  process.exit(1);
});
