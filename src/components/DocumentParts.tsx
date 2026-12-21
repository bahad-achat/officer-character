import { ActionIcon, Button, Menu, TextInput, Tooltip } from "@mantine/core"
import { modals } from "@mantine/modals"
import { Fragment, memo, useEffect, useRef } from "react"
import {
  ADDED_PARTS,
  AddedPart,
  addedPartsParameter,
  canAddParts,
  createPart,
  getAddedParts,
  getPartEntries,
  insertPart,
  movePart,
  PartEntry,
} from "../documentParts"
import { OCDocument } from "../models"
import { isRichTextEmpty, parseRichText } from "../placeholders"
import { TemplateParameter } from "../typst"
import FormSection from "./FormSection"
import Icon from "./Icon"
import ParameterEditor from "./ParameterEditor"

const contentParameter = addedPartsParameter.children![1]

const toLetters = (text: string) => text.replace(/[^\p{L}\p{N}]/gu, "")

const isEmpty = ({ title, content }: AddedPart) => {
  const text = parseRichText(content ?? "")
  return !title?.trim() && (!content || (!!text && isRichTextEmpty(text)))
}

/** A thin line between two parts, where another one can be added. */
const InsertLine = ({ onClick }: { onClick: () => void }) => (
  <div className="insert-part">
    <Tooltip label="הוספת חלק כאן">
      <button type="button" onClick={onClick} aria-label="הוספת חלק כאן">
        <Icon icon="plus" size={16} />
      </button>
    </Tooltip>
  </div>
)

const AddedPartEditor = memo(
  ({
    part,
    isTutorial,
    isNew,
    canMove,
    change,
    move,
    duplicate,
    remove,
  }: {
    part: AddedPart
    isTutorial: boolean
    // It was just added, so its title is what's written next.
    isNew: boolean
    canMove: { up: boolean; down: boolean }
    change: (id: string, changes: Partial<AddedPart>) => void
    move: (id: string, direction: -1 | 1) => void
    duplicate: (id: string) => void
    remove: (id: string) => void
  }) => {
    const { id, title = "", content } = part
    const input = useRef<HTMLInputElement>(null)
    useEffect(() => {
      if (isNew) {
        input.current?.focus()
        input.current?.scrollIntoView({ block: "center" })
      }
    }, [])
    const name = title.trim() || "חלק חדש"
    return (
      <section className="added-part" aria-label={name}>
        <div className="added-part-head">
          <TextInput
            ref={input}
            className="added-part-title"
            aria-label="כותרת החלק"
            placeholder="כותרת החלק"
            value={title}
            onChange={(e) => change(id, { title: e.currentTarget.value })}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault()
                e.currentTarget
                  .closest(".added-part")
                  ?.querySelector<HTMLElement>(".ProseMirror")
                  ?.focus()
              }
            }}
          />
          <Tooltip label="הזזה למעלה">
            <ActionIcon
              onClick={() => move(id, -1)}
              disabled={!canMove.up}
              aria-label={`הזזת ${name} למעלה`}
            >
              <Icon icon="arrow-up" />
            </ActionIcon>
          </Tooltip>
          <Tooltip label="הזזה למטה">
            <ActionIcon
              onClick={() => move(id, 1)}
              disabled={!canMove.down}
              aria-label={`הזזת ${name} למטה`}
            >
              <Icon icon="arrow-down" />
            </ActionIcon>
          </Tooltip>
          <Menu position="bottom-end">
            <Menu.Target>
              <ActionIcon aria-label={`פעולות על ${name}`}>
                <Icon icon="ellipsis" />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item
                leftSection={<Icon icon="copy" />}
                onClick={() => duplicate(id)}
              >
                שכפול החלק
              </Menu.Item>
              <Menu.Item
                color="red"
                leftSection={<Icon icon="trash" />}
                onClick={() => remove(id)}
              >
                מחיקת החלק
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </div>
        <ParameterEditor
          p={contentParameter}
          isTutorial={isTutorial}
          hideLabel
          value={content}
          onChange={(content) => change(id, { content })}
        />
      </section>
    )
  },
  (a, b) =>
    a.part === b.part &&
    a.isTutorial === b.isTutorial &&
    a.canMove.up === b.canMove.up &&
    a.canMove.down === b.canMove.down,
)

/**
 * The fields of the document, divided like the document itself, with the parts
 * that were added to it in their places.
 */
