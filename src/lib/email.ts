export async function sendVerificationEmail(email: string, code: string) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.VERSETONE_MAIL_FROM;
  if (!apiKey || !from) return false;

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject: "Versetone doğrulama kodu",
        html: `
          <div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#e5e7eb;background:#151821;border-radius:16px">
            <h2 style="color:#a5b4fc">Versetone hesabı doğrulama</h2>
            <p>Doğrulama kodun:</p>
            <div style="font-size:32px;font-weight:700;letter-spacing:8px;color:#fff">${code}</div>
            <p style="color:#9ca3af">Bu kod 10 dakika boyunca geçerlidir.</p>
          </div>
        `,
      }),
    });
    return response.ok;
  } catch (error) {
    console.error("Doğrulama e-postası gönderilemedi.", error);
    return false;
  }
}
