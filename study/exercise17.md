# Is the evidence sufficient?

**Researcher's protocol and scoring key for Pari 0.17**

Give each volunteer only **Evidence-study.html** and an assigned schedule number. Keep this document separate. The software check uses a simulated page, clock and responses. No volunteer data have been collected. Human comprehension remains an open question.

## Question

Can a reader apply the same evidence rule to a case before and after receiving one more report? Does presenting the rule in both forms improve accuracy relative to either form alone?

Every item presents a rule, five signed reports A to E with an origin for each, and the flagged pairs for that item. The first judgement uses only reports A to D. The second judgement includes E. The reader decides whether the rule permits a conclusion for either side, regardless of which side wins. The exercise has no information about the actual truth of a case. It measures application of a policy. It cannot establish whether the policy is good.

| Code | Presentation of the rule |
| --- | --- |
| T | Canonical four-line text with a grouping method and numerical conditions |
| G | Labelled diagram with merging paths, a support minimum, an opposition cap or open arrow, and the strict lead condition |
| D | Both expressions of the same rule, diagram above text |

The report table, flagged pairs and question wording are the same in all three presentations. The diagram has printed labels and an accessible text alternative. Screen reader delivery changes the contrast between formats. Record relevant adaptations. The longer combined format may require scrolling, particularly on small displays.

## Applying a rule

1. Group reports separately under **report**, by common origin under **origin**, or by either common origin or any flagged pair under **guarded**. Under guarded, follow links through intermediate reports. Every pair omitted from the list is explicitly unflagged for this exercise. The table supplies these states directly. The exercise does not ask readers to infer dependence from calibration data.
2. Count one vote for a unanimous group. A group containing both signs is silent. Ignore all links to E for the first judgement. Recompute groups from scratch for the second.
3. A tie means abstain. Otherwise the larger count is support. It must reach the minimum. The smaller count is opposition. It cannot exceed the stated cap. When the text omits the cap or the opposition track uses an open arrow, a strict lead is still required.
4. Select Yes when the rule permits a conclusion and No when it requires abstention. The reader gives a single confidence rating for the pair of answers.

## Running a session

1. Explain the study to willing adult volunteers and state who will see the responses, how they will be used and when they will be deleted. Participation and file return are optional. The page asks for no name and transmits nothing. It records schedule, position, item, format, both answers, confidence, elapsed milliseconds and an interruption flag.
2. Shuffle schedules 1 to 36 within each block. Assign the next unused number before the participant starts. Shuffle again before a later block. Keep the assignment independent of expectations about reading ability. Report incomplete blocks and dropouts. Balanced allocation alone does not determine statistical power.
3. Use comparable desktop displays and zoom. Allow time for all three versions of the worked example. In practice the links B–C and C–D produce one minus vote. Report A contributes one plus vote. E adds a separate plus vote and permits a conclusion. Give no feedback on scored items.
4. The timer starts on revealing an item and ends on submitting both answers and confidence. Timings include interaction and scrolling. Rest between items is untimed. The interruption flag records a hidden page during the item. It cannot capture every distraction. Ask about display, scrolling and strategies after the session.
5. Let the volunteer decide whether to download and return their CSV. Stopping clears responses held on the page. Previously downloaded files remain on the device. Store each returned file under a separate participant code. The schedule number can repeat across blocks.

## Scoring key

Each Y means sufficient evidence under the displayed rule, N means abstain. Tallies list plus votes first and minus votes second, excluding silent groups. The two columns show the original and revised tallies.

| Item | Unit | A to D | A to E | Answers | Reason |
| --- | --- | --- | --- | --- | --- |
| A · Orchard | Report | 3 to 1 | 4 to 1 | YY | The plus side meets the minimum and stays within the cap. |
| B · Harbour | Report | 2 to 2 | 3 to 2 | NN | A tie becomes a lead against two opponents, exceeding a cap of one. |
| C · Grove | Report | 4 to 0 | 4 to 1 | YN | One opposing vote exceeds the zero cap. |
| D · Transit | Report | 2 to 2 | 2 to 3 | NY | A third minus vote breaks the tie. |
| E · Coast | Origin | 2 to 1 | 2 to 1 | YY | E repeats the existing minus vote at R3. |
| F · Weather | Origin | 0 to 2 | 0 to 2 | NN | Only two origins support minus. Three are required. |
| G · Studio | Origin | 1 to 2 | 1 to 1 | YN | E makes origin R2 mixed, removing its minus vote. |
| H · Garden | Origin | 1 to 1 | 1 to 2 | NY | A new origin contributes a second minus vote. |
| I · Summit | Guarded | 1 to 0 | 1 to 0 | YY | A and B share an origin. The B–D flag makes that group mixed. C and later E cast one plus vote. |
| J · Foundry | Guarded | 1 to 0 | 1 to 1 | NN | The B–C flag links both original pairs. One plus vote falls short of the required two. |
| K · Aviary | Guarded | 0 to 2 | 0 to 1 | YN | The D–E flag connects opposite signs. The resulting silent group removes one minus vote. |
| L · Night | Guarded | 1 to 1 | 2 to 1 | NY | C and D share one vote because of the flag. E supplies a second plus vote. |

## Schedule and balance

Write the labels A to L as indices 0 to 11. Subtract 1 from the assigned number and divide by 3, obtaining the integer quotient n and remainder r. Add n modulo 12 to each entry in 0, 1, 11, 2, 10, 3, 9, 4, 8, 5, 7, 6 for the item order.

Start with TGDTDGTDGDTG. Encode T, G, D as 0, 1, 2. Negate the codes when n is odd, add r, reduce modulo 3 and convert back to letters. Schedule 1 gives ABLCKDJEIFHG in formats TGDTDGTDGDTG.

Every reader sees four items in each format, with all four correct answer pairs once per format. Over a complete block, each item appears once in each format at each position. Every ordered pair of distinct items appears three times as neighbours. Each ordered pair of different formats appears 66 times. Adjacent formats always differ. The unit types need not be balanced within a single reader's four trials of a format.

## Analysis plan

Use **Evidence-responses.csv** as the blank schema. Validate the single schedule, 12 positions, expected items and formats, Y or N answers, confidence 1 to 5, nonnegative elapsed times and interruption values of 0 or 1. Keep the raw files. Report exclusions and their reasons. Never replace a missing human answer with a scripted one.

The proposed primary outcome is joint correctness of both answers on each item. For each reader, divide correct pairs by four within each format. Compare D minus T and D minus G with paired uncertainty intervals. Resample whole readers to preserve within-reader dependence. Report the number of participants and usable pairs, results by item and position, and whether incomplete schedule blocks leave imbalances. Include interrupted trials in the main accuracy measure.

Secondary outcomes include separate initial and revised accuracy, errors at confidence 4 or 5, and how often a newly mixed group goes unnoticed in G or K. For speed, compare each reader's median elapsed time across formats after excluding interrupted trials. Also summarise times on jointly correct trials with usable counts. The two judgements have a fixed order and share reports. Treat their answers as paired. Four items per format give coarse estimates. A larger replication could use unfamiliar cases, more varied origin graphs and randomised question order.

## Software check

Run `node test-pilot17.js` from the kit's engine directory. The test reads both forms and strips diagram text to check the geometry. It independently computes the connected groups and votes for both questions in all 12 scored items and practice, then compares the results with Census17. It simulates 432 item submissions across 36 schedules and checks timing, interruption, invalid inputs, export and discard. It does not assess live browser layout or supply evidence about people.
