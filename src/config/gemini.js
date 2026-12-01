const { GoogleGenAI } = require('@google/genai');

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
    throw new Error('Falta configurar GEMINI_API_KEY');
}

const gemini = new GoogleGenAI({ apiKey });

module.exports = gemini;