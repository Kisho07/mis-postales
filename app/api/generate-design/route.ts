import { NextResponse } from 'next/server'

const ALLOWED_COLORS = ['#fef3c7', '#ffe4e6', '#e0f2fe', '#dcfce7', '#f3e8ff']
const ALLOWED_FONTS = ['font-serif', 'font-sans', 'font-mono']

export async function POST(request: Request) {
  try {
    const { idea, tone, senderName, recipientName, templates = [] } = await request.json()

    if (!idea || typeof idea !== 'string') {
      return NextResponse.json({ error: 'Escribe una idea primero' }, { status: 400 })
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim()
    if (!apiKey) {
      return NextResponse.json({ error: 'Falta GEMINI_API_KEY' }, { status: 500 })
    }

    const templateList = Array.isArray(templates)
      ? templates.map((t: { id: string; name: string; category?: string }) => ({
          id: t.id,
          name: t.name,
          category: t.category || '',
        }))
      : []

    const prompt = [
      'Eres director de arte de postales digitales.',
      'Devuelve ÚNICAMENTE un JSON válido (sin Markdown ni bloques ```) con esta estructura:',
      '{"template_id":"string|null","theme_color":"#fef3c7","font_style":"font-serif","message":"string"}',
      `Colores permitidos: ${ALLOWED_COLORS.join(', ')}`,
      `Fuentes permitidas: ${ALLOWED_FONTS.join(', ')}`,
      `Portadas disponibles: ${JSON.stringify(templateList)}`,
      `Remitente: ${senderName || 'Alguien especial'}`,
      `Destinatario: ${recipientName || 'esa persona'}`,
      `Tono: ${tone || 'tierna'}`,
      `Idea: ${idea.trim()}`,
      'Regla: message máximo 300 caracteres, sin comillas envolventes.',
    ].join('\n')

    const res = await fetch(
      '[https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent](https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent)',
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

    if (!res.ok) {
      const errText = await res.text()
      return NextResponse.json({ error: `Gemini ${res.status}: ${errText}` }, { status: 502 })
    }

    const data = await res.json()
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || ''
    const jsonMatch = rawText.match(/\{[\s\S]*\}/)
    const parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : {}

    const safeColor = ALLOWED_COLORS.includes(parsed.theme_color)
      ? parsed.theme_color
      : '#fef3c7'
    const safeFont = ALLOWED_FONTS.includes(parsed.font_style)
      ? parsed.font_style
      : 'font-serif'
    const safeTemplateId = templateList.some((t) => t.id === parsed.template_id)
      ? parsed.template_id
      : null
    const safeMessage =
      typeof parsed.message === 'string' ? parsed.message.trim().slice(0, 350) : ''

    return NextResponse.json({
      template_id: safeTemplateId,
      theme_color: safeColor,
      font_style: safeFont,
      message: safeMessage,
    })
  } catch {
    return NextResponse.json({ error: 'Error al generar diseño' }, { status: 500 })
  }
}