#let plan-approval-instructional(
  main-mission: "",
  responsibility: "",
  success: "",
  why: "",
  challenges: "",
  strengths-and-weaknesses: "",
  team-state: "",
  my-context: "",
  relevant-context: "",
  target-1: "",
  target-2: "",
  target-3: "",
  how-1: "",
  how-2: "",
  how-3: "",
  how-4: "",
  how-5: "",
  how-6: "",
  goal-1: "",
  goal-2: "",
  goal-3: "",
  goal-4: "",
  goal-5: "",
  goal-6: "",
  challenge-1: "",
  challenge-2: "",
  challenge-3: "",
  challenge-4: "",
  challenge-5: "",
  challenge-6: "",
  content-opening: "",
  time-opening: "",
  elements-opening: "",
  content-body: "",
  time-body: "",
  elements-body: "",
  content-end: "",
  time-end: "",
  elements-end: "",
  general-question: "",
  advancing-questions: "",
  arguments-for: "",
  arguments-against: "",
  ..ignored,
) = [
  #plan-approval(
    main-mission: main-mission,
    responsibility: responsibility,
    success: success,
    why: why,
    challenges: challenges,
    strengths-and-weaknesses: strengths-and-weaknesses,
    team-state: team-state,
    my-context: my-context,
    relevant-context: relevant-context,
    target-1: target-1,
    target-2: target-2,
    target-3: target-3,
    how-1: how-1,
    how-2: how-2,
    how-3: how-3,
    how-4: how-4,
    how-5: how-5,
    how-6: how-6,
    goal-1: goal-1,
    goal-2: goal-2,
    goal-3: goal-3,
    goal-4: goal-4,
    goal-5: goal-5,
    goal-6: goal-6,
    challenge-1: challenge-1,
    challenge-2: challenge-2,
    challenge-3: challenge-3,
    challenge-4: challenge-4,
    challenge-5: challenge-5,
    challenge-6: challenge-6,
  )

  #pagebreak()

  #enum(
    enum.item(5)[
      אם ההתנסות היא הדרכתית יש למלא את הפורמט הבא - אופן התנהלות השיעור/התנסות

      #table(
        columns: (1fr, 3fr, 1fr, 2fr),
        [*השלב בשיעור*], [*התוכן המועבר*], [*הזמן המוקצה*], [*עזרי ההדרכה*],
        [פתיחה], [#content-opening], [#time-opening], [#elements-opening],
        [גוף], [#content-body], [#time-body], [#elements-body],
        [סיכום], [#content-end], [#time-end], [#elements-end],
      )

      *עץ דיון*

      *שאלה כללית:*

      #general-question

      *שאלות מקדמות:*

      #advancing-questions

      *טיעונים בעד:*

      #arguments-for

      *טיעונים נגד:*

      #arguments-against
    ],
  )
]