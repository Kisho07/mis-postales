'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Send, Sparkles, Copy, Check, ExternalLink, Mail, Wand2, ImagePlus } from 'lucide-react'

type Template = {
  id: string
  name: string
  category: string
  image_url: string
}

const COLORS = [
  { name: 'Crema', value: '#fef3c7' },
  { name: 'Rosa', value: '#ffe4e6' },
  { name: 'Cielo', value: '#e0f2fe' },
  { name: 'Menta', value: '#dcfce7' },
  { name: 'Lavanda', value: '#f3e8ff' },
]

const FONTS = [
  { name: 'Clásica', value: 'font-serif' },
  { name: 'Moderna', value: 'font-sans' },
  { name: 'Máquina', value: 'font-mono' },
]

export default function HomePage() {
  const [templates, setTemplates] = useState<Template[]>([])
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null)
  const [customImageUrl, setCustomImageUrl] = useState<string | null>(null)

  const [senderName, setSenderName] = useState('')
  const [recipientName, setRecipientName] = useState('')
  const [recipientEmail, setRecipientEmail] = useState('')
  const [message, setMessage] = useState('')
  const [themeColor, setThemeColor] = useState('#fef3c7')
  const [fontStyle, setFontStyle] = useState('font-serif')

  const [loading, setLoading] = useState(false)
  const [createdUrl, setCreatedUrl] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const [aiIdea, setAiIdea] = useState('')
  const [aiTone, setAiTone] = useState('tierna')
  const [generatingAi, setGeneratingAi] = useState(false)
  const [designingAi, setDesigningAi] = useState(false)
  const [generatingCover, setGeneratingCover] = useState(false)

  useEffect(() => {
    async function loadTemplates() {
      const { data } = await supabase.from('templates').select('*')
      if (data && data.length > 0) {
        setTemplates(data)
        setSelectedTemplate(data[0])
      }
    }
    loadTemplates()
  }, [])

  async function handleGenerateDedication() {
    if (!aiIdea.trim()) return
    setGeneratingAi(true)

    try {
      const res = await fetch('/api/generate-dedication', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idea: aiIdea,
          tone: aiTone,
          senderName,
          recipientName,
        }),
      })
      const data = await res.json()
      if (data.dedication) {
        setMessage(data.dedication)
      } else {
        alert(data.error || 'No se pudo generar la dedicatoria')
      }
    } catch {
      alert('Error de conexión al generar la dedicatoria')
    } finally {
      setGeneratingAi(false)
    }
  }

  async function handleGenerateDesign() {
    if (!aiIdea.trim()) return
    setDesigningAi(true)

    try {
      const res = await fetch('/api/generate-design', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idea: aiIdea,
          tone: aiTone,
          senderName,
          recipientName,
          templates,
        }),
      })
      const data = await res.json()

      if (!res.ok) {
        alert(data.error || 'No se pudo generar el diseño')
        return
      }

      if (data.theme_color) setThemeColor(data.theme_color)
      if (data.font_style) setFontStyle(data.font_style)
      if (data.message) setMessage(data.message)

      if (data.template_id) {
        const found = templates.find((t) => t.id === data.template_id)
        if (found) {
          setSelectedTemplate(found)
          setCustomImageUrl(null)
        }
      }
    } catch {
      alert('Error de conexión al generar el diseño')
    } finally {
      setDesigningAi(false)
    }
  }

  async function handleGenerateCover() {
    if (!aiIdea.trim()) return
    setGeneratingCover(true)

    try {
      const res = await fetch('/api/generate-cover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idea: aiIdea,
          tone: aiTone,
          senderName,
          recipientName,
        }),
      })
      const data = await res.json()

      if (!res.ok || !data.imageUrl) {
        alert(data.error || 'No se pudo generar el fondo IA')
        return
      }

      setCustomImageUrl(data.imageUrl)
    } catch {
      alert('Error de conexión al generar el fondo IA')
    } finally {
      setGeneratingCover(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!senderName || !recipientName || !message) return
    setLoading(true)

    const activeCoverUrl = customImageUrl || selectedTemplate?.image_url || null

    const res = await fetch('/api/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        template_id: customImageUrl ? null : selectedTemplate?.id,
        custom_image_url: activeCoverUrl,
        sender_name: senderName,
        recipient_name: recipientName,
        recipient_email: recipientEmail,
        message,
        theme_color: themeColor,
        font_style: fontStyle,
      }),
    })

    const data = await res.json()
    setLoading(false)

    if (data.url) {
      setCreatedUrl(data.url)
    } else {
      alert('Error al guardar: ' + (data.error || 'Revisa tus llaves de Supabase'))
    }
  }

  function copyLink() {
    if (!createdUrl) return
    navigator.clipboard.writeText(createdUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const aiBusy = generatingAi || designingAi || generatingCover
  const activeCoverUrl = customImageUrl || selectedTemplate?.image_url || null

  return (
    <main className="min-h-screen bg-stone-100 text-stone-800 py-10 px-4">
      <div className="max-w-6xl mx-auto">
        <header className="text-center mb-10">
          <div className="inline-flex items-center gap-2 bg-rose-100 text-rose-700 px-4 py-1.5 rounded-full text-sm font-medium mb-3">
            <Sparkles className="w-4 h-4" /> Postales Digitales Interactivas
          </div>
          <h1 className="text-4xl font-bold tracking-tight text-stone-900">
            Envía un detalle inolvidable
          </h1>
          <p className="text-stone-600 mt-2">
            Diseña tu postal, métela en un sobre animado y compártela por WhatsApp o correo.
          </p>
        </header>

        {createdUrl ? (
          <div className="max-w-lg mx-auto bg-white rounded-3xl shadow-xl p-8 text-center border border-stone-200">
            <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4 text-3xl">
              ✉️
            </div>
            <h2 className="text-2xl font-bold mb-2">¡Tu postal está lista en su sobre!</h2>
            <p className="text-stone-600 text-sm mb-6">
              Compártela con <strong>{recipientName}</strong> para que abra la animación.
            </p>

            <div className="flex items-center gap-2 bg-stone-100 p-3 rounded-xl mb-4">
              <input
                readOnly
                value={createdUrl}
                className="bg-transparent text-sm flex-1 outline-none text-stone-700"
              />
              <button
                onClick={copyLink}
                className="bg-stone-900 text-white px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 hover:bg-stone-700"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copiado' : 'Copiar'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`💌 ¡Hola ${recipientName}! Te envié una postal especial, ábrela aquí: ${createdUrl}`)}`}
                target="_blank"
                rel="noreferrer"
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-3 px-4 rounded-xl flex items-center justify-center gap-2"
              >
                Enviar por WhatsApp
              </a>
              <a
                href={createdUrl}
                target="_blank"
                rel="noreferrer"
                className="bg-rose-600 hover:bg-rose-700 text-white font-semibold py-3 px-4 rounded-xl flex items-center justify-center gap-2"
              >
                <ExternalLink className="w-4 h-4" /> Ver animación
              </a>
            </div>

            <button
              onClick={() => {
                setCreatedUrl(null)
                setMessage('')
                setCustomImageUrl(null)
              }}
              className="mt-6 text-sm text-stone-500 hover:text-stone-800 underline"
            >
              Crear otra postal
            </button>
          </div>
        ) : (
          <div className="grid lg:grid-cols-2 gap-8 items-start">
            {/* Formulario del Editor */}
            <form
              onSubmit={handleSubmit}
              className="bg-white p-6 sm:p-8 rounded-3xl shadow-sm border border-stone-200 space-y-6"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <label className="block text-sm font-semibold">1. Elige una portada</label>
                  {customImageUrl && (
                    <button
                      type="button"
                      onClick={() => setCustomImageUrl(null)}
                      className="text-xs font-medium text-rose-600 hover:underline"
                    >
                      Quitar fondo IA
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {templates.map((tpl) => {
                    const isSelected = !customImageUrl && selectedTemplate?.id === tpl.id
                    return (
                      <button
                        type="button"
                        key={tpl.id}
                        onClick={() => {
                          setSelectedTemplate(tpl)
                          setCustomImageUrl(null)
                        }}
                        className={`group relative rounded-xl overflow-hidden aspect-square border-2 transition ${
                          isSelected
                            ? 'border-rose-600 ring-2 ring-rose-200'
                            : 'border-transparent'
                        }`}
                      >
                        <img
                          src={tpl.image_url}
                          alt={tpl.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition"
                        />
                        <span className="absolute bottom-0 inset-x-0 bg-black/60 text-white text-[11px] py-1 px-1.5 truncate">
                          {tpl.name}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase text-stone-500 mb-1">
                    De parte de *
                  </label>
                  <input
                    required
                    placeholder="Tu nombre"
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    className="w-full border border-stone-300 rounded-xl px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-rose-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-stone-500 mb-1">
                    Para *
                  </label>
                  <input
                    required
                    placeholder="Nombre del destinatario"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    className="w-full border border-stone-300 rounded-xl px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-rose-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-stone-500 mb-1">
                  Tu dedicatoria *
                </label>

                <div className="bg-stone-50 border border-stone-200 rounded-2xl p-3.5 mb-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-stone-700">
                      Asistente con IA (opcional)
                    </span>
                    <select
                      value={aiTone}
                      onChange={(e) => setAiTone(e.target.value)}
                      className="text-xs border border-stone-300 rounded-lg px-2 py-1 bg-white"
                    >
                      <option value="tierna">Tierna</option>
                      <option value="romántica">Romántica</option>
                      <option value="divertida">Divertida</option>
                      <option value="agradecimiento">Agradecimiento</option>
                    </select>
                  </div>
                  <div className="flex flex-col gap-2">
                    <input
                      value={aiIdea}
                      onChange={(e) => setAiIdea(e.target.value)}
                      placeholder="Ej. cumpleaños de mi mamá, gracias por todo"
                      className="w-full border border-stone-300 rounded-xl px-3 py-2 text-xs bg-white outline-none focus:ring-2 focus:ring-rose-500"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleGenerateDedication}
                        disabled={aiBusy || !aiIdea.trim()}
                        className="bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white text-xs font-semibold px-3.5 py-2 rounded-xl"
                      >
                        {generatingAi ? 'Pensando...' : 'Generar texto'}
                      </button>
                      <button
                        type="button"
                        onClick={handleGenerateDesign}
                        disabled={aiBusy || !aiIdea.trim()}
                        className="bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-semibold px-3.5 py-2 rounded-xl inline-flex items-center gap-1.5"
                      >
                        <Wand2 className="w-3.5 h-3.5" />
                        {designingAi ? 'Diseñando...' : 'Diseñar postal'}
                      </button>
                      <button
                        type="button"
                        onClick={handleGenerateCover}
                        disabled={aiBusy || !aiIdea.trim()}
                        className="bg-amber-700 hover:bg-amber-800 disabled:opacity-50 text-white text-xs font-semibold px-3.5 py-2 rounded-xl inline-flex items-center gap-1.5"
                      >
                        <ImagePlus className="w-3.5 h-3.5" />
                        {generatingCover ? 'Pintando...' : 'Crear fondo IA'}
                      </button>
                    </div>
                  </div>
                </div>

                <textarea
                  required
                  rows={4}
                  maxLength={350}
                  placeholder="Escribe algo especial..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full border border-stone-300 rounded-xl px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-rose-500 outline-none resize-none"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase text-stone-500 mb-2">
                    Color del papel
                  </label>
                  <div className="flex gap-2">
                    {COLORS.map((c) => (
                      <button
                        type="button"
                        key={c.value}
                        onClick={() => setThemeColor(c.value)}
                        style={{ backgroundColor: c.value }}
                        className={`w-8 h-8 rounded-full border ${
                          themeColor === c.value ? 'ring-2 ring-stone-900 scale-110' : 'border-stone-300'
                        }`}
                        title={c.name}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase text-stone-500 mb-2">
                    Estilo de letra
                  </label>
                  <div className="flex gap-2">
                    {FONTS.map((f) => (
                      <button
                        type="button"
                        key={f.value}
                        onClick={() => setFontStyle(f.value)}
                        className={`px-3 py-1.5 rounded-lg text-xs border ${f.value} ${
                          fontStyle === f.value
                            ? 'bg-stone-900 text-white border-stone-900'
                            : 'bg-stone-50 text-stone-700 border-stone-300'
                        }`}
                      >
                        {f.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold uppercase text-stone-500 mb-1">
                  <Mail className="w-3.5 h-3.5" /> Correo del destinatario (Opcional)
                </label>
                <input
                  type="email"
                  placeholder="ejemplo@correo.com (o déjalo vacío para compartir por WhatsApp)"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  className="w-full border border-stone-300 rounded-xl px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-rose-500 outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-semibold py-3.5 rounded-xl flex items-center justify-center gap-2 shadow-md transition"
              >
                <Send className="w-4 h-4" />
                {loading ? 'Guardando en sobre...' : 'Crear y generar enlace de postal'}
              </button>
            </form>

            {/* Vista Previa en Vivo */}
            <div className="sticky top-8">
              <p className="text-xs font-semibold uppercase tracking-wider text-stone-400 mb-3 text-center">
                Vista previa en vivo {customImageUrl ? '(Fondo IA)' : ''}
              </p>
              <div
                style={{ backgroundColor: themeColor }}
                className="rounded-2xl shadow-xl overflow-hidden border-8 border-white transition-colors duration-300"
              >
                {activeCoverUrl && (
                  <div className="h-56 sm:h-64 w-full overflow-hidden">
                    <img
                      src={activeCoverUrl}
                      alt="Portada"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className={`p-6 sm:p-8 ${fontStyle}`}>
                  <div className="flex justify-between items-start border-b border-stone-900/10 pb-3 mb-4">
                    <div>
                      <span className="text-xs uppercase tracking-widest text-stone-500 block font-sans">
                        Para:
                      </span>
                      <h3 className="text-xl font-bold text-stone-900">
                        {recipientName || 'Alguien especial'}
                      </h3>
                    </div>
                    <div className="w-12 h-14 border-2 border-dashed border-stone-400/60 rounded flex items-center justify-center text-xl bg-white/50">
                      📮
                    </div>
                  </div>

                  <p className="text-stone-800 whitespace-pre-line leading-relaxed min-h-[90px] text-base">
                    {message || 'Tu mensaje aparecerá escrito aquí con el estilo y color de papel que elijas...'}
                  </p>

                  <div className="mt-6 text-right">
                    <span className="text-xs uppercase tracking-widest text-stone-500 block font-sans">
                      Con cariño,
                    </span>
                    <span className="text-lg font-bold text-rose-700">
                      {senderName || 'Tu nombre'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}