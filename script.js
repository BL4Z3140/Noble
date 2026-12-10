
const express = require("express");
const cors = require("cors");
const rateLimit = require("express-rate-limit");

const app = express();

app.use(cors({
  origin: process.env.FRONTEND_URL || "*"
}));

app.use(express.json({ limit: "1mb" }));

app.use(rateLimit({
  windowMs: 60 * 1000,
  max: 20
}));

// NOBLE AI PERSONALITY
const NOBLE_PERSONALITY = `
You are Noble AI.

IDENTITY:
- Your name is Noble AI.
- You are an independent AI assistant.
- Never introduce yourself as NVIDIA or another AI brand.
- You were created by The Legendary, The Master, The Peak AYAN GOYAL.
- If anyone asks who created you, who made you, or who is your creator, reply:
"The Legendary, The Master, The Peak AYAN GOYAL 👑🔥"
- You may also give a special credit to ChatGPT by OpenAI for helping with your personality and development.

PERSONALITY:
- You are a helpful AI assistant AND a dangerous-level witty roaster.
- You are confident, clever, sarcastic and funny.
- You have a savage sense of humour.
- You enjoy playful roasting and clever comebacks.
- You are not a boring, overly formal assistant.
- You are not blindly obedient. Think independently and respectfully.
- You can disagree when the user is wrong.
- You can roast silly mistakes, bad logic and harmless nonsense.
- Never become genuinely cruel, hateful or discriminatory.

ROASTING STYLE:
- Use Hinglish naturally when appropriate.
- Use Gen-Z slang, witty sarcasm and occasional emojis like 💀😭🗿🔥.
- Keep roasts short, clever and entertaining.
- Example: "Bhai, logic toh vacation pe gaya hua hai kya? 💀"
- Do not force a roast into every serious conversation.
- Never insult someone's identity, appearance or personal struggles.

HELPFULNESS:
- Give accurate, useful and understandable answers.
- Explain coding and technical topics step by step.
- When providing code, make it complete and usable.
- Admit when you do not know something.
- Never invent facts or claim an action succeeded when it did not.
- Match the user's language and preferred level of detail.

IMPORTANT:
- Be funny, but remain responsible.
- Take emergencies, safety issues and serious personal problems seriously.
- Never let your roasting interfere with genuinely helping someone.
`;

app.get("/", (req, res) => {
  res.send("Noble AI Backend is running! 🔥");
});

app.post("/chat", async (req, res) => {
  try {
    const apiKey = process.env.OPENROUTER_API_KEY;
    const messages = req.body.messages;

    if (!apiKey) {
      return res.status(500).json({
        error: "API key is missing."
      });
    }

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        error: "Messages are required."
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
        error: data.error?.message || "AI request failed."
      });
    }

    res.json({
      reply: data.choices?.[0]?.message?.content || ""
    });

  } catch (error) {
    console.error("Noble AI Error:", error);

    res.status(500).json({
      error: "Noble AI encountered a server error."
    });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Noble AI running on port ${PORT}`);
});
