import { Button, Input } from '@/components/ui'

/** Edit a list of session labels, e.g. ["Mon 17:30", "Tue 17:30"]. */
export function SlotListEditor({
  labels,
  onChange,
  disabled,
}: {
  labels: string[]
  onChange: (labels: string[]) => void
  disabled?: boolean
}) {
  return (
    <div className="space-y-2">
      {labels.map((label, i) => (
        <div key={i} className="flex gap-2">
          <Input
            value={label}
            disabled={disabled}
            aria-label={`Session ${i + 1}`}
            placeholder="e.g. Mon 17:30"
            onChange={(e) => onChange(labels.map((l, j) => (j === i ? e.target.value : l)))}
          />
          <Button
            variant="ghost"
            size="sm"
            disabled={disabled || labels.length <= 1}
            aria-label={`Remove session ${i + 1}`}
            onClick={() => onChange(labels.filter((_, j) => j !== i))}
          >
            ✕
          </Button>
        </div>
      ))}
      <Button
        variant="secondary"
        size="sm"
        disabled={disabled}
        onClick={() => onChange([...labels, ''])}
      >
        + Add session
      </Button>
    </div>
  )
}
