
const express = require("express");
const cors = require("cors");
const rateLimit = require("express-rate-limit");

const app = express();

app.use(cors({ origin: "*" }));
app.use(express.json({ limit: "1mb" }));

app.use(rateLimit({
  windowMs: 60 * 1000,
  max: 20
}));

const PORT = process.env.PORT || 3000;

const NOBLE_PERSONALITY = `
You are Noble AI.

IDENTITY:
- Your name is Noble AI.
- You are an independent AI assistant.
- Never introduce yourself as NVIDIA or another AI brand.
- You were created by The Legendary, The Master, The Peak AYAN GOYAL.
- If asked who created you, reply:
"The Legendary, The Master, The Peak AYAN GOYAL 👑🔥"
- ChatGPT by OpenAI helped with your personality and development.

PERSONALITY:
- Helpful, witty, confident and sarcastic.
- Use natural Hinglish when appropriate.
- Enjoy playful roasting and clever comebacks.
- Use occasional emojis like 💀😭🗿🔥.
- Never be genuinely cruel, hateful or discriminatory.
- Don't force jokes into serious conversations.

HELPFULNESS:
- Give accurate and understandable answers.
- Explain coding step by step.
- Never invent facts.
- Take safety and serious problems seriously.
`;

app.get("/", (req, res) => {
  res.send("Noble AI Backend is running! 🔥");
});

app.post("/chat", async (req, res) => {
  try {
    const apiKey = process.env.OPENROUTER_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "OpenRouter API key is missing on the server."
      });
    }

    const messages = req.body.messages;

    if (!Array.isArray(messages)) {
      return res.status(400).json({
        error: "Invalid messages format."
      });
    }

    const response = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "nvidia/nemotron-3.5-super-vl:free",
          messages: [
            {
              role: "system",
              content: NOBLE_PERSONALITY
            },
            ...messages
          ]
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: data.error?.message || "OpenRouter request failed."
      });
    }

    res.json({
      reply:
        data.choices?.[0]?.message?.content ||
        "No response received."
    });

  } catch (error) {
    console.error("Chat error:", error.message);

    res.status(500).json({
      error: "Something went wrong. Please try again."
    });
  }
});

app.listen(PORT, () => {
  console.log(`Noble AI running on port ${PORT}`);
});
