export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed. Use POST." });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      error: "GEMINI_API_KEY is missing in Vercel Environment Variables."
    });
  }

  try {
    const { tool, prompt, language, rawData } = req.body || {};

    if (!prompt && !rawData) {
      return res.status(400).json({ error: "Prompt or rawData is required." });
    }

    let systemInstruction = "You are a precise, helpful developer tool engine.";
    let userMessage = "";

    if (tool === "scripter") {
      systemInstruction =
        "You are an expert software engineer. Write clean, runnable, complete code for the requested task in the requested programming language. Include comments and handle every part of the user's request. Return ONLY the code (no markdown ``` fences unless unavoidable).";
      userMessage = `Language: ${language || "Python"}\nTask: ${prompt}`;
    } else if (tool === "photo_to_csv") {
      systemInstruction =
        "You convert raw OCR text extracted from an image into clean, well-structured CSV rows. Properly quote fields containing commas or quotes. Return ONLY valid CSV text with no explanation.";
      userMessage = `Convert this OCR text into clean CSV:\n${rawData || prompt}`;
    } else if (tool === "json_assist") {
      systemInstruction =
        "You are a JSON & data formatting specialist. Follow the user's instruction on the provided data and return clean output.";
      userMessage = `Instruction: ${prompt}\nData:\n${rawData || ""}`;
    } else {
      userMessage = prompt || rawData;
    }

    const endpoint = `[https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=$](https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=$){encodeURIComponent(apiKey)}`;

    const geminiResponse = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: systemInstruction }]
        },
        contents: [
          {
            role: "user",
            parts: [{ text: userMessage }]
          }
        ]
      })
    });

    const data = await geminiResponse.json();

    if (!geminiResponse.ok) {
      return res.status(geminiResponse.status).json({
        error: data?.error?.message || "Gemini API request failed."
      });
    }

    let outputText =
      data?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || "")
        .join("")
        .trim() || "";

    // Agar AI ne ```python ... ``` laga diya ho toh clean kar do
    outputText = outputText.replace(/^```[a-zA-Z]*\n?/, "").replace(/\n?```$/, "").trim();

    return res.status(200).json({ output: outputText });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Internal server error." });
  }
}
