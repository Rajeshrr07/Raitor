import { NextRequest, NextResponse } from 'next/server'
import { GoogleGenerativeAI } from '@google/generative-ai'
import { createClient } from '@/utils/supabase/server'

// Gemini API integration
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '')

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { prompt, history, mode, chatId } = await req.json()

    if (!prompt) {
      return NextResponse.json({ error: 'Prompt is required' }, { status: 400 })
    }

    const modelParams: Record<string, string> = {
      general: 'You are a helpful and intelligent AI assistant. Be concise and friendly.',
      code: 'You are an expert Senior Full-Stack Engineer. You write clean, optimized, production-ready code with appropriate comments. If asked about best practices, provide detailed, accurate architectural advice.',
      resume: 'You are an expert Technical Recruiter and Career Coach. Analyze the user\'s resume details or questions and provide highly actionable feedback, formatting suggestions, and highlight improvements.'
    }

    const systemInstruction = modelParams[mode] || modelParams['general']

    // We use the text model with streaming capabilities
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.5-flash',
      systemInstruction: systemInstruction
    })

    const formattedHistory = history.map((msg: any) => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }]
    }))

    const chat = model.startChat({
      history: formattedHistory,
    })

    const result = await chat.sendMessageStream(prompt)

    // Set up a TransformStream to send the response chunks to the client
    const encoder = new TextEncoder()
    const stream = new ReadableStream({
      async start(controller) {
        let fullResponse = ''
        try {
          for await (const chunk of result.stream) {
            const chunkText = chunk.text()
            fullResponse += chunkText
            controller.enqueue(encoder.encode(chunkText))
          }

          // Save prompt + response to Supabase DB asynchronously
          if (chatId) {
            try {
              await supabase.from('messages').insert({
                chat_id: chatId,
                role: 'user',
                content: prompt
              })
              await supabase.from('messages').insert({
                chat_id: chatId,
                role: 'assistant',
                content: fullResponse
              })
            } catch (err) {
              console.error('Failed to save messages to DB:', err)
            }
          }
        } catch (e) {
          controller.error(e)
        } finally {
          controller.close()
        }
      }
    })

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
      }
    })

  } catch (error: any) {
    console.error('AI Error:', error)
    return NextResponse.json({ error: error.message || 'Error processing request' }, { status: 500 })
  }
}
