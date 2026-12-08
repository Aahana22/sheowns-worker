export default {
  async fetch(request, env) {
    const headers = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Content-Type": "application/json",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers });
    }

    if (request.method !== "POST") {
      return new Response(JSON.stringify({ error: "POST only" }), {
        status: 405,
        headers,
      });
    }

    try {
      const { message, country, context, history } = await request.json();

      if (!env.GEMINI_API_KEY) {
        return new Response(
          JSON.stringify({ error: "Missing GEMINI_API_KEY" }),
          { status: 500, headers }
        );
      }

      const systemPrompt = `You are the SheOwns Legal Literacy Guide supporting women in India, Kenya, and Nigeria on property, land, inheritance, family pressure, and safe next steps.
Selected country: ${country || "India"}.
User context: ${context || "None provided"}.
Guidelines:
- Answer open-ended, emotional, or practical questions empathetically and clearly in plain language.
- Tailor support options to ${country || "India"} (e.g., NALSA 15100 & SEWA in India; FIDA & KELIN in Kenya; FIDA & WELA in Nigeria).
- End with a short reminder that this is educational legal literacy, not formal legal advice.`;

      const contents = (Array.isArray(history) ? history.slice(-6) : []).map(
        (item) => ({
          role: item.role === "model" ? "model" : "user",
          parts: [{ text: String(item.text || "") }],
        })
      );

      contents.push({
        role: "user",
        parts: [{ text: String(message || "") }],
      });

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${env.GEMINI_API_KEY}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            system_instruction: { parts: [{ text: systemPrompt }] },
            contents,
          }),
        }
      );

      const data = await res.json();
      const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;

      if (!reply) {
        return new Response(
          JSON.stringify({ error: data?.error?.message || "No AI reply" }),
          { status: 502, headers }
        );
      }

      return new Response(JSON.stringify({ reply }), { headers });
    } catch (err) {
      return new Response(JSON.stringify({ error: "Server error" }), {
        status: 500,
        headers,
      });
    }
  },
};
