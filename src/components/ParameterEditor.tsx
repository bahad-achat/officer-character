import {
  ActionIcon,
  Autocomplete,
  Button,
  Fieldset,
  Textarea,
  Tooltip,
} from "@mantine/core"
import type { Editor } from "@tiptap/react"
import {
  createContext,
  memo,
  useCallback,
  ReactNode,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from "react"
import { TemplateParameter } from "../typst"
import Icon from "./Icon"
import TypstEditor from "./TypstEditor"
import { canonicalize } from "../errorChecking"

interface ParameterEditorProps {
  p: TemplateParameter
  isTutorial: boolean
  // When the title above it already says the same.
  hideLabel?: boolean
  value: any
  // A default value is filled in by the editor, and not by the user.
  onChange: (value: any, isDefault?: boolean) => void
}

/** The formatting buttons are shared by all of the form's texts. */
export const FormEditorContext = createContext<
  | {
      onFocus: (editor: Editor | null) => void
      // Returns what to do when the editor closes.
      onOpen: (editor: Editor) => () => void
    }
  | undefined
>(undefined)

/** The field's name, with an explanation that opens when it's needed. */
const Field = ({
  p,
  isTutorial,
  hideLabel,
  id,
  children,
}: Pick<ParameterEditorProps, "p" | "isTutorial" | "hideLabel"> & {
  id?: string
  children: ReactNode
}) => {
  const [open, setOpen] = useState(false)
  const help = isTutorial && p.tutorial !== undefined
  return (
    <div>
      {(!hideLabel || help) && (
        <div className="field-head">
          {!hideLabel && (
            <label className="field-label" htmlFor={id}>
              {p.label}
            </label>
          )}
          {help && (
            <button
              type="button"
              className="field-help"
              aria-expanded={open}
              aria-label={`הסבר על ${p.label}`}
              onClick={() => setOpen(!open)}
            >
              <Icon icon="circle-question" size={16} />
              {open ? "הסתרת ההסבר" : "הסבר"}
            </button>
          )}
        </div>
      )}
      {help && open && <div className="field-tutorial">{p.tutorial}</div>}
      {children}
    </div>
  )
}

const VariadicEditor = ({
  p,
  isTutorial,
  value,
  onChange,
}: ParameterEditorProps) => {
  // After the document's type changes, a field may hold another kind of value.
  const values: any[] = Array.isArray(value) ? value : [{}]

  // Several fields may change before the next render, so the functions below
  // use these instead of the values that they were created with.
  const latest = useRef({ values, onChange })
  latest.current = { values, onChange }
  const update = (newValues: any[], isDefault?: boolean) => {
    latest.current.values = newValues
    latest.current.onChange(newValues, isDefault)
  }

  // Identifies every item, so that deleting one doesn't mix up the others.
  const nextId = useRef(0)
  const ids = useRef<number[]>([])
  while (ids.current.length < values.length) {
    ids.current.push(nextId.current++)
  }
  ids.current.length = values.length

  useEffect(() => {
    if (!value) {
      update(values, true)
    }
  }, [])

  const add = (item: any, index = latest.current.values.length) => {
    ids.current.splice(index, 0, nextId.current++)
    const { values } = latest.current
    update([...values.slice(0, index), item, ...values.slice(index)])
  }

  const remove = (index: number) => {
    ids.current.splice(index, 1)
    update(latest.current.values.filter((_, i) => i !== index))
  }

  const updateField = (
    id: number,
    name: string,
    newValue: any,
    isDefault?: boolean,
  ) => {
    const index = ids.current.indexOf(id)
    if (index !== -1) {
      const newValues = [...latest.current.values]
      newValues[index] = { ...newValues[index], [name]: newValue }
      update(newValues, isDefault)
    }
  }

  return (
    <div className="variadic">
      {values.map((item, index) => {
        const id = ids.current[index]
        return (
          <Fieldset
            key={id}
            legend={
              <span className="variadic-legend">
                {p.label} {index + 1}
                <Tooltip label="שכפול">
                  <ActionIcon
                    onClick={() => add(structuredClone(item), index + 1)}
                    aria-label={`שכפול ${p.label} ${index + 1}`}
                  >
                    <Icon icon="copy" />
                  </ActionIcon>
                </Tooltip>
                <Tooltip label="מחיקה">
                  <ActionIcon
                    color="red"
                    onClick={() => remove(index)}
                    aria-label={`מחיקת ${p.label} ${index + 1}`}
                  >
                    <Icon icon="trash" />
                  </ActionIcon>
                </Tooltip>
              </span>
            }
          >
            <div className="fields">
              {p.children!.map((child) => (
                <ParameterEditor
                  key={child.name}
                  p={child}
                  isTutorial={isTutorial}
                  value={item[child.name]}
                  onChange={(newValue, isDefault) =>
                    updateField(id, child.name, newValue, isDefault)
                  }
                />
              ))}
            </div>
          </Fieldset>
        )
      })}
      <Button
        variant="default"
        leftSection={<Icon icon="plus" />}
        onClick={() => add({})}
      >
        הוספת {p.label}
      </Button>
    </div>
  )
}

// Forms can have dozens of editors, so only the changed ones render. The change
// handlers don't need to be up to date, since they only use the latest values.
const ParameterEditor = memo(
  (props: ParameterEditorProps) => {
    const { p, isTutorial, hideLabel, value, onChange } = props
    const id = useId()
    const formEditors = useContext(FormEditorContext)
    const close = useRef<() => void>()
    const onEditor = useCallback((editor: Editor | null) => {
      close.current?.()
      close.current = editor ? formEditors?.onOpen(editor) : undefined
    }, [])

    if (p.variadic) {
      return <VariadicEditor {...props} />
    }

    if (p.isTypst) {
      return (
        <Field {...props}>
          <TypstEditor
            label={p.label}
            value={value}
            defaultContent={p.defaultContent}
            onChange={onChange}
            placeholder={p.placeholder}
            errorChecker={p.errorChecker}
            typstChecker={p.typstChecker}
            toolbar={!formEditors}
            onEditor={onEditor}
            onFocus={formEditors?.onFocus}
          />
        </Field>
      )
    }

    if (p.options) {
      // Older documents may have an answer that isn't one of these.
      return (
        <Field {...props} id={id}>
          <Autocomplete
            id={id}
            data={p.options}
            filter={({ options }) => options}
            value={value ?? ""}
            onChange={onChange}
            placeholder={p.placeholder ?? "בחירה"}
          />
        </Field>
      )
    }

    return (
      <Field {...props} id={id}>
        <Textarea
          id={id}
          aria-label={hideLabel ? p.label : undefined}
          onKeyDown={(e) => {
            if (e.key === "Tab") {
              const v = e.currentTarget.value + "\t"
              onChange(v)
              e.preventDefault()
            }
          }}
          autosize
          minRows={p.lines ?? 1}
          value={value ?? ""}
          onChange={(e) => onChange(e.currentTarget.value)}
          placeholder={p.placeholder}
          error={
            value && isTutorial
              ? p.errorChecker?.(canonicalize(value))
              : undefined
          }
        />
      </Field>
    )
  },
  (a, b) =>
    a.p === b.p &&
    a.isTutorial === b.isTutorial &&
    a.hideLabel === b.hideLabel &&
    a.value === b.value,
)

export default ParameterEditor
