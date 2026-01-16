console.log("SCRIPT.JS LOADED - VERSION 2026-DEBUG");

async function analyze() {
  const text = document.getElementById("textInput").value;

  console.log("TEXT INPUT:", text);

  try {
    const res = await fetch("/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text })
    });

    console.log("HTTP STATUS:", res.status);

    const data = await res.json();
    console.log("RESPONSE FROM BACKEND:", data);

    const resultBox = document.getElementById("result");
    resultBox.classList.remove("hidden");

    const classificationEl = document.getElementById("classification");
    const probabilityEl = document.getElementById("probability");
    const confidenceEl = document.getElementById("confidence");
    const barEl = document.getElementById("bar");

    // RESET UI
    classificationEl.innerText = "";
    probabilityEl.innerText = "";
    confidenceEl.innerText = "";
    barEl.style.width = "0%";
    barEl.style.backgroundColor = "#6b7280";

    // HANDLE INVALID / INSUFFICIENT
    if (data.ai_probability === null) {
      classificationEl.innerText = data.classification || "Invalid";
      probabilityEl.innerText = data.note || "";
      return;
    }

    const score = Number(data.ai_probability);

    // SAFETY CHECK
    if (isNaN(score)) {
      classificationEl.innerText = "Error";
      probabilityEl.innerText = "Invalid score from backend";
      console.error("INVALID SCORE:", data.ai_probability);
      return;
    }

    // CONFIDENCE DERIVED FROM SCORE (FRONTEND LOGIC)
    let confidence = "Low";
    let barColor = "#22c55e";

    if (score > 40 && score <= 70) {
      confidence = "Medium";
      barColor = "#facc15";
    } else if (score > 70) {
      confidence = "High";
      barColor = "#ef4444";
    }

    classificationEl.innerText =
      data.classification || "Unknown";

    probabilityEl.innerText =
      `AI Probability: ${score}%`;

    confidenceEl.innerText =
      `Confidence: ${confidence}`;

    barEl.style.width = `${score}%`;
    barEl.style.backgroundColor = barColor;

    console.log("UI UPDATED WITH SCORE:", score);

  } catch (err) {
    alert("Server error. Check console.");
    console.error("FRONTEND ERROR:", err);
  }
}
