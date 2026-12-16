import { useLayoutEffect, useId, useRef, type ReactNode, type ComponentProps } from 'react'
import { useTranslation } from 'react-i18next'
import { Clock3 } from 'lucide-react'
import type { Job } from '../shared/types'
import { Button } from './Button'
import { TextEntry } from './TextEntry'
import { BrandIllustration, type Scene } from './Artwork'
import { useTime } from './time'

export function PageHeader({
  title,
  scene,
  children,
  compact,
  id,
}: {
  title: string
  scene?: Scene
  children?: ReactNode
  compact?: boolean
  id?: string
}) {
  return (
    <div className={'page-head' + (compact ? ' compact' : '') + (scene ? '' : ' text-only')}>
      <div>
        <h1 id={id}>{title}</h1>
        {children}
      </div>
      {scene && <BrandIllustration scene={scene} />}
    </div>
  )
}

export function NextRun({ jobs }: { jobs: Job[] }) {
  const { t } = useTranslation()
  const { stamp } = useTime()
  const upcoming = jobs
    .filter((j) => !j.archived && j.enabled && j.nextRun)
    .sort((a, b) => a.nextRun! - b.nextRun!)[0]
  return (
    <div className="next-up">
      <Clock3 size={20} aria-hidden />
      {upcoming?.nextRun ? (
        <>
          <span>{t('next')}</span>
          <time dateTime={new Date(upcoming.nextRun).toISOString()}>{stamp(upcoming.nextRun)}</time>
          <span>{upcoming.name}</span>
        </>
      ) : (
        t('noUpcoming')
      )}
    </div>
  )
}

type ToggleProps = Omit<
  ComponentProps<'button'>,
  'type' | 'role' | 'aria-checked' | 'children' | 'className'
> & { label: string; checked: boolean }

export function Toggle({ label, checked, ...props }: ToggleProps) {
  return (
    <button
      type="button"
      className="switch"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      {...props}
    >
      <span />
    </button>
  )
}

export function SearchInput({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="search-field">
      <TextEntry
        type="search"
        label={label}
        hideLabel
        placeholder={label}
        value={value}
        onChange={onChange}
      />
    </div>
  )
}

export function Modal(props: ComponentProps<'dialog'>) {
  const ref = useRef<HTMLDialogElement>(null)
  // Close while mounted so the browser restores focus to the control that opened it.
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog {...props} ref={ref} />
}

export function ConfirmationDialog({
  title,
  message,
  action,
  onConfirm,
  onCancel,
}: {
  title: string
  message: string
  action: string
  onConfirm: () => void
  onCancel: () => void
}) {
  const id = useId()
  const { t } = useTranslation()
  return (
    <Modal
      className="confirmation"
      aria-labelledby={id}
      aria-describedby={id + '-hint'}
      onCancel={onCancel}
    >
      <h2 id={id}>{title}</h2>
      <p id={id + '-hint'}>{message}</p>
      <div>
        <Button type="button" onClick={onCancel}>
          {t('editor.cancel')}
        </Button>
        <Button type="button" variant="primary" onClick={onConfirm}>
          {action}
        </Button>
      </div>
    </Modal>
  )
}
