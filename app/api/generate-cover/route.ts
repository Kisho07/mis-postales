import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function POST(request: Request) {
  try {
    const { idea, tone, senderName, recipientName } = await request.json()

    if (!idea || typeof idea !== 'string' || !idea.trim()) {
      return NextResponse.json({ error: 'Escribe una idea primero' }, { status: 400 })
    }

    const geminiKey = process.env.GEMINI_API_KEY?.trim()
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()

    if (!geminiKey) {
      return NextResponse.json({ error: 'Falta GEMINI_API_KEY' }, { status: 500 })
    }
    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        { error: 'Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY' },
        { status: 500 }
      )
    }

    const imageModel =
      process.env.GEMINI_IMAGE_MODEL?.trim() || 'imagen-3.0-generate-002'

    const prompt = [
      'Ilustración artística para la portada de una postal digital.',
      'Sin texto, sin letras, sin marcas de agua ni bordes de marco.',
      `Estilo/tono: ${tone || 'tierna'}.`,
      `Contexto: postal de ${senderName || 'alguien'} para ${recipientName || 'alguien especial'}.`,
      `Idea: ${idea.trim()}.`,
    ].join(' ')

    // Llamada REST a Imagen (si tu cuenta usa otro modelo de imágenes, cámbialo en GEMINI_IMAGE_MODEL)
    const imgRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${imageModel}:predict`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': geminiKey,
        },
        body: JSON.stringify({
          instances: [{ prompt }],
          parameters: {
            sampleCount: 1,
            aspectRatio: '4:3',
          },
        }),
      }
    )

    if (!imgRes.ok) {
      const errText = await imgRes.text()
      return NextResponse.json(
        { error: `Error al generar imagen (${imgRes.status}): ${errText.slice(0, 200)}` },
        { status: 502 }
      )
    }

    const imgJson = await imgRes.json()
    const base64Data =
      imgJson?.predictions?.[0]?.bytesBase64Encoded ||
      imgJson?.predictions?.[0]?.b64Json

    if (!base64Data) {
      return NextResponse.json(
        { error: 'El modelo de imagen no devolvió bytes válidos' },
        { status: 502 }
      )
    }

    const buffer = Buffer.from(base64Data, 'base64')
    const filePath = `covers/${crypto.randomUUID()}.png`

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey)
    const { error: uploadError } = await supabaseAdmin.storage
      .from('postcard-covers')
      .upload(filePath, buffer, {
        contentType: 'image/png',
        upsert: false,
      })

    if (uploadError) {
      return NextResponse.json(
        { error: `Error subiendo a Storage: ${uploadError.message}` },
        { status: 500 }
      )
    }

    const { data: publicUrlData } = supabaseAdmin.storage
      .from('postcard-covers')
      .getPublicUrl(filePath)

    return NextResponse.json({ imageUrl: publicUrlData.publicUrl })
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Error desconocido'
    return NextResponse.json({ error: `Error interno: ${detail}` }, { status: 500 })
  }
}