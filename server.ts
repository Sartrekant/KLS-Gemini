import express from "express";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import path from "path";

// Mock Database for Visual Rules (Simulating MCP / Database lookup)
const VISUAL_RULES_DB: Record<string, { reference: string, instructions: string[] }> = {
  "vådrumsmembran": {
    reference: "SBi 252 / KLS Tjekliste 4",
    instructions: [
      "Kig efter farveforskel der indikerer manglende primer.",
      "Tjek om membranen dækker hjørner og rørgennemføringer fuldstændigt.",
      "Vurder om lagtykkelsen syner ensartet."
    ]
  },
  "dampspærre": {
    reference: "BYG-ERFA (21) 19 12 29",
    instructions: [
      "Tjek at tapede samlinger er glatte uden folder eller 'fiskeøjne'.",
      "Kontroller at der er brugt korrekt folieklæber ved tilslutning til murværk.",
      "Se efter utilsigtede huller eller rifter i folien."
    ]
  },
  "fuge": {
    reference: "Tolerancer i Byggeriet",
    instructions: [
      "Vurder om revner i overfladen syner bredere end 0.2mm.",
      "Tjek om fugen har slip til hæftefladerne.",
      "Kontroller om fugen er jævn og uden lufthuller."
    ]
  },
  "armeringsjern": {
    reference: "DS/EN 1992-1-1 (Eurocode 2)",
    instructions: [
      "Vurder om dæklaget syner tilstrækkeligt (min. 30mm afhængig af miljøklasse).",
      "Tjek om der er synlig rust eller urenheder på armeringen.",
      "Kontroller om bindetråd er klippet og bøjet indad."
    ]
  }
};

