import { Anchor } from "@mantine/core"
import { chooseOldSite, OLD_SITE_URL } from "../oldSite"

/** Both sites share the same documents, and the choice is remembered. */
const OldSiteLink = () => (
  <p className="old-site">
    מעדיפים את העיצוב הקודם?{" "}
    <Anchor href={OLD_SITE_URL} fz="inherit" onClick={chooseOldSite}>
      מעבר לאתר הישן
    </Anchor>
  </p>
)

export default OldSiteLink
