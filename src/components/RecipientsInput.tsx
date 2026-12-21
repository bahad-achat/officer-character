import { ActionIcon, TagsInput, TagsInputProps, Tooltip } from "@mantine/core"
import {
  ClipboardEvent,
  KeyboardEvent,
  MouseEvent,
  useEffect,
  useRef,
  useState,
} from "react"
import Icon from "./Icon"

/**
 * Names that a document is sent to. A name that was already added can be fixed
 * by clicking on it, or by pressing Backspace twice after it. Until the new
 * text is saved, the document keeps the old one.
 */
const RecipientsInput = ({
  value,
  onChange,
  ...props
}: {
  value: string[]
  onChange: (value: string[]) => void
} & Omit<TagsInputProps, "value" | "onChange" | "defaultValue">) => {
  const [text, setText] = useState("")
  // The place of the name that is being fixed.
  const [editing, setEditing] = useState<number>()
  // The last name is marked first, so that it isn't changed by mistake.
  const [isMarked, setMarked] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  const shown = value.filter((_, i) => i !== editing)

  const finish = () => {
    setText("")
    setEditing(undefined)
    setMarked(false)
  }

  /** Saves the names that were written, in the place of the one that was fixed. */
  const save = (names: string[]) => {
    const at = editing ?? shown.length
    const added = names
      .map((name) => name.trim())
      .filter((name) => name !== "" && !shown.includes(name))
    const newValue = [...shown.slice(0, at), ...added, ...shown.slice(at)]
    finish()
    if (newValue.join("\n") !== value.join("\n")) {
      onChange(newValue)
    }
    return newValue
  }

  const edit = (name: string) => {
    // Another name may be in the middle of being written.
    const names = editing !== undefined || text.trim() ? save([text]) : value
    const index = names.indexOf(name)
    if (index === -1) {
      return
    }
    setEditing(index)
    setText(name)
    setMarked(false)
    input.current?.focus()
  }

  // The field itself adds what is pasted to the end of the text, and saves it
  // right away.
  const onPaste = (e: ClipboardEvent) => {
    e.stopPropagation()
    const names = e.clipboardData.getData("text/plain").split(/[,\n]/)
    if (names.length > 1) {
      e.preventDefault()
      save([text, ...names])
    }
  }

  // What was written is saved also when the field closes in the middle.
  const saveText = useRef(() => {})
  saveText.current = () => text.trim() !== "" && save([text])
  useEffect(() => () => saveText.current(), [])

  const onKeyDown = (e: KeyboardEvent) => {
    const isEmpty = text === ""
    if (e.key === "Escape" && editing !== undefined) {
      e.preventDefault()
      e.stopPropagation()
      finish()
    } else if (e.key === "Backspace" && isEmpty) {
      // The field itself would delete the last name right away.
      e.stopPropagation()
      e.preventDefault()
      if (editing !== undefined) {
        save([])
      } else if (isMarked) {
        edit(value[value.length - 1])
      } else if (value.length > 0) {
        setMarked(true)
      }
    } else if (e.key === "Enter" && isEmpty && editing !== undefined) {
      e.preventDefault()
      save([])
    } else if (!["Shift", "Control", "Alt", "Meta"].includes(e.key)) {
      setMarked(false)
    }
  }

  const onClick = (e: MouseEvent) => {
    const pill = (e.target as Element).closest(".mantine-Pill-root")
    if (!pill || (e.target as Element).closest("button")) {
      return
    }
    const name =
      shown[
        [...e.currentTarget.querySelectorAll(".mantine-Pill-root")].indexOf(
          pill,
        )
      ]
    edit(name)
  }

  return (
    <div
      className="recipients"
      data-marked={isMarked || undefined}
      onClick={onClick}
      onPasteCapture={onPaste}
    >
      <TagsInput
        {...props}
        ref={input}
        value={shown}
        onChange={(names) => {
          const added = names.filter((name) => !shown.includes(name))
          if (added.length > 0) {
            save(added)
          } else {
            // A name was deleted with its own button.
            const kept = value.filter(
              (name, i) => i === editing || names.includes(name),
            )
            if (kept.length !== value.length) {
              if (editing !== undefined) {
                setEditing(kept.indexOf(value[editing]))
              }
              onChange(kept)
            }
          }
        }}
        searchValue={text}
        onSearchChange={setText}
        onKeyDown={onKeyDown}
        onBlur={() => {
          setMarked(false)
          if (editing !== undefined && text.trim() === "") {
            save([])
          }
        }}
        rightSectionPointerEvents="all"
        rightSection={
          text.trim() !== "" && (
            <Tooltip label={editing === undefined ? "הוספת השם" : "שמירת השם"}>
              <ActionIcon
                variant="light"
                color="primary"
                size={26}
                aria-label={editing === undefined ? "הוספת השם" : "שמירת השם"}
                // The field would save the text by itself when it's left.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => save([text])}
              >
                <Icon
                  icon={editing === undefined ? "plus" : "check"}
                  size={16}
                />
              </ActionIcon>
            </Tooltip>
          )
        }
      />
    </div>
  )
}

export default RecipientsInput
