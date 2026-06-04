import { CalendarClock } from "lucide-react"

import { Field } from "@/components/app/form-field"
import { formatSchedule } from "@/components/app/time"
import { Input } from "@/components/ui/input"
import { t } from "@/lib/i18n"
import {
  joinScheduleLocal,
  splitScheduleLocal,
  toUtcFromLocal,
} from "@/lib/socials-api"
import type { Language } from "@/lib/socials-types"

function openPicker(input: HTMLInputElement | null) {
  if (!input) return
  try {
    input.showPicker()
  } catch {
    input.focus()
  }
}

export function ScheduleDateTimePicker({
  language,
  value,
  onChange,
}: {
  language: Language
  value: string
  onChange: (value: string) => void
}) {
  const { date, time } = splitScheduleLocal(value)
  const previewIso = value ? toUtcFromLocal(value) : null

  function updateDate(nextDate: string) {
    onChange(joinScheduleLocal(nextDate, time || "09:00"))
  }

  function updateTime(nextTime: string) {
    if (!date) return
    onChange(joinScheduleLocal(date, nextTime))
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t(language, "scheduleDate")}>
          <Input
            className="h-11 w-full cursor-pointer"
            type="date"
            value={date}
            onChange={(event) => updateDate(event.target.value)}
            onClick={(event) => openPicker(event.currentTarget)}
          />
        </Field>
        <Field label={t(language, "scheduleTime")}>
          <Input
            className="h-11 w-full cursor-pointer disabled:cursor-not-allowed"
            disabled={!date}
            type="time"
            value={time}
            onChange={(event) => updateTime(event.target.value)}
            onClick={(event) => openPicker(event.currentTarget)}
          />
        </Field>
      </div>
      {previewIso ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <CalendarClock className="size-4 shrink-0" />
          {formatSchedule(previewIso)}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">{t(language, "schedulePickHint")}</p>
      )}
    </div>
  )
}
