import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"

export function CheckListCard<T extends { id: string }>({
  title,
  items,
  selected,
  disabled,
  getLabel,
  onChange,
}: {
  title: string
  items: T[]
  selected: string[]
  disabled: boolean
  getLabel: (item: T) => string
  onChange: (ids: string[]) => void
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {items.map((item) => (
          <label key={item.id} className="flex items-center gap-2 text-sm">
            <Checkbox
              disabled={disabled}
              checked={selected.includes(item.id)}
              onCheckedChange={(checked) => {
                onChange(
                  checked === true
                    ? [...selected, item.id]
                    : selected.filter((id) => id !== item.id)
                )
              }}
            />
            {getLabel(item)}
          </label>
        ))}
      </CardContent>
    </Card>
  )
}
