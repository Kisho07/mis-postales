import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { Resend } from 'resend'

function normalizeSiteUrl(raw?: string | null, fallbackOrigin?: string | null) {
  const candidate = (raw || fallbackOrigin || 'http://localhost:3000').trim()
  const markdownMatch = candidate.match(/https?:\/\/[^\s\])]+/)
  return (markdownMatch ? markdownMatch[0] : candidate).replace(/\/+$/, '')
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const {
      template_id,
      custom_image_url,
      sender_name,
      recipient_name,
      recipient_email,
      message,
      theme_color,
      font_style,
    } = body

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )

    // 1. Guardar la postal en Supabase
    const { data, error } = await supabase
      .from('postcards')
      .insert([
        {
          template_id: template_id || null,
          custom_image_url: custom_image_url || null,
          sender_name,
          recipient_name,
          recipient_email: recipient_email || null,
          message,
          theme_color,
          font_style,
        },
      ])
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    const origin = request.headers.get('origin')
    const siteUrl = normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL, origin)
    const postcardUrl = `${siteUrl}/p/${data.id}`

    // 2. Si pusieron email y tienes RESEND_API_KEY configurada, enviar correo
    let emailSent = false
    if (recipient_email && process.env.RESEND_API_KEY) {
      try {
        const resend = new Resend(process.env.RESEND_API_KEY)
        await resend.emails.send({
          from: 'Mis Postales <onboarding@resend.dev>',
          to: [recipient_email],
          subject: `💌 ¡${sender_name} te ha enviado una postal especial!`,
          html: `
            <div style="font-family: sans-serif; max-width: 520px; margin: 0 auto; padding: 32px; background: #fffbeb; border-radius: 16px; text-align: center; border: 1px solid #fde68a;">
              <h2 style="color: #78350f; margin-bottom: 8px;">¡Hola, ${recipient_name}!</h2>
              <p style="color: #92400e; font-size: 16px;"><strong>${sender_name}</strong> preparó una postal digital especialmente para ti.</p>
              <a href="${postcardUrl}" style="display: inline-block; margin-top: 20px; padding: 14px 28px; background: #e11d48; color: #ffffff; text-decoration: none; border-radius: 999px; font-weight: bold;">
                Abrir mi sobre ✉️
              </a>
              <p style="margin-top: 24px; font-size: 12px; color: #b45309;">O copia este enlace: ${postcardUrl}</p>
            </div>
          `,
        })
        emailSent = true
      } catch (emailErr) {
        console.error('Error enviando email con Resend:', emailErr)
      }
    }

    return NextResponse.json({ id: data.id, url: postcardUrl, emailSent })
  } catch (err) {
    return NextResponse.json({ error: 'Error interno al crear la postal' }, { status: 500 })
  }
}