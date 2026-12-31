# How does this rule handle uncertainty?

**Researcher’s protocol and scoring key for Pari 0.18**

Give a volunteer only **Foundation-study.html** and an assigned schedule number. Keep this protocol separate. All checks used a simulated document, responses and clock. The study contains no volunteer data. Human comprehension and live browser layout remain untested.

## Question

How accurately do readers apply a reasoning standard to absent and contradictory evidence? Does combining a labelled geometric sign and a symbolic declaration improve joint accuracy relative to either representation on its own?

Each reader receives 12 items. An item contains one standard, one claim and two independent cases about the same proposition P. One case has no reports. In the other case, one report supports P and one opposes it. Their order varies. Each case starts from scratch, and the formula stays the same across both cases. The two judgements test whether a reader can use the standard. A correct answer establishes neither the truth of P nor the appropriateness of the standard.

| Code | Representation of the rule |
| --- | --- |
| T | Four lines of symbolic text |
| G | A labelled diagram with paired evidence slots, paths and output gates |
| D | Diagram and symbolic text together |

Every version of an item uses the same claim, plain-language gloss, evidence table, questions and controls. The diagram includes printed words and a textual accessibility description. Screen-reader presentation changes the comparison. Report adaptations and consider analysing them separately. The combined form uses more screen space, and scrolling may affect timing.

## Applying the rule

1. Use the missing-evidence policy for the no-report case. **Gap** leaves both slots empty. **False** gives negative support only. **Split** creates two alternatives, P positive only and P negative only.
2. Separately apply the conflict policy to opposing reports. **Both** gives positive and negative support together. **Split** explores the same two alternatives as above. **Stop** immediately withholds an answer.
3. Evaluate the whole claim within each alternative. P keeps its signs. !P reverses them. When P has just one sign, P or its opposite gives positive support and P and its opposite gives negative support. For all four claims, a gap remains a gap, and simultaneous support for both signs remains both. Where the policy splits, retain only signs common to every alternative after evaluating the claim.
4. **Record** expresses any resulting sign pattern. **Decide** reports a result only for a single sign. The five answer choices are T for positive only, F for negative only, B for both signs, N for neither sign, and ? for a withheld answer. The question mark is a specific output of the standard. Volunteers express personal uncertainty through the confidence rating.

## Running a session

1. Explain the task to willing adult volunteers. Say who will see responses, how they will be used and when they will be deleted. Taking part and returning a file are optional. The page runs offline without a name field. It records schedule, position, item, format, both answers, confidence, elapsed milliseconds and an interruption flag.
2. Shuffle schedules 1 to 36 within each block. Assign the next unused number before each session, independently of expected reading ability. Shuffle again before a later block. Record incomplete blocks and dropouts. A balanced allocation does not determine statistical power.
3. Use comparable desktop displays and zoom. Allow time to view all three versions of practice. For P or its opposite, a gap stays empty and is recorded as N. Splitting the opposing reports produces positive support in each branch and gives T. Give no feedback on scored answers.
4. The timer runs from revealing the item to submitting both answers and confidence. It includes scrolling and button use. Rest between items is untimed. A hidden page sets the interruption flag for the current item. This flag cannot capture all distraction. Ask about distractions, display and strategies after the session.
5. Let each reader choose whether to download and return the CSV file. Stopping clears responses on the page. Files already downloaded remain on the device. Store returns under distinct participant codes as schedule numbers can repeat across blocks.

## Scoring key

Each answer pair is in **display order**. The columns marked Missing and Conflict give input policies. For the order column N denotes no reports and B denotes opposing reports. In the answer column the symbols have the output meanings above. In formulas OR and AND stand for the vertical bar and ampersand shown on the page.

| Item | Profile | Claim | Missing | Conflict | Output | Order | Answers |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A · Orchard | L02 | P | gap | stop | decide | BN | ?? |
| B · Harbour | L09 | !P | split | both | record | BN | BN |
| C · Grove | L15 | P OR !P | false | both | record | NB | TB |
| D · Transit | L08 | P AND !P | split | stop | decide | NB | F? |
| E · Coast | L17 | P | false | split | record | NB | FN |
| F · Weather | L14 | !P | false | stop | decide | BN | ?T |
| G · Studio | L06 | P OR !P | gap | split | decide | BN | T? |
| H · Garden | L03 | P AND !P | gap | both | record | NB | NB |
| I · Summit | L13 | P | false | stop | record | BN | ?F |
| J · Foundry | L11 | !P | split | split | record | BN | NN |
| K · Aviary | L12 | P OR !P | split | split | decide | NB | TT |
| L · Night | L04 | P AND !P | gap | both | decide | NB | ?? |

Items H and L share the same input policies, formula and case order. The output policy changes. In H the standard can report N and B. In L it withholds both answers. J and K both split each input. For J the two branches disagree on !P and share no sign. For K each branch supports P or its opposite. This contrasts evaluating each complete alternative with combining evidence before evaluation.

## Schedule and balance

Write the labels A to L as indices 0 to 11. Subtract 1 from the assigned number and divide by 3, obtaining the integer quotient n and remainder r. Add n modulo 12 to each entry in 0, 1, 11, 2, 10, 3, 9, 4, 8, 5, 7, 6 for the item order.

Start with TGDTDGTDGDTG. Encode T, G, D as 0, 1, 2. Negate the codes when n is odd, add r, reduce modulo 3 and convert back to letters. Schedule 1 gives ABLCKDJEIFHG in formats TGDTDGTDGDTG.

Every reader sees four items in each format, with all four formulas once per format. Over a complete block, each item appears once in each format at each position. Every ordered pair of distinct items appears three times as neighbours. Each ordered pair of different formats appears 66 times. Adjacent formats always differ. Each input policy appears four times across the 12 items for its dimension. Both output policies occur six times, and each case order occurs six times. These counts need not balance within any single format for a given reader. Correct answers have unequal frequencies.

## Analysis plan

Use **Foundation-responses.csv** as the blank schema. Validate the single schedule, 12 positions, expected items and formats, T, F, B, N or ? answers, confidence 1 to 5, nonnegative elapsed times and interruption values of 0 or 1. Keep the raw files. Report exclusions and their reasons. Never replace a missing human answer with a scripted one.

The proposed primary outcome is joint correctness of both answers on each item. For each reader, divide correct pairs by four within each format. Compare D minus T and D minus G with paired uncertainty intervals. Resample whole readers to preserve within-reader dependence. Report the number of participants and usable pairs, results by item and position, and whether incomplete schedule blocks leave imbalances. Include interrupted trials in the main accuracy measure.

Secondary outcomes include accuracy by evidence type, errors at confidence 4 or 5, and how often N and ? are mistaken for each other. For speed, compare each reader's median elapsed time across formats after excluding interrupted trials. Also summarise times on jointly correct trials with usable counts. The two judgements share a formula and rule. Treat their answers as paired. Four items per format give coarse estimates. A larger replication could use unfamiliar cases, more than one proposition and varied source reliability.

## Software check

Run `node test-pilot18.js` from the kit's engine directory. The test reads both forms and strips diagram text to check the geometry. It independently computes the branch results and output decisions for both questions in all 12 scored items and practice, then compares the results with Logic18. It simulates 432 item submissions across 36 schedules and checks timing, interruption, invalid inputs, export and discard. It does not assess live browser layout or supply evidence about people.
