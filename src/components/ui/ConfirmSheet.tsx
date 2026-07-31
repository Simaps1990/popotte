import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

interface ConfirmSheetProps {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmSheet({
  open,
  title,
  description,
  confirmLabel = 'Confirmer',
  cancelLabel = 'Annuler',
  danger = false,
  onConfirm,
  onCancel,
}: ConfirmSheetProps) {
  const confirmRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    // Pour une action destructive, le focus par défaut va sur Annuler :
    // une touche Entrée réflexe ne doit pas déclencher la suppression.
    ;(danger ? cancelRef : confirmRef).current?.focus()

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, onCancel, danger])

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-labelledby="confirm-sheet-title">
      <div
        className="anim-fadeInUp absolute inset-0 bg-black/40"
        onClick={onCancel}
      />
      <div className="anim-popIn absolute left-0 right-0 bottom-0 w-full max-w-md mx-auto bg-white rounded-t-2xl shadow-xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-gray-200" />
        <h2 id="confirm-sheet-title" className="text-base font-semibold text-gray-900">
          {title}
        </h2>
        <p className="mt-1.5 text-sm text-gray-600">{description}</p>
        <div className="mt-5 flex gap-3">
          <button
            type="button"
            ref={cancelRef}
            onClick={onCancel}
            className="flex-1 py-2.5 rounded-xl text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            ref={confirmRef}
            onClick={onConfirm}
            className={`flex-1 py-2.5 rounded-xl text-sm font-semibold text-white transition-colors ${
              danger ? 'bg-red-600 hover:bg-red-700' : 'bg-primary-600 hover:bg-primary-700'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
