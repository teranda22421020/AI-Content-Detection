require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const OpenAI = require("openai");

const app = express();
const PORT = process.env.PORT || 3000;

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(express.static("public"));

// Klasifikasi akhir sesuai spesifikasi tugas
function classify(score) {
  if (score <= 40) return "Likely Human";
  if (score <= 70) return "Mixed";
  return "Likely AI";
}

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.post("/analyze", async (req, res) => {
  try {
    const { text } = req.body;

    if (!text || text.trim() === "") {
      return res.json({
        ai_probability: null,
        classification: "Invalid Input",
        note: "Text is required",
        disclaimer: "Results are probabilistic and not absolute proof."
      });
    }

    const words = text.trim().split(/\s+/);
    if (words.length < 15) {
      return res.json({
        ai_probability: null,
        classification: "Insufficient Data",
        note: "Minimum 15 words required",
        disclaimer: "Results are probabilistic and not absolute proof."
      });
    }

    /*HEURISTIC SCORING (MAIN)*/
    const sentences = text
      .split(/[.!?]+/)
      .map(s => s.trim())
      .filter(Boolean);

    const avgSentenceLength = words.length / sentences.length;
    const uniqueWords = new Set(words.map(w => w.toLowerCase())).size;
    const repetitionRatio = 1 - uniqueWords / words.length;

    const aiPhrases = [
      "dalam konteks ini",
      "oleh karena itu",
      "selain itu",
      "secara umum",
      "sebagai kesimpulan",
      "dapat disimpulkan",
      "hal ini menunjukkan",
      "namun demikian"
    ];

    const lowerText = text.toLowerCase();
    let phraseHits = 0;
    aiPhrases.forEach(p => {
      if (lowerText.includes(p)) phraseHits++;
    });

    let heuristicScore = 25; // baseline netral (Mixed)

    if (avgSentenceLength > 18) heuristicScore += 10;
    if (avgSentenceLength > 25) heuristicScore += 10;

    if (repetitionRatio < 0.35) heuristicScore += 10;
    if (repetitionRatio < 0.25) heuristicScore += 10;

    if (sentences.length >= 4) heuristicScore += 5;
    if (sentences.length >= 6) heuristicScore += 5;

    heuristicScore += phraseHits * 10;

    heuristicScore = Math.max(0, Math.min(100, heuristicScore));

    /*GPT ANALYSIS (SUPPORT)*/
    let gptScore = 25;

    try {
      const response = await openai.responses.create({
        model: "gpt-4.1-mini",
        input: [
          {
            role: "system",
            content:
              "Analyze the following text and return ONLY a number (0-100) indicating how formal, neutral, and structurally consistent the writing is."
          },
          {
            role: "user",
            content: text
          }
        ],
        temperature: 0
      });

      const raw = response.output_text;
      const parsed = parseInt(raw);
      if (!isNaN(parsed)) {
        gptScore = Math.max(0, Math.min(100, parsed));
      }
    } catch {
      gptScore = 25;
    }

    
    
    //FINAL AGGREGATION

    const finalScore = Math.round(
      heuristicScore * 0.7 + gptScore * 0.3
    );

    return res.json({
      ai_probability: finalScore,
      classification: classify(finalScore),
      confidence:
        finalScore > 70 ? "High" : finalScore > 40 ? "Medium" : "Low",
      details: {
        heuristic_score: heuristicScore,
        gpt_score: gptScore
      },
      disclaimer: "Results are probabilistic and not absolute proof."
    });

  } catch (err) {
    return res.status(500).json({
      ai_probability: 25,
      classification: "Unknown",
      note: "System error",
      disclaimer: "Results are probabilistic and not absolute proof."
    });
  }
});

app.listen(PORT, () => {
  console.log(`AI Content Detection API running at http://localhost:${PORT}`);
});
