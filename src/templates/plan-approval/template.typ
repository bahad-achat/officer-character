#let plan-approval(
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
  ..ignored,
) = [
  + *משימה*
    + *מה היא משימתך העיקרית בהתנסות ואיך את/ה תופס/ת אותה?*

      #main-mission
    + *מה נמצא תחת אחריותך לאור הגדרת התפקיד בהתנסות ומרכיביו?*

      #responsibility
    + *מה תגדיר/י כהצלחה במשימה?*

      #success
  + *מנהיג/ה*
    + *למה את/ה חושב/ת שקיבלת את ההתנסות?*

      #why
    + *על אילו יעדים מיעדיך האישיים היית רוצה לשים דגש כחלק מעמידה במשימה? (הוסף לטבלה המצורפת)*

      *כיצד תחזק/י אותם במהלך ההתנסות?*

      *יש להתייחס ליעד אחד מיעדיך האישיים אשר הצבת בתחילת ההכשרה + 2 יעדים מקצועיים התואמים את אופי ההתנסות.*

      #table(
        columns: (1fr, 1fr, 1fr, 1fr),
        [*מטרה*], [*יעדים*], [*אתגרים שאני צופה בעמידה ביעד*], [*איך אדע אם היעד מקדם אותי למטרה?*],
        table.cell(rowspan: 2)[1. #target-1], [#goal-1], [#challenge-1], [#how-1], [#goal-2], [#challenge-2], [#how-2],
        table.cell(rowspan: 2)[2. #target-2], [#goal-3], [#challenge-3], [#how-3], [#goal-4], [#challenge-4], [#how-4],
        table.cell(rowspan: 2)[3. #target-3], [#goal-5], [#challenge-5], [#how-5], [#goal-6], [#challenge-6], [#how-6],
      )
    + *מה יהיו נקודות האתגר שלך במשימה?*

      #challenges
    + *כיצד החוזקות שלך יבואו לידי ביטוי בביצוע המשימה? כיצד הן מסייעות לך להתגבר על נקודות האתגר שלך?*

      #strengths-and-weaknesses
  + *מונהגים*
    + *מה מצב הצוות בנקודת זמן זו? מה הצוות צריך כדי לצלוח את המשימה?*

      התייחס/י לנקודות האתגר והחוזקה של *הצוות*

      #team-state
  + *הקשר*
    + *באילו תנאים תקיים/י את ההתנסות? (לדוגמה, מצב הצוות/פלוגה, נושא השבוע, תורנויות)*

      #my-context
    + *מה בסביבה עלול לסייע לך ומה עשוי לעכב אותך בהצלחתך? (התייחס/י לכל גורם משפיע)*

      #relevant-context
]