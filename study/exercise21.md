# Which question helps the traveller?

**Researcher’s protocol and scoring key for the Pari 0.21 volunteer study**

Distribute only **Significance-study.html** and an assigned schedule number. Keep this protocol and the scoring key separate. **Significance-responses.csv** is a blank header. Development checks used scripted inputs and a simulated clock. No volunteer results are included.

## Research question

Can a reader identify the distinction that matters for a particular goal, and use it to choose an action? Compare symbolic text, a labelled geometric sign, and both forms together. The study specifically measures decisions under an explicitly supplied objective.

The traveller can take the Ferry or the Train. In each of four equally likely situations, a route earns 1 if it achieves the stated goal and 0 otherwise. A guide can answer one free question, giving the Flag or Bell signal as 0 or 1. The traveller then selects a route. Each item asks the reader which signal guarantees a correct choice and which route to choose for a specified reply about that signal.

Each reader sees the same twelve items once. Six pairs share their place, situations, signal values, reply number and available actions. Only the goal and the scores associated with it change. The useful question changes in every pair. The correct action changes in four pairs and stays the same in two. Do not disclose these design properties before testing.

| Code | Display |
|---|---|
| T | The symbolic declaration of the traveller’s choice |
| G | A labelled geometric sign encoding the same frame |
| D | The diagram followed by its declaration |

The diagram includes words and numerals. The comparison concerns layouts and geometric encoding. A text alternative repeats the declaration for accessibility. Document accommodations and consider screen-reader sessions separately. Differences in scrolling, zoom or screen size can affect elapsed time.

## Worked practice item

With early arrival as the goal, the four rows have signal pairs 00, 10, 01 and 11, in Flag then Bell order. Ferry wins in the first two rows and Train wins in the others.

- **Ask about the Bell.** A reply of 0 isolates two Ferry wins. A reply of 1 isolates two Train wins. Either Flag value leaves a possible Ferry win and a possible Train win.
- **Choose the Ferry if Bell is 0.** The winning action has score 1 in all remaining rows.
- **Check the importance of the question.** Without information either action earns 2 points over the four equally weighted situations. Asking about the Flag still gives 2 at best. Asking about the Bell and using its answer gives 4. The expected improvement is 2 divided by 4, or 0.5 per trip.

Every display specifies one question, zero question costs, four equal weights and the same two action names. This avoids asking readers to trade costs against benefits in the first pilot.

## Running a session

1. Recruit willing adult volunteers. Explain what is collected, who can access it, how it will be used and when the files will be deleted. Participation, saving a file and returning it are voluntary. No name is requested.
2. Shuffle schedules 1–36 before each block and assign the next unused number independently of reading ability. Record withdrawals, incomplete blocks and restarts. A complete block balances the design. Required sample size depends on the effects of interest and variation between readers.
3. Use comparable desktop displays and zoom. Have volunteers inspect all three practice formats. Confirm that the guide’s reply concerns the signal that would settle the choice. Give no feedback or hints on scored items.
4. Each item timer begins on reveal and ends on submitting both answers and a confidence rating. There is no time limit. Pauses between items are untimed. If the page becomes hidden during an item, its interruption flag is set. A visible page gives no guarantee of attention.
5. Invite participants to save and share their response files. Stopping clears answers in the page. Already downloaded files remain on the device. Each file represents one participant. Use distinct file codes for storage since schedules repeat. Keep any identifying information separate.

## Answer key

The reply in each row refers to the useful signal. Preserve the signal and route labels exactly when reading the returned CSV.

| Item | Place | Goal | Reply | Signal | Action |
|---|---|---|---|---|---|
| A | Orchard | Early arrival | 1 | Flag | Ferry |
| B | Harbour | Lower fare | 0 | Flag | Train |
| C | Grove | Lower fare | 1 | Bell | Ferry |
| D | Transit | Early arrival | 0 | Bell | Train |
| E | Coast | Early arrival | 0 | Flag | Ferry |
| F | Garden | Lower fare | 1 | Flag | Train |
| G | Harbour | Early arrival | 0 | Bell | Ferry |
| H | Orchard | Lower fare | 1 | Bell | Train |
| I | Transit | Lower fare | 0 | Flag | Ferry |
| J | Grove | Early arrival | 1 | Flag | Train |
| K | Coast | Lower fare | 0 | Bell | Ferry |
| L | Garden | Early arrival | 1 | Bell | Train |

Pair A with H, B with G, C with J, D with I, E with K, and F with L. At Orchard, for example, Flag identifies the route that arrives early. Bell identifies the route that costs less. In both cases the supplied reply is 1 and the four possible situations are unchanged. Applying the old answer to the new goal can cost the traveller the point.

## Allocation and checks

Index items A through L from 0 to 11. Divide the assigned number minus 1 by 3, taking quotient n and remainder r. Add n modulo 12 to each entry of 0, 1, 11, 2, 10, 3, 9, 4, 8, 5, 7, 6 to determine item order. For format order, start with TGDTDGTDGDTG and use 0, 1, 2 for T, G, D. Negate those codes for odd n, add r and reduce modulo 3. Schedule 1 presents ABLCKDJEIFHG in formats TGDTDGTDGDTG.

Each reader receives four trials per format, one for each combination of correct signal and action. For each goal, Flag and Bell are each correct three times, as are Ferry and Train. Six items specify reply 0 and six specify reply 1. Across the 36 schedules every item occurs once in each format and position combination. Each ordered pair of distinct items occurs three times as neighbours, and each ordered pair of distinct formats occurs 66 times as neighbours. Successive formats always differ.

## Analysis plan

Check for one schedule per respondent, 12 unique positions, the assigned item and format at each position, valid signal and route names, confidence from 1 to 5, nonnegative elapsed milliseconds and interruption codes of 0 or 1. Preserve raw files, record exclusions, and report incomplete sessions separately. Never substitute scripted answers for participant responses.

The primary endpoint is both answers correct on the same item. Calculate the proportion per participant for T, G and D. Compare D minus T and D minus G with paired uncertainty intervals. Resample whole participants to keep repeated decisions together. Count interrupted items in the primary accuracy outcome. Report number of participants, exclusions and item and order effects.

Secondary measures include signal accuracy, route accuracy when the chosen signal was correct, and the proportion of matched places where the reader selects the right signal for both goals. Check how often a correct first signal is repeated in error on the second goal at the same place. Pair members may use different formats. Keep matched-place outcomes separate from the primary comparisons. Report high-confidence errors and median uninterrupted elapsed time within each reader and format, including a sensitivity check restricted to correct trials.

There are four items per format per reader. The exact scores can reflect finding a pattern, following a rule or using a deeper model of the decision. The study cannot discriminate those private processes, certify understanding or establish how readers would choose when objectives are unknown. A later study could test costly questions, ask for a written reason and introduce cases where a change of goal leaves the same signal useful.

## Software test

Run `node engine/test-pilot21.js` from the extracted kit. It reconstructs every sign with lettering removed and a vocabulary key supplied, checks agreement with the text and the answer table, independently groups rows by each signal, compares the selected question with the engine and verifies all six goal pairs. It exercises 432 scripted trials across 36 schedules, including timing, page hiding, invalid input, voluntary saving and discard. These are software checks. No human responses were recorded.
