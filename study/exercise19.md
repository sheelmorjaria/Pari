# Which claims can these rules prove?

**Researcher’s protocol and scoring key for Pari 0.19**

Give each volunteer only **Limit-study.html** and an assigned schedule number. Keep this protocol separate. The supplied **Limit-responses.csv** has a header and no responses. All development checks used a simulated document, responses and clock. No human comprehension or live layout measurements are available.

## Question

Can readers separate a claim’s truth in one interpretation from its derivability by a specified proof procedure? Do readers distinguish them more accurately with the symbolic and geometric forms together than with either form alone?

Each reader sees 12 scored systems with three atoms, two rules and one query. Each query is a single signed atom. The reader judges whether that query is true in the indicated world, then whether the facts and forward rules establish the claim, its opposite or neither. Every supplied world satisfies its system’s facts and rules. A researcher may know that all compatible worlds agree about a claim, but the proof question concerns only what the specified forward steps can derive.

| Format | What appears |
| --- | --- |
| T | Symbolic text |
| G | A labelled geometric sign |
| D | The same sign and symbolic text together |

All three forms contain the same world, facts, rules and query. The labelled signs include an accessible textual description. Record accommodations and consider analysing screen-reader sessions separately. The diagram and the combined form occupy more space than the declaration alone. Screen size and scrolling may influence response time.

## Reading the system

1. The world assigns a sign to each atom. A positive sign is a plain letter in text or a plus inside a circle in the drawing. A negative sign is written with ! or shown by a minus inside a square. The tick beneath each tile repeats the letter’s position from A at the left to H at the right.
2. A query is true in the supplied world precisely when its full sign and letter occur on the World line. Thus !B is true in a world with !B, and false in a world with B.
3. To compute provability, start again with Facts alone. For a rule, all signed premises to the left of its arrow must appear in the working list. Add the signed conclusion on the right, reusing any previous results. Repeat until the list stops changing. The final list is the forward closure. The World line cannot seed this list.
4. A proof can establish the claim, establish the opposite or establish neither. No item derives both. The proof procedure cannot assume extra premises, reverse an implication, infer a negative sign from a missing positive one or reason by cases. A single negative answer on truth does not imply a proof of the opposite.

## Running a session

1. Explain who will have access, how results will be used and when files will be deleted. Work with willing adult volunteers. Participation, saving and returning the file are optional. The page works offline and asks for no name. Record any participant code separately and avoid identifying labels in filenames.
2. Shuffle schedule numbers 1 to 36 before each block. Assign the next unused number before the session, independently of reading skill. Record withdrawals and incomplete blocks. Schedule balance alone does not determine adequate sample size.
3. Use comparable desktop displays and zoom. Let readers inspect the three versions of practice. In practice, C is true in the world. The facts give A, and the first rule adds !B. With only A and !B, the second rule cannot fire. The proof establishes neither C nor !C. Give no correctness feedback during the scored trials.
4. The clock runs from revealing an item until submitting both answers and the confidence rating. Rest between items is untimed. Switching to another page sets an interruption flag if the document becomes hidden. Other distractions may be missed. Ask about strategies, distractions and display after the exercise.
5. The volunteer decides whether to download a CSV and share it. Stop and discard clears responses still in the page. Files already downloaded remain on the device. Store returned files under distinct participant codes because schedule numbers repeat in later blocks.

## Scoring key

The first code is Y for true in the indicated world or N for false. The second code is Y for a forward proof of the claim, O for a proof of its opposite or U for neither proof. Here the world is written as three bits in A, B, C order, with 1 for true and 0 for false. The two response columns are separate in the exported file.

| Item | World | Initial facts | Forward closure | Ask | Truth | Proof |
| --- | --- | --- | --- | --- | --- | --- |
| A · Orchard | 111 | C | C, B, A | A | Y | Y |
| B · Harbour | 101 | none | empty | C | Y | U |
| C · Grove | 000 | !C | !C, !B | B | N | O |
| D · Transit | 100 | A | A | C | N | U |
| E · Coast | 100 | A | A, !C, !B | !B | Y | Y |
| F · Weather | 011 | C | C | !A | Y | U |
| G · Studio | 111 | A, B | A, B, C | !C | N | O |
| H · Garden | 010 | B | B | A | N | U |
| I · Summit | 010 | !A, B | !A, B, !C | !C | Y | Y |
| J · Foundry | 111 | C | C | B | Y | U |
| K · Aviary | 100 | !C | !C, !B, A | !A | N | O |
| L · Night | 011 | C | C | !B | N | U |

Item B illustrates a proof gap. Both possible signs of A imply C, yet neither sign of A is a fact. Item F has mutually supporting rules without a starting premise for either. In H, anyone reasoning by contraposition could infer !A from B and the rule taking A to !B. The displayed forward procedure cannot. In J, a reader who reverses the rule taking B to C might claim a proof of B. Probe these specific errors separately from the total score.

## Allocation and balance

Index A to L from 0 to 11. Divide the assigned number minus 1 by 3, taking integer quotient n and remainder r. Add n modulo 12 to every entry in 0, 1, 11, 2, 10, 3, 9, 4, 8, 5, 7, 6 to get item order. For format order, start with TGDTDGTDGDTG. Use 0, 1, 2 for T, G, D. Negate the codes when n is odd, then add r and reduce modulo 3. Schedule 1 gives ABLCKDJEIFHG in formats TGDTDGTDGDTG.

Each participant sees four trials in each format, one for every answer combination YY, YU, NO and NU. Each of the six signed queries occurs twice across all formats. In a complete block each item occurs once in each format at each position. Every ordered pair of distinct items occurs three times as neighbours, and each ordered pair of distinct formats occurs 66 times. Successive formats differ. The schedule does not guarantee equal difficulty of items within each format for an individual reader. Half of all proof answers are U. Report response tendencies and avoid giving the answer balance to participants.

## Analysis plan

Check the header against **Limit-responses.csv**. Validate one schedule per file, 12 unique positions, expected item and format codes, truth Y or N, proof Y, O or U, confidence from 1 to 5, nonnegative elapsed milliseconds and interruption values of 0 or 1. Preserve raw files and document exclusions. Never replace missing responses with scripted values.

The proposed primary outcome is both answers correct on the same trial. Within each participant and format, divide correct pairs by four. Estimate paired differences D minus T and D minus G with uncertainty intervals. For resampling, draw whole participants to keep the repeated judgements together. Report sample size, counts, incomplete blocks and results by item and serial position. Include interrupted items in the primary accuracy measure.

Report truth and proof scores separately as secondary outcomes. In particular count how often readers assign proof to true but unproved claims, or proof of the opposite to false but unrefuted claims. Tabulate errors at confidence 4 or 5. Compare participant-level median times by format on uninterrupted trials. Report a second speed summary restricted to correct pairs with usable counts. With only four items per format, individual estimates are coarse. A larger study could vary inference depth, include unfamiliar vocabularies and ask readers to distinguish actual truth from truth across all compatible worlds.

## Software verification

From the extracted engine directory run `node test-pilot19.js`. The software reconstructs the systems from the declaration and from the diagram with its lettering removed. It compares the assigned world against every fact and rule and obtains forward closure by intersecting all closed supersets of facts. These independent checks cover both judgements for all 12 items and practice. Simulated sessions exercise 432 trials over 36 schedules, including order, timing, interruption, invalid input, voluntary export and discard. No volunteers took part in these software checks.