function getVisualRules(tag: string) {
  const normalizedTag = tag.toLowerCase();
  for (const key in VISUAL_RULES_DB) {
    if (normalizedTag.includes(key)) {
      return VISUAL_RULES_DB[key];
    }
  }
  return null;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '50mb' }));

  // API routes FIRST
  app.post("/api/insurance-export", async (req, res) => {
    try {
      const { logs, complianceScores } = req.body;
      
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      
      const prompt = {
        text: `Du er en objektiv forsikrings-auditor. Lav et "Executive Summary" baseret på følgende audit logs og compliance scores.
        
VIGTIGT: Du må IKKE opfinde data. Hvis der er fejl eller mangler i loggen, SKAL de fremgå tydeligt. Du må ikke "pynte" på resultatet for at give en bedre risikoprofil.

Data:
Logs: ${JSON.stringify(logs)}
Scores: ${JSON.stringify(complianceScores)}

Returner et JSON objekt:
{
  "summary": "Overordnet resumé...",
  "riskProfile": "Lav/Mellem/Høj",
  "identifiedIssues": ["fejl 1", "fejl 2"] // Tom liste hvis ingen fejl
}`
      };

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: { parts: [prompt] },
        config: {
          responseMimeType: "application/json",
        }
      });

      const resultText = response.text;
      if (!resultText) throw new Error("No text in response");

      res.json(JSON.parse(resultText));
    } catch (error) {
      console.error("Error generating insurance export:", error);
      res.status(500).json({ error: "Failed to generate export" });
    }
  });

  app.post("/api/analyze-receipt", async (req, res) => {
    try {
      const { imageBase64 } = req.body;
      
      if (!imageBase64) {
        return res.status(400).json({ error: "No image provided" });
      }

      let mimeType = "image/jpeg";
      let data = imageBase64;
      
      const matches = imageBase64.match(/^data:(.+);base64,(.+)$/);
      if (matches && matches.length === 3) {
        mimeType = matches[1];
        data = matches[2];
      }

      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      
      const imagePart = {
        inlineData: {
          mimeType: mimeType,
          data: data,
        },
      };

      const prompt = {
        text: `Du er en AI-assistent for byggebranchen, der udtrækker data fra kvitteringer (diesel, el, affald) til BR18 CO2-regnskab.
Analyser billedet og udtræk:
1. Kategori (category): 'transport_a4' (diesel/benzin), 'energy_a5' (el/strøm), eller 'waste_a5' (affald).
2. Mængde (amount): Tallet.
3. Enhed (unit): 'liter', 'kWh', eller 'kg'.

Returner KUN et JSON objekt med følgende struktur:
{
  "category": "transport_a4",
  "amount": 100.5,
  "unit": "liter"
}`
      };

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: { parts: [imagePart, prompt] },
        config: {
          responseMimeType: "application/json",
        }
      });

      const resultText = response.text;
      if (!resultText) {
        throw new Error("No text in response");
      }

      const extractedData = JSON.parse(resultText);
      
      // BR18 Bilag 2 Mock Factors
      const factors: Record<string, number> = {
        'liter': 2.65, // Diesel
        'kWh': 0.15,   // El
        'kg': 0.05     // Affald
      };

      const co2e_factor = factors[extractedData.unit] || 0;
      const calculated_co2e = extractedData.amount * co2e_factor;

      res.json({
        ...extractedData,
        co2e_factor,
        calculated_co2e
      });

    } catch (error) {
      console.error("Error analyzing receipt:", error);
      res.status(500).json({ error: "Failed to analyze receipt" });
    }
  });

  app.post("/api/analyze-image", async (req, res) => {
    try {
      const { imageBase64 } = req.body;
      
      if (!imageBase64) {
        return res.status(400).json({ error: "No image provided" });
      }

      let mimeType = "image/jpeg";
      let data = imageBase64;
      
      // Parse data URL if present
      const matches = imageBase64.match(/^data:(.+);base64,(.+)$/);
      if (matches && matches.length === 3) {
        mimeType = matches[1];
        data = matches[2];
      }

      // Initialize Gemini API
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      
      const imagePart = {
        inlineData: {
          mimeType: mimeType,
          data: data,
        },
      };

      // --- STEP 1: Auto-Classification (Tagging) ---
      const tagPrompt = {
        text: `Analyser dette billede fra en byggeplads. Hvilken bygningsdel eller materiale er det primære motiv? 
Svar KUN med et kort tag, fx 'Vådrumsmembran', 'Dampspærre', 'Fuge', 'Armeringsjern', 'Murværk'.`
      };

      const tagResponse = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: { parts: [imagePart, tagPrompt] }
      });

      const tag = tagResponse.text?.trim() || "Ukendt bygningsdel";

      // --- STEP 2: Fetch Rules (Agentic Workflow) ---
      const rules = getVisualRules(tag);

      // --- STEP 3: Targeted Inspection ---
      let inspectionPromptText = "";
      if (rules) {
        inspectionPromptText = `Du er en ekspert i byggekvalitet. Inspicer billedet af '${tag}' ud fra følgende specifikke instruktioner fra vores vidensbase:
${rules.instructions.map(i => '- ' + i).join('\n')}

Returner et JSON objekt med:
- tag: "${tag}"
- hasDefect: boolean (sand hvis du finder en fejl ud fra instruktionerne)
- defectDescription: string (beskriv fejlen detaljeret. HVIS der er en fejl, SKAL du starte beskrivelsen med "Potentiel fejl:" og afslutte med referencen "Ref: ${rules.reference}")
- confidence: number (0-100)`;
      } else {
        inspectionPromptText = `Du er en ekspert i byggekvalitet. Inspicer billedet af '${tag}'.
Vurder om der er nogen åbenlyse defekter eller mangler i forhold til generel dansk standard.
Returner et JSON objekt med:
- tag: "${tag}"
- hasDefect: boolean
- defectDescription: string (beskriv fejlen, eller tom streng hvis ingen defekt)
- confidence: number (0-100)`;
      }

      const inspectionResponse = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: { parts: [imagePart, { text: inspectionPromptText }] },
        config: {
          responseMimeType: "application/json",
        }
      });

      const resultText = inspectionResponse.text;
      if (!resultText) {
        throw new Error("No text in response");
      }

      const result = JSON.parse(resultText);
      
      // Ensure reference is included if rules were applied and defect found
      if (rules && result.hasDefect && !result.defectDescription.includes(rules.reference)) {
        result.defectDescription += ` (Ref: ${rules.reference})`;
      }

      res.json(result);

    } catch (error) {
      console.error("Error analyzing image:", error);
      res.status(500).json({ error: "Failed to analyze image" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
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
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
