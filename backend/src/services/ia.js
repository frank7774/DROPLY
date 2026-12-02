// Cliente de IA compatible con la API de OpenAI. Proveedores con capa GRATUITA: Gemini (Google AI Studio), Groq u Ollama (local).
import { config } from '../config/index.js';
const PRESETS = {
  gemini: { url: 'https://generativelanguage.googleapis.com/v1beta/openai', modelo: 'gemini-2.5-flash' },
  groq: { url: 'https://api.groq.com/openai/v1', modelo: 'llama-3.3-70b-versatile' },
  ollama: { url: 'http://localhost:11434/v1', modelo: 'llama3.2' },
};
export const iaActiva = () => config.ia.proveedor === 'ollama' || !!config.ia.apiKey;
export const iaInfo = () => ({ activa: iaActiva(), proveedor: config.ia.proveedor, modelo: config.ia.modelo || PRESETS[config.ia.proveedor]?.modelo || '' });
export async function chat(mensajes, { max = 400, temperatura = 0.3 } = {}) {
  const pre = PRESETS[config.ia.proveedor] || PRESETS.gemini; const base = (config.ia.url || pre.url).replace(/\/$/, '');
  const r = await fetch(`${base}/chat/completions`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...(config.ia.apiKey && { Authorization: `Bearer ${config.ia.apiKey}` }) },
    body: JSON.stringify({ model: config.ia.modelo || pre.modelo, messages: mensajes, max_tokens: max, temperature: temperatura }), signal: AbortSignal.timeout(25000),
  });
  if (!r.ok) throw new Error(`La IA respondió ${r.status}`);
  const t = (await r.json())?.choices?.[0]?.message?.content?.trim(); if (!t) throw new Error('La IA no devolvió texto');
  return t;
}