const DocumentParts = ({
  document,
  parameters,
  isTutorial,
  updateDocument,
  updateParameter,
}: {
  document: OCDocument
  parameters: TemplateParameter[]
  isTutorial: boolean
  updateDocument: (
    getChanges: (current: OCDocument) => Partial<OCDocument>,
  ) => void
  updateParameter: (name: string, value: any, isDefault?: boolean) => void
}) => {
  const created = useRef<string>()

  const latest = useRef(document)
  latest.current = document
  const setParts = (
    getParts: (document: OCDocument) => AddedPart[] | undefined,
  ) =>
    updateDocument((current) => {
      const parts = getParts(current)
      return parts
        ? { parameters: { ...current.parameters, [ADDED_PARTS]: parts } }
        : {}
    })

  const insert = (after: PartEntry | undefined, part = createPart()) => {
    created.current = part.id
    setParts((current) => insertPart(current, after, part))
  }
  const change = (id: string, changes: Partial<AddedPart>) =>
    setParts((current) =>
      getAddedParts(current).map((part) =>
        part.id === id ? { ...part, ...changes } : part,
      ),
    )
  const move = (id: string, direction: -1 | 1) =>
    setParts((current) => movePart(current, id, direction))
  const duplicate = (id: string) => {
    const part = getAddedParts(latest.current).find((part) => part.id === id)
    if (part) {
      insert({ added: part }, { ...part, id: createPart().id })
    }
  }
  const remove = (id: string) => {
    const removeNow = () =>
      setParts((current) =>
        getAddedParts(current).filter((part) => part.id !== id),
      )
    const part = getAddedParts(latest.current).find((part) => part.id === id)
    if (!part || isEmpty(part)) {
      removeNow()
      return
    }
    modals.openConfirmModal({
      title: "מחיקת החלק",
      children: `למחוק את "${part.title?.trim() || "החלק"}" ואת מה שנכתב בו?`,
      labels: { confirm: "מחיקה", cancel: "ביטול" },
      confirmProps: { color: "red" },
      onConfirm: removeNow,
    })
  }
  const setHidden = (title: string, hidden: boolean) =>
    updateDocument(({ hiddenParts = [] }) => ({
      hiddenParts: [
        ...hiddenParts.filter((other) => other !== title),
        ...(hidden ? [title] : []),
      ],
    }))

  const entries = getPartEntries(document).filter(
    ({ part }) => !part || part.fields.length > 0,
  )
  const inParts = new Set(entries.flatMap(({ part }) => part?.fields ?? []))
  const others = parameters.filter(
    ({ name }) => !inParts.has(name) && name !== ADDED_PARTS,
  )
  const canAdd = canAddParts(document.type)

  const getEditor = (p: TemplateParameter, hideLabel?: boolean) => (
    <ParameterEditor
      key={`${document.type}/${p.name}`}
      p={p}
      isTutorial={isTutorial}
      hideLabel={hideLabel}
      value={document.parameters?.[p.name] ?? ""}
      onChange={(value, isDefault) => updateParameter(p.name, value, isDefault)}
    />
  )

  return (
    <>
      {others.length > 0 && (
        <FormSection title={inParts.size > 0 ? "פרטים" : "תוכן"}>
          {others.map((p) => getEditor(p))}
        </FormSection>
      )}
      {entries.map((entry) => {
        const { part, added } = entry
        const line = canAdd && (
          <InsertLine
            onClick={() =>
              setParts((current) => {
                const part = createPart()
                created.current = part.id
                const all = getPartEntries(current)
                const place = all.findIndex((other) =>
                  added
                    ? other.added?.id === added.id
                    : other.part === entry.part,
                )
                return place > 0
                  ? insertPart(current, all[place - 1], part)
                  : [
                      { ...part, before: entry.part?.title ?? added?.before },
                      ...getAddedParts(current),
                    ]
              })
            }
          />
        )
        if (added) {
          return (
            <Fragment key={added.id}>
              {line}
              <AddedPartEditor
                part={added}
                isTutorial={isTutorial}
                isNew={created.current === added.id}
                canMove={{
                  up: movePart(document, added.id, -1) !== undefined,
                  down: movePart(document, added.id, 1) !== undefined,
                }}
                change={change}
                move={move}
                duplicate={duplicate}
                remove={remove}
              />
            </Fragment>
          )
        }
        const { title, fields } = part
        const key = `${document.type}/${title}`
        if (document.hiddenParts?.includes(title)) {
          return (
            <Fragment key={key}>
              {line}
              <div className="hidden-part">
                <span>{title}</span>
                <small>לא מופיע במסמך</small>
                <Button
                  variant="subtle"
                  size="compact-sm"
                  onClick={() => setHidden(title, false)}
                >
                  החזרה
                </Button>
              </div>
            </Fragment>
          )
        }
        const own = parameters.filter(({ name }) => fields.includes(name))
        return (
          <Fragment key={key}>
            {line}
            <FormSection
              title={title}
              tools={
                canAdd && (
                  <Menu position="bottom-end">
                    <Menu.Target>
                      <ActionIcon aria-label={`פעולות על ${title}`}>
                        <Icon icon="ellipsis" />
                      </ActionIcon>
                    </Menu.Target>
                    <Menu.Dropdown>
                      <Menu.Item
                        leftSection={<Icon icon="plus" />}
                        onClick={() => insert(entry)}
                      >
                        הוספת חלק אחרי
                      </Menu.Item>
                      <Menu.Item
                        leftSection={<Icon icon="eye-off" />}
                        onClick={() => setHidden(title, true)}
                      >
                        הסרה מהמסמך
                        <div className="menu-note">מה שנכתב נשמר</div>
                      </Menu.Item>
                    </Menu.Dropdown>
                  </Menu>
                )
              }
            >
              {own.map((p) =>
                getEditor(
                  p,
                  own.length === 1 &&
                    !p.variadic &&
                    toLetters(p.label) === toLetters(title),
                ),
              )}
            </FormSection>
          </Fragment>
        )
      })}
      {canAdd && (
        <Button
          className="add-part"
          variant="light"
          leftSection={<Icon icon="plus" />}
          onClick={() => insert(undefined)}
        >
          הוספת חלק
        </Button>
      )}
    </>
  )
}

export default DocumentParts
