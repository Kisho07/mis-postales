'use client'

import { Suspense, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { motion, AnimatePresence } from 'framer-motion'
import Link from 'next/link'

export const dynamic = 'force-dynamic'

type Postcard = {
  id: string
  custom_image_url: string | null
  sender_name: string
  recipient_name: string
  message: string
  theme_color: string
  font_style: string
}

function PostcardViewer() {
  const params = useParams<{ id: string }>()
  const id = params?.id
  const [postcard, setPostcard] = useState<Postcard | null>(null)
  const [opened, setOpened] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchPostcard() {
      if (!id) return
      const { data } = await supabase
        .from('postcards')
        .select('*')
        .eq('id', id)
        .single()

      if (data) {
        setPostcard(data)
        await supabase.from('postcards').update({ is_opened: true }).eq('id', id)
      }
      setLoading(false)
    }
    fetchPostcard()
  }, [id])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-900 text-stone-200">
        Cargando tu sobre...
      </div>
    )
  }

  if (!postcard) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-stone-100 p-6 text-center">
        <h1 className="text-2xl font-bold mb-2">Postal no encontrada</h1>
        <Link href="/" className="text-rose-600 underline">
          Crear una postal nueva
        </Link>
      </div>
    )
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-stone-900 via-stone-800 to-rose-950 flex flex-col items-center justify-center p-4 overflow-hidden">
      <AnimatePresence mode="wait">
        {!opened ? (
          <motion.div
            key="envelope"
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 1.15, opacity: 0, y: 40 }}
            transition={{ duration: 0.5 }}
            onClick={() => setOpened(true)}
            className="cursor-pointer max-w-md w-full bg-amber-100 rounded-2xl shadow-2xl p-8 text-center border-4 border-amber-200 relative hover:scale-105 transition-transform"
          >
            <div className="w-16 h-16 bg-rose-600 text-white rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg text-2xl">
              💌
            </div>
            <p className="text-xs uppercase tracking-widest text-amber-800 font-semibold">
              Entrega especial para
            </p>
            <h1 className="text-3xl font-serif font-bold text-stone-900 mt-1 mb-4">
              {postcard.recipient_name}
            </h1>
            <p className="text-sm text-stone-600 mb-6">
              Enviada por <strong>{postcard.sender_name}</strong>
            </p>
            <span className="inline-block bg-rose-600 text-white text-sm font-semibold px-6 py-2.5 rounded-full shadow animate-bounce">
              Toca para abrir el sobre
            </span>
          </motion.div>
        ) : (
          <motion.div
            key="card"
            initial={{ y: 80, opacity: 0, rotateX: 15 }}
            animate={{ y: 0, opacity: 1, rotateX: 0 }}
            transition={{ duration: 0.7, ease: 'easeOut' }}
            className="max-w-lg w-full"
          >
            <div
              style={{ backgroundColor: postcard.theme_color }}
              className="rounded-2xl shadow-2xl overflow-hidden border-8 border-white text-stone-900"
            >
              {postcard.custom_image_url && (
                <div className="h-64 w-full overflow-hidden">
                  <img
                    src={postcard.custom_image_url}
                    alt="Postal"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <div className={`p-8 ${postcard.font_style}`}>
                <div className="flex justify-between items-start border-b border-stone-900/10 pb-3 mb-5">
                  <div>
                    <span className="text-xs uppercase tracking-widest text-stone-500 block font-sans">
                      Querido/a:
                    </span>
                    <h2 className="text-2xl font-bold">{postcard.recipient_name}</h2>
                  </div>
                  <div className="w-12 h-14 border-2 border-dashed border-stone-400 rounded flex items-center justify-center text-xl bg-white/50">
                    📮
                  </div>
                </div>

                <p className="text-lg leading-relaxed whitespace-pre-line mb-8">
                  {postcard.message}
                </p>

                <div className="text-right">
                  <span className="text-xs uppercase tracking-widest text-stone-500 block font-sans">
                    Con cariño,
                  </span>
                  <span className="text-xl font-bold text-rose-700">
                    {postcard.sender_name}
                  </span>
                </div>
              </div>
            </div>

            <div className="text-center mt-6">
              <Link
                href="/"
                className="inline-block text-sm text-stone-300 hover:text-white underline"
              >
                ¿Te gustó? Crea y envía una postal gratis aquí →
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  )
}

export default function ViewPostcardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-stone-900 text-stone-200">
          Cargando tu sobre...
        </div>
      }
    >
      <PostcardViewer />
    </Suspense>
  )
}
