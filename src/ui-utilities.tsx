import { notifications } from "@mantine/notifications"
import Icon from "./components/Icon"

export const showSuccessMessage = (successMessage: string) => {
  notifications.show({
    title: "הפעולה בוצעה",
    color: "green",
    icon: <Icon icon="check" />,
    message: successMessage,
  })
}

export const showFailureMessage = (failureMessage: string) => {
  notifications.show({
    title: "משהו השתבש",
    color: "red",
    icon: <Icon icon="exclamation" />,
    message: failureMessage,
  })
}

export const showSuccessOrFailure = async (
  p: Promise<boolean>,
  successMessage: string,
  failureMessage: string,
) => {
  const success = await p
  if (success) {
    showSuccessMessage(successMessage)
  } else {
    showFailureMessage(failureMessage)
  }
  return success
}
