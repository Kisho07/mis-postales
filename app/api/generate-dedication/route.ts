import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const idea = typeof body?.idea === 'string' ? body.idea.trim() : ''
    const tone = typeof body?.tone === 'string' ? body.tone : 'tierna'
    const senderName =
      typeof body?.senderName === 'string' ? body.senderName : 'Alguien especial'
    const recipientName =
      typeof body?.recipientName === 'string' ? body.recipientName : 'esa persona'

    if (!idea) {
      return NextResponse.json({ error: 'Escribe una idea primero' }, { status: 400 })
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim()
    if (!apiKey) {
      return NextResponse.json(
        { error: 'Falta GEMINI_API_KEY en el servidor' },
        { status: 500 }
      )
    }

    const prompt = [
      'Eres un redactor de postales digitales en español.',
      'Escribe UNA sola dedicatoria breve, natural y emotiva (máximo 300 caracteres, sin comillas ni Markdown).',
      `Remitente: ${senderName}`,
      `Destinatario: ${recipientName}`,
      `Tono: ${tone}`,
      `Idea del usuario: ${idea}`,
    ].join('\n')

    const res = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      }
    )

    const rawBody = await res.text()
    if (!res.ok) {
      console.error('Gemini HTTP error:', res.status, rawBody)
      return NextResponse.json(
        { error: `Gemini respondió ${res.status}: ${rawBody.slice(0, 200)}` },
        { status: 502 }
      )
    }

    const data = JSON.parse(rawBody)
    const text =
      data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim().slice(0, 350) || ''

    if (!text) {
      return NextResponse.json(
        { error: 'Gemini no devolvió texto' },
        { status: 502 }
      )
    }

    return NextResponse.json({ dedication: text })
  } catch (err) {
    console.error('Error en /api/generate-dedication:', err)
    const cause =
      err && typeof err === 'object' && 'cause' in err
        ? (err as { cause?: { code?: string; message?: string } }).cause
        : undefined
    const detail =
      cause?.code ||
      cause?.message ||
      (err instanceof Error ? err.message : 'Error desconocido')
    return NextResponse.json(
      { error: `Error interno: ${detail}` },
      { status: 500 }
    )
  }
}