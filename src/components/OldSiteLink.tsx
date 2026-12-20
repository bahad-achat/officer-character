import { Anchor } from "@mantine/core"
import { setLocalStorage } from "../hooks"

/** Both sites share the same documents, and the choice is remembered. */
const OldSiteLink = () => (
  <p className="old-site">
    מעדיפים את העיצוב הקודם?{" "}
    <Anchor
      href="/old/index.html"
      fz="inherit"
      onClick={() => setLocalStorage("Site Version", "old")}
    >
      מעבר לאתר הישן
    </Anchor>
  </p>
)

export default OldSiteLink
