import { Button, Menu } from "@mantine/core"
import { getPartEntries } from "../documentParts"
import type { OCDocument } from "../models"
import Icon from "./Icon"

interface Props {
  document: OCDocument
  addPart: () => void
  setHidden: (title: string, hidden: boolean) => void
  removeAdded: (id: string) => void
}

/**
 * The parts of the document, on the page itself: those of its template are
 * taken out and brought back, and new ones are added and deleted.
 */
const PartsMenu = ({ document, addPart, setHidden, removeAdded }: Props) => {
  const entries = getPartEntries(document).filter(
    ({ part }) => !part || part.fields.length > 0,
  )
  const shown = <Icon icon="check" size={16} />
  // The names stay in one column, with or without the mark.
  const notShown = <span className="parts-menu-gap" />

  return (
    <Menu position="bottom-start" closeOnItemClick={false}>
      <Menu.Target>
        <Button
          className="ribbon-parts"
          variant="subtle"
          color="gray"
          size="compact-sm"
          leftSection={<Icon icon="paragraph" size={16} />}
        >
          חלקים
        </Button>
      </Menu.Target>
      <Menu.Dropdown className="parts-menu" mah={380}>
        <Menu.Label>חלקי המסמך</Menu.Label>
        {entries.map(({ part, added }) => {
          if (added) {
            const title = added.title?.trim() || "חלק בלי כותרת"
            return (
              <Menu.Item
                key={added.id}
                leftSection={shown}
                rightSection={<span className="parts-menu-action">מחיקה</span>}
                aria-label={`מחיקת החלק ${title}`}
                onClick={() => removeAdded(added.id)}
              >
                {title}
              </Menu.Item>
            )
          }
          const isHidden = document.hiddenParts?.includes(part.title) ?? false
          return (
            <Menu.Item
              key={part.title}
              role="menuitemcheckbox"
              aria-checked={!isHidden}
              data-hidden={isHidden || undefined}
              leftSection={isHidden ? notShown : shown}
              rightSection={
                <span className="parts-menu-action">
                  {isHidden ? "החזרה" : "הסרה"}
                </span>
              }
              onClick={() => setHidden(part.title, !isHidden)}
            >
              {part.title}
            </Menu.Item>
          )
        })}
        {entries.length > 0 && <Menu.Divider />}
        <Menu.Item
          leftSection={<Icon icon="plus" size={16} />}
          closeMenuOnClick
          onClick={addPart}
        >
          הוספת חלק
        </Menu.Item>
        {entries.some(({ part }) => part) && (
          <div className="parts-menu-note">
            מה שנכתב בחלק שהוסר נשמר, ואפשר להחזיר אותו.
          </div>
        )}
      </Menu.Dropdown>
    </Menu>
  )
}

export default PartsMenu
