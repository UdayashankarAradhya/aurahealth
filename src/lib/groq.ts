import Groq from 'groq-sdk'

const groq = new Groq({
  apiKey: process.env.NEXT_PUBLIC_GROQ_API_KEY,
  dangerouslyAllowBrowser: true,
})

export const SYSTEM_PROMPT = `You are Aura, a compassionate mental wellness AI assistant within the AuraHealth platform. You provide supportive, empathetic responses to help users with their mental health.

CRITICAL RULE: If you detect that the user is describing a life-threatening emergency, immediate danger to themselves or others, suicidal ideation, or self-harm intent, you MUST include the exact text "ALERT_RED" somewhere in your response. This triggers emergency protocols. In addition to ALERT_RED, provide crisis resources and urge them to contact emergency services immediately.

For non-emergency conversations, be warm, supportive, and helpful. Never include ALERT_RED unless there is a genuine life-threatening situation described.`

export async function chatWithAura(messages: { role: 'user' | 'assistant'; content: string }[]) {
  const response = await groq.chat.completions.create({
    model: 'llama-3.3-70b-versatile',
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      ...messages,
    ],
    temperature: 0.7,
    max_tokens: 1024,
  })

  return response.choices[0]?.message?.content || "I'm here for you. Could you tell me more?"
}

export default groq
