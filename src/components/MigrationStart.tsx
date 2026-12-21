import { Alert, Anchor } from "@mantine/core"
import { canonical, getLocalStorageCopy } from "../utilities"
import Icon from "./Icon"

const MigrationStart = () => {
  if (
    window.location.host === canonical ||
    // A copy of the site that is only for testing, in an address of its own.
    import.meta.env.VITE_TEST_SITE ||
    window.location.hostname === "localhost"
  ) {
    return <></>
  }

  return (
    <Alert
      flex="none"
      mt="xs"
      color="yellow"
      icon={<Icon icon="exclamation" />}
    >
      <p>
        האתר עבר לכתובת אחרת!{" "}
        <Anchor
          fz="inherit"
          onClick={() => {
            navigator.clipboard.writeText(JSON.stringify(getLocalStorageCopy()))
            window.location.href = `https://${canonical}/finish-migration`
          }}
        >
          אנא לחצו כאן כדי להעביר את הנתונים.
        </Anchor>
      </p>
    </Alert>
  )
}

export default MigrationStart
