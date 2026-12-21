import { Checkbox, Radio, SegmentedControl, Textarea } from "@mantine/core"
import { DatePicker } from "@mantine/dates"
import { CSSProperties, useEffect, useRef } from "react"
import { OCDocument } from "../models"
import { isSpace, PageField } from "../pageFields"
import { Editor } from "@tiptap/react"
import RecipientsInput from "./RecipientsInput"
import TypstEditor from "./TypstEditor"

export interface PageEditing {
  document: OCDocument
  people: string[]
  update: (changes: Partial<OCDocument>) => void
  updateParameterAt: (path: (string | number)[], value: any) => void
  setActiveEditor: (editor: Editor | null) => void
}

const getCaret = (text: string, offset: number) => {
  let i = 0
  for (let letters = 0; i < text.length; i++) {
    if (!isSpace(text[i]) && letters++ === offset) {
      break
    }
  }
  return i
}

const PlainEditor = ({
  label,
  value,
  offset,
  onChange,
}: {
  label: string
  value: string
  offset?: number
  onChange: (value: string) => void
}) => {
  const ref = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const caret = offset === undefined ? value.length : getCaret(value, offset)
    ref.current!.focus({ preventScroll: true })
    ref.current!.setSelectionRange(caret, caret)
  }, [])

  return (
    <Textarea
      ref={ref}
      variant="unstyled"
      autosize
      aria-label={label}
      placeholder={label}
      value={value}
      onChange={(e) => onChange(e.currentTarget.value)}
    />
  )
}

const FieldEditor = ({
  field,
  offset,
  document,
  people,
  update,
  updateParameterAt,
  setActiveEditor,
  caretPoint,
}: {
  field: PageField
  offset?: number
  caretPoint?: { x: number; y: number }
} & PageEditing) => {
  switch (field.kind) {
    case "title":
      return (
        <PlainEditor
          label={field.label}
          value={document.title ?? ""}
          offset={offset}
          // The title is one line, like in the form.
          onChange={(title) => update({ title: title.replace(/\n/g, " ") })}
        />
      )
    case "secretness":
      return (
        <SegmentedControl
          data={['בלמ"ס', "שמור"]}
          value={document.secretness ?? 'בלמ"ס'}
          onChange={(secretness) => update({ secretness })}
        />
      )
    case "date":
      return (
        <div className="page-editor-date">
          <DatePicker
            value={document.date ? new Date(document.date) : null}
            defaultDate={document.date ? new Date(document.date) : undefined}
            onChange={(date) => update({ date: date?.toISOString() })}
          />
          <Checkbox
            label="אחרי שקיעה"
            checked={document.afterSunset ?? false}
            onChange={(e) => update({ afterSunset: e.currentTarget.checked })}
          />
        </div>
      )
    case "to":
    case "da":
      return (
        <RecipientsInput
          autoFocus
          aria-label={field.label}
          placeholder="הוספת נמען"
          value={document[field.kind] ?? []}
          onChange={(value) => update({ [field.kind]: value })}
          data={people}
        />
      )
    case "parameter": {
      const change = (value: string) => updateParameterAt(field.path, value)
      if (field.parameter!.options) {
        return (
          <Radio.Group
            aria-label={field.label}
            value={field.value}
            onChange={change}
          >
            {field.parameter!.options.map((option) => (
              <Radio key={option} value={option} label={option} mb={8} />
            ))}
          </Radio.Group>
        )
      }
      return field.parameter!.isTypst ? (
        <TypstEditor
          label={field.label}
          value={field.value}
          onChange={change}
          defaultContent={field.parameter!.defaultContent}
          placeholder={field.parameter!.placeholder ?? field.label}
          caret={offset ?? "end"}
          caretPoint={caretPoint}
          toolbar={false}
          onEditor={setActiveEditor}
        />
      ) : (
        <PlainEditor
          label={field.label}
          value={field.value}
          offset={offset}
          onChange={change}
        />
      )
    }
  }
}

/** Edits a field in its place on the page. */
const PageEditor = ({
  style,
  onClose,
  ...props
}: {
  field: PageField
  offset?: number
  caretPoint?: { x: number; y: number }
  style?: CSSProperties
  onClose: () => void
} & PageEditing) => {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Element
      // Menus, dialogs and the formatting buttons are outside of it.
      if (
        !ref.current!.contains(target) &&
        !target.closest("[data-portal], .page-ribbon")
      ) {
        onClose()
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      // The text editor has its own use for this key, and menus close with it.
      const inText = (e.target as Element).closest(".ProseMirror") !== null
      if (e.key === "Escape" && (inText || !e.defaultPrevented)) {
        onClose()
      }
    }
    window.addEventListener("pointerdown", onPointerDown, true)
    window.addEventListener("keydown", onKeyDown)
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true)
      window.removeEventListener("keydown", onKeyDown)
    }
  }, [onClose])

  return (
    <div
      ref={ref}
      className="page-editor"
      data-kind={props.field.kind}
      data-rich={props.field.parameter?.isTypst || undefined}
      role="group"
      aria-label={`עריכת ${props.field.label}`}
      style={style}
    >
      <FieldEditor {...props} />
    </div>
  )
}

export default PageEditor
