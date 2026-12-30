import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

type GeneratedImage = {
  base64: string
  mimeType: string
}

async function tryImagenPredict(
  apiKey: string,
  model: string,
  prompt: string
): Promise<GeneratedImage | null> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:predict`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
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

  if (!res.ok) return null

  const json = await res.json()
  const base64 =
    json?.predictions?.[0]?.bytesBase64Encoded ||
    json?.predictions?.[0]?.b64Json

  if (!base64) return null
  return { base64, mimeType: json?.predictions?.[0]?.mimeType || 'image/png' }
}

async function tryGenerateContentImage(
  apiKey: string,
  model: string,
  prompt: string
): Promise<{ ok: boolean; status: number; detail: string; image?: GeneratedImage }> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseModalities: ['IMAGE'],
        },
      }),
    }
  )

  const raw = await res.text()
  if (!res.ok) {
    return { ok: false, status: res.status, detail: raw.slice(0, 220) }
  }

  const data = JSON.parse(raw)
  const parts = data?.candidates?.[0]?.content?.parts || []
  const inline = parts.find(
    (p: { inlineData?: { data?: string; mimeType?: string } }) =>
      p?.inlineData?.data
  )?.inlineData

  if (!inline?.data) {
    return { ok: false, status: 502, detail: 'No vino inlineData en la respuesta' }
  }

  return {
    ok: true,
    status: 200,
    detail: 'ok',
    image: {
      base64: inline.data,
      mimeType: inline.mimeType || 'image/png',
    },
  }
}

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

    const prompt = [
      'Ilustración artística para la portada de una postal digital.',
      'Sin texto, sin letras, sin marcas de agua ni bordes de marco.',
      `Estilo/tono: ${tone || 'tierna'}.`,
      `Contexto: postal de ${senderName || 'alguien'} para ${recipientName || 'alguien especial'}.`,
      `Idea: ${idea.trim()}.`,
    ].join(' ')

    let generated: GeneratedImage | null = null
    let lastError = 'No se encontró un modelo de imagen disponible'

    const customModel = process.env.GEMINI_IMAGE_MODEL?.trim()
    if (customModel) {
      generated = await tryImagenPredict(geminiKey, customModel, prompt)
      if (!generated) {
        const res = await tryGenerateContentImage(geminiKey, customModel, prompt)
        if (res.ok && res.image) generated = res.image
        else lastError = `Modelo ${customModel} (${res.status}): ${res.detail}`
      }
    }

    if (!generated) {
      const customModel = process.env.GEMINI_IMAGE_MODEL?.trim()
    const candidates = Array.from(
      new Set([
        ...(customModel ? [customModel] : []),
        'gemini-3.1-flash-lite-image',
        'gemini-3.1-flash-image',
        'gemini-2.5-flash-image',
      ])
    )

    const errors: string[] = []

    for (const model of candidates) {
      if (!generated) {
        const pred = await tryImagenPredict(geminiKey, model, prompt)
        if (pred) {
          generated = pred
          break
        }
      }
      const res = await tryGenerateContentImage(geminiKey, model, prompt)
      if (res.ok && res.image) {
        generated = res.image
        break
      }
      errors.push(`${model} (${res.status})`)
    }

    if (!generated) {
      return NextResponse.json(
        { error: `Error al generar imagen: ${errors.join(' | ')}` },
        { status: 429 }
      )
    }
      for (const model of candidates) {
        const res = await tryGenerateContentImage(geminiKey, model, prompt)
        if (res.ok && res.image) {
          generated = res.image
          break
        }
        lastError = `${model} (${res.status}): ${res.detail}`
      }
    }

    if (!generated) {
      return NextResponse.json(
        { error: `Error al generar imagen: ${lastError}` },
        { status: 502 }
      )
    }

    const ext = generated.mimeType.includes('jpeg') ? 'jpg' : 'png'
    const buffer = Buffer.from(generated.base64, 'base64')
    const filePath = `covers/${crypto.randomUUID()}.${ext}`

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey)
    const { error: uploadError } = await supabaseAdmin.storage
      .from('postcard-covers')
      .upload(filePath, buffer, {
        contentType: generated.mimeType,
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