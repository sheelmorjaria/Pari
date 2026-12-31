# Pari 0.6  /  Offline reading study

**Research question.** When someone reads a change, a test or a vocabulary mapping, does seeing the statement and its corresponding diagram together improve accuracy over each form alone? Which wrong interpretations survive both presentations?

**Status.** The accompanying tests exercise the software using scripted responses. They supply no evidence of human comprehension. The study and analysis files open locally in a modern browser. No registration, web server, package install or network connection is needed.

## Before inviting readers

1. Designate a facilitator. Set a contact address, study purpose, eligibility, voluntary participation terms, withdrawal procedure, data location, access list and deletion date. Give this information to each volunteer before the consent screen. Follow any applicable institutional review procedures.
2. Choose an adult volunteer group and a stopping point in advance. A first complete pilot cycle uses 18 people. That size balances the materials. Statistical power for a given effect requires a separate calculation. Record how volunteers were recruited, how many started, how many stopped and how many exported. Keep this tally separate from responses.
3. Use one device setup where possible. Aim for a landscape screen of at least 1,100 CSS pixels wide, with readable labels and both columns visible together. A narrow screen stacks the columns and can require scrolling. This visual pilot depends on seeing arrows and labels. It has no validated equivalent for nonvisual access. Ask privately if the presentation is usable and explain that anyone can decline or stop.
4. Try the entire workflow with a facilitator before collecting data. Keep any rehearsal exports in a separate location. Never import them with volunteer responses. Keep the 0.3 and 0.6 studies separate.

## Allocate conditions

Use one shuffled set of unique numeric codes for each consecutive group of 18 readers. For example, write the integers 1 through 18 on identical slips, mix them, and draw one without replacement per reader. Use 19 through 36 for the next group. Avoid names, initials, dates of birth, employee numbers and codes connected to other records. Do not reuse a code for a different reader.

| Display | What varies |
|---|---|
| A · Text | A short controlled statement for each operation |
| B · Diagram | Directed links with name and relation labels, signs, number tiles and mapping symbols |
| C · Paired | The same operations in both displays, with text on the left on wide screens |

The question, instructions and response options stay in English in all conditions. Only the record changes format. These are purpose-built reading stimuli, not screenshots of the workbench. In the paired condition, duplication, layout and attention can all affect performance. The study tests the combined presentation as a whole.

Each code selects one of six orders of A, B and C and one of three rotations of the item variants. All 18 combinations occur once in every complete cycle. Every reader sees each of the 18 main items just once. Each of the six items in a block comes from a different family. Within a block the order is shuffled deterministically from the code. Over a cycle, each item appears twice in each combination of format and block position.

## Run one session

Open **Pari-0.6-Study.html**. Read the following invitation in a neutral tone.

> We are comparing ways to show instructions and information. The activity takes about 10 to 15 minutes. You can rest between parts or stop at any time. Please work alone, without outside aids. If something on the screen is hard to see, tell me. I can help with the controls. I will leave the answers to you.

Let the volunteer enter the assigned code and decide whether to consent. Four lessons and three practice questions come first. Only the practice questions give feedback. Do not coach or explain scored items. There is no deadline. The participant answers 18 main questions and rates confidence in each answer from 0 to 100% in steps of 25 points.

| Task | Distinction under test |
|---|---|
| Edits | Withdrawal of support versus an explicit denial |
| Stock changes | A comparison after adding or subtracting a quantity |
| Two tests | Agreement or disagreement between tests of the same claim |
| Test and rule | A false premise versus denial of a downstream conclusion |
| Mapping | Correct direction, target and sign after simultaneous renaming |
| Mapping and rule | Inference after the incoming name has been aligned |

Six optional comparison items follow. Three agree exactly and three contain a change. Readers judge the operations themselves, even if different operations give the same final result. Analyse this block separately because it explicitly directs attention to errors and is optional.

The participant can stop and discard at any point before saving. Saving requires an explicit choice at completion. The participant can decline the optional block or end it early to keep the 18 main items alone. Check that the requested CSV is present before clearing the tab. Closing or reloading the page loses unsaved responses. Clear the session before another volunteer uses the device. Remove extra downloads after moving the export to the agreed storage location.

## Data handling

Files are coded, and the session code and response pattern can distinguish readers. Keep raw CSVs private. The study collects no names, email addresses, audio, video or free-text answers. Response time is measured in milliseconds from the first scheduled frame to the answer, before the confidence choice. A flag marks the tab becoming hidden or the participant opening the stop dialog during that interval. Other distractions can go undetected. The analyst should retain original files without spreadsheet conversions and use one export per code.

**Pari-0.6-Analysis.html** reads only the selected local CSVs. Select all files for one cohort together. A fresh selection replaces the previous set. The importer checks version, schedule, item key, responses, scores and allowed field values. Duplicate valid codes are all set aside. Investigate those files before deciding which, if any, can be retained. Format checks cannot prove a response came from a genuine volunteer. Clear the report when finished. If printing, turn off browser headers and footers that could show local paths.

## Plan the analysis before collection

- Use paired minus text and paired minus diagram accuracy in percentage points as the two primary contrasts. Compute within each reader and then average over readers. Count “I’m unsure” as incorrect and also report its frequency. A positive mean in both contrasts is a descriptive result for these materials. Report both differences even if only one favours pairing.
- Inspect the order-by-rotation table, incomplete participation and file exclusions. The exploratory intervals resample whole readers within presentation order. A missing interval does not imply zero uncertainty. These intervals treat the items as fixed and do not adjust for multiple contrasts. For confirmation, plan a larger new sample and varied new items with prespecified reader and item effects.
- Review time on correct answers, visibility flags and confidence alongside accuracy. Report the default timing analysis excluding flagged trials and a sensitivity analysis with them included. Correct-only timing can compare different subsets of readers. The task breakdown contains one item per reader per format, so use it to identify promising revisions.
- For a given item, multiply the text and diagram proportions choosing each *same substantive wrong answer*, then add those products. Include unsure responses in the denominators and exclude them from matches. Average equally across items that have both formats. This estimates how often **two different readers** make the same mistake. It cannot reveal how one person would respond to both versions of the same item. Low overlap can also occur when either form is easy. Examine it beside both accuracies and the actual paired result.
- Review agreement checks separately, including false alarms on equal displays and missed differences on unequal ones. Consider learning, order, repeated task structure, layout and self-selection before attributing a difference to reduced ambiguity.

## Software checks

With Node.js, run `node study6-test.js` from the directory containing that file. Pass the path to the kit’s `engine/pari.js` as a further argument to verify the 21 practice and main answers against the reasoning engine. The script looks for both HTML files in its own directory or either of the two parent directories. It does not read volunteer files or save response data. Its in-memory synthetic sessions exercise all 18 schedules, both export lengths, confidence, interruption flags, report generation, duplicate and malformed input checks, and known shared-error cases. The script uses simulated controls. A live browser session and feedback from real volunteers are separate checks.
