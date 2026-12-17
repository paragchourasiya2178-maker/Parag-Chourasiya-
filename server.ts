import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

  app.use(express.json({ limit: '10mb' }));

  // Initialize Gemini API lazily on server
  let aiClient: GoogleGenAI | null = null;
  function getAiClient() {
    if (!aiClient && process.env.GEMINI_API_KEY) {
      aiClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    }
    return aiClient;
  }

  // API Routes
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', app: 'MICRO CROP SCIENCE', version: '1.0' });
  });

  // AI Seasonal Crop & Pesticide Advisor API
  app.post('/api/gemini-crop-advisor', async (req, res) => {
    try {
      const { cropName, season, symptomsOrTarget, district } = req.body;
      const ai = getAiClient();

      if (!ai) {
        return res.status(503).json({ 
          error: 'Gemini API key missing on server',
          useFallback: true 
        });
      }

      const prompt = `
You are an expert Chief Agronomist and Plant Protection Specialist for MICRO CROP SCIENCE (Agricultural Inputs & Crop Health Care Manufacturer).
A distributor/farmer is requesting a seasonal pest & fertilizer recommendation with the following details:
- Crop Name: ${cropName || 'General Crop'}
- Season / Stage: ${season || 'Current Season'}
- Pest / Symptoms / Need: ${symptomsOrTarget || 'General Health Booster'}
- Region / District: ${district || 'Gujarat / Maharashtra'}

Respond ONLY with a JSON object containing:
{
  "recommendation": "Short clear summary of diagnosis and treatment plan",
  "recommendedProducts": ["List of product names like Micro Crop Humic Gold Power, CropGuard Chlorpyrifos 50% EC, TriGuard Hexaconazole 5% EC, NitroPlus Bio NPK Consortium, MicroChelate Zinc Sulphate 33%"],
  "dosageInstructions": "Exact recommended dosage per acre and litres of water",
  "safetyPrecautions": ["List of 2-3 vital spray safety precautions"],
  "preventiveTips": "Key cultural practice to prevent recurrence"
}
Do not wrap in markdown block. Return clean JSON only.
`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt
      });

      const text = response.text || '';
      const cleanJson = text.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleanJson);
      return res.json(parsed);
    } catch (error) {
      console.error('Error in /api/gemini-crop-advisor:', error);
      return res.status(500).json({ error: 'Failed to generate advice', useFallback: true });
    }
  });

  // Server Sync endpoint for backup
  app.post('/api/sync', (req, res) => {
    const { action, payload } = req.body;
    console.log(`[SERVER SYNC] Received ${action} with payload size:`, JSON.stringify(payload).length);
    res.json({
      status: 'success',
      syncedAt: new Date().toISOString(),
      message: `Server synchronized action: ${action}`
    });
  });

  // Vite development middleware or static production serving
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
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
    console.log(`MICRO CROP SCIENCE Server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
