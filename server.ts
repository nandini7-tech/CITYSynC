import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Helper to initialize Gemini Client lazily
let aiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error('GEMINI_API_KEY environment variable is required');
    }
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

// AI Copilot Chat Endpoint
app.post('/api/gemini/copilot', async (req, res) => {
  try {
    const { message, history } = req.body;
    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }

    const ai = getGeminiClient();
    const chatHistory = history || [];

    // Format history into contents structure
    const contents = chatHistory.map((msg: any) => ({
      role: msg.sender === 'user' ? 'user' : 'model',
      parts: [{ text: msg.text }]
    }));

    // Add current message
    contents.push({
      role: 'user',
      parts: [{ text: message }]
    });

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: contents,
      config: {
        systemInstruction: `You are the AI Copilot for "Community Hero", a hyperlocal civic problem-solving platform. 
        Your goal is to help citizens like Nandini identify, report, track, and solve local problems (e.g., potholes, streetlights, garbage overflow, water leakages).
        Keep your answers concise, practical, human-focused, and highly encouraging. 
        Avoid technical jargon. Provide concrete suggestions about which local municipal body handles what (e.g., BBMP handles roads and waste in Bengaluru, BWSSB handles water leakage).
        Always maintain an authentic, warm, and community-driven tone. Be helpful and action-oriented!`
      }
    });

    res.json({ text: response.text });
  } catch (error: any) {
    console.error('Copilot Error:', error);
    res.status(500).json({ error: error.message || 'An error occurred during Copilot generation' });
  }
});

// AI Auto-Categorize and Issue Extractor Endpoint
app.post('/api/gemini/categorize', async (req, res) => {
  try {
    const { text, location } = req.body;
    if (!text) {
      return res.status(400).json({ error: 'Description text is required' });
    }

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: `Analyze the following user description of a community issue: "${text}". 
      Location details context (if any): "${location || ''}".`,
      config: {
        systemInstruction: `Extract the details of a community issue description. 
        You must categorize the issue into one of these strict categories: Pothole, Streetlight, Water Leakage, Garbage, or Others.
        Assign a confidence level (percentage, e.g. 95).
        Suggest a short, highly professional, human-style title for the report (e.g., "Pothole on 5th Main Street", "Clogged Drainage", "Damaged Streetlight").
        Assess the severity as 'Low', 'Medium', or 'High'.`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            category: {
              type: Type.STRING,
              description: "Must be exactly one of: 'Pothole', 'Streetlight', 'Water Leakage', 'Garbage', 'Others'"
            },
            title: {
              type: Type.STRING,
              description: "A short professional title for the issue report"
            },
            severity: {
              type: Type.STRING,
              description: "Must be 'Low', 'Medium', or 'High'"
            },
            confidence: {
              type: Type.NUMBER,
              description: "Confidence rating of detection from 0 to 100"
            },
            assignedTo: {
              type: Type.STRING,
              description: "Suggested government department responsible (e.g. 'BBMP - Road Maintenance', 'BWSSB - Water Division')"
            }
          },
          required: ['category', 'title', 'severity', 'confidence', 'assignedTo']
        }
      }
    });

    const result = JSON.parse(response.text || '{}');
    res.json(result);
  } catch (error: any) {
    console.error('Categorize Error:', error);
    res.status(500).json({ error: error.message || 'An error occurred during AI categorization' });
  }
});

// Setup Vite Dev server or Serve production assets
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
