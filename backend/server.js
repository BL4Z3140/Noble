const express = require("express");
const cors = require("cors");
const rateLimit = require("express-rate-limit");
const multer = require("multer");
const pdfParse = require("pdf-parse");

const app = express();

app.use(cors({ origin: "*" }));
app.use(express.json({ limit: "1mb" }));

app.use(rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  message: {
    error: "Too many requests. Please wait a moment."
  }
}));

const PORT = process.env.PORT || 3000;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 8 * 1024 * 1024,
    files: 5
  },
  fileFilter: (req, file, callback) => {
    const allowed = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/pdf",
      "text/plain"
    ];

    if (!allowed.includes(file.mimetype)) {
      return callback(
        new Error("Only JPG, PNG, WEBP, PDF and TXT files are supported.")
      );
    }

    callback(null, true);
  }
});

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
- When users attach files or images, inspect their contents and answer questions about them.
`;

app.get("/", (req, res) => {
  res.send("Noble AI Backend is running! 🔥");
});

app.post("/chat", upload.array("files", 5), async (req, res) => {
  try {
    const apiKey = process.env.OPENROUTER_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "OpenRouter API key is missing on the server."
      });
    }

    let messages;

    try {
      messages = JSON.parse(req.body.messages || "[]");
    } catch {
      return res.status(400).json({
        error: "Invalid messages format."
      });
    }

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        error: "Please send a message."
      });
    }

    const safeMessages = messages
      .filter(message =>
        message &&
        ["user", "assistant"].includes(message.role) &&
        typeof message.content === "string"
      )
      .slice(-30)
      .map(message => ({
        role: message.role,
        content: message.content.slice(0, 20000)
      }));

    const lastMessage = safeMessages[safeMessages.length - 1];

    if (!lastMessage || lastMessage.role !== "user") {
      return res.status(400).json({
        error: "The latest message must be from the user."
      });
    }

    const files = req.files || [];
    const contentParts = [];
    let extraText = "";

    for (const file of files) {
      if (file.mimetype === "application/pdf") {
        const pdf = await pdfParse(file.buffer);

        extraText +=
          `\n\n[PDF: ${file.originalname}]\n` +
          pdf.text.slice(0, 30000);

      } else if (file.mimetype === "text/plain") {
        extraText +=
          `\n\n[Text file: ${file.originalname}]\n` +
          file.buffer.toString("utf8").slice(0, 20000);

      } else if (file.mimetype.startsWith("image/")) {
        const base64 = file.buffer.toString("base64");

        contentParts.push({
          type: "image_url",
          image_url: {
            url: `data:${file.mimetype};base64,${base64}`
          }
        });
      }
    }

    const userText =
      lastMessage.content +
      (extraText
        ? "\n\nPlease analyze the following attached file content:\n" + extraText
        : "");

    if (contentParts.length > 0) {
      lastMessage.content = [
        {
          type: "text",
          text: userText
        },
        ...contentParts
      ];
    } else {
      lastMessage.content = userText;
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
            ...safeMessages
          ]
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("OpenRouter error:", data.error?.message);

      return res.status(response.status).json({
        error: data.error?.message || "OpenRouter request failed."
      });
    }

    const reply =
      data.choices?.[0]?.message?.content;

    res.json({
      reply:
        typeof reply === "string"
          ? reply
          : "No response received."
    });

  } catch (error) {
    console.error("Chat error:", error.message);

    res.status(500).json({
      error: error.message || "Something went wrong. Please try again."
    });
  }
});

// Upload and processing errors
app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    return res.status(400).json({
      error: error.code === "LIMIT_FILE_SIZE"
        ? "Each file must be 8 MB or smaller."
        : "Too many files or invalid upload."
    });
  }

  if (error) {
    return res.status(400).json({
      error: error.message || "File upload failed."
    });
  }

  next();
});

app.listen(PORT, () => {
  console.log(`Noble AI running on port ${PORT}`);
});
