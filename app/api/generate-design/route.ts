import { NextResponse } from 'next/server'

const ALLOWED_COLORS = ['#fef3c7', '#ffe4e6', '#e0f2fe', '#dcfce7', '#f3e8ff']
const ALLOWED_FONTS = ['font-serif', 'font-sans', 'font-mono']

export async function POST(request: Request) {
  try {
    const { idea, tone, senderName, recipientName, templates = [] } = await request.json()

    if (!idea || typeof idea !== 'string' || !idea.trim()) {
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
      'Devuelve ÚNICAMENTE un JSON válido con esta estructura:',
      '{"template_id":"string|null","theme_color":"#fef3c7","font_style":"font-serif","message":"string"}',
      `Colores permitidos: ${ALLOWED_COLORS.join(', ')}`,
      `Fuentes permitidas: ${ALLOWED_FONTS.join(', ')}`,
      `Portadas disponibles: ${JSON.stringify(templateList)}`,
      `Remitente: ${senderName || 'Alguien especial'}`,
      `Destinatario: ${recipientName || 'esa persona'}`,
      `Tono: ${tone || 'tierna'}`,
      `Idea: ${idea.trim()}`,
      'Regla: message máximo 300 caracteres, sin comillas envolventes ni saltos de línea literales.',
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
          generationConfig: {
            responseMimeType: 'application/json',
          },
        }),
      }
    )

    const rawBody = await res.text()
    if (!res.ok) {
      console.error('Gemini design HTTP error:', res.status, rawBody)
      return NextResponse.json(
        { error: `Gemini ${res.status}: ${rawBody.slice(0, 200)}` },
        { status: 502 }
      )
    }

    const data = JSON.parse(rawBody)
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || ''

    let parsed: {
      template_id?: string | null
      theme_color?: string
      font_style?: string
      message?: string
    } = {}

    try {
      const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim()
      const jsonMatch = cleaned.match(/\{[\s\S]*\}/)
      parsed = JSON.parse(jsonMatch ? jsonMatch[0] : cleaned)
    } catch (parseErr) {
      console.error('Error parseando JSON de Gemini:', rawText, parseErr)
      parsed = { message: rawText.slice(0, 300) }
    }

    const safeColor =
      parsed.theme_color && ALLOWED_COLORS.includes(parsed.theme_color)
        ? parsed.theme_color
        : '#fef3c7'
    const safeFont =
      parsed.font_style && ALLOWED_FONTS.includes(parsed.font_style)
        ? parsed.font_style
        : 'font-serif'
    const safeTemplateId = templateList.some((t) => t.id === parsed.template_id)
      ? parsed.template_id ?? null
      : null
    const safeMessage =
      typeof parsed.message === 'string' ? parsed.message.trim().slice(0, 350) : ''

    return NextResponse.json({
      template_id: safeTemplateId,
      theme_color: safeColor,
      font_style: safeFont,
      message: safeMessage,
    })
  } catch (err) {
    console.error('Error en /api/generate-design:', err)
    const detail = err instanceof Error ? err.message : 'Error desconocido'
    return NextResponse.json({ error: `Error al generar diseño: ${detail}` }, { status: 500 })
  }
}