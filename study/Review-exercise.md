# Can readers tell which change the evidence supports?

This file is the researcher's protocol and scoring key. Give participants only **Review-study.html** and an assigned schedule number. Keep this key separate until everyone has finished. All packaged checks used simulated input and a scripted clock. There are no human observations, timing results or live browser measurements.

## Question and design

Can readers distinguish a missing measurement, a misplaced category boundary, a new logical operation and an inadequate validation procedure? The pilot compares the interpretation of written proposals with the interpretation of labelled geometric proposals. Every item is synthetic. The descriptions, observation tables and questions remain identical across formats.

Each reader completes four different items, two with text (T) and two with labelled geometry (G). A worked introduction explains the formats. Each person sees each item only once. The first two questions examine diagnosis and the proposed response. The third checks a concrete prediction. **Undetermined** is a substantive answer when different admissible rules give different results. A reader can be highly confident that the answer is undetermined.

The exercise uses the workbench's actual writers for concept definitions, inclusive boundaries and binary operations. It measures reading of supplied evidence and proposals. It cannot establish whether readers could devise the same extensions independently or whether the proposed rules hold in the world.

## Running the pilot

1. Recruit willing adults. Explain why you are testing the materials, how responses will be used, who can see them and when the files will be deleted. Participants may stop at any time and may choose whether to save or share responses. The page does not request names, contact a server or retain results across sessions.
2. Randomly assign schedules 1 to 16 without replacement within each block of 16. One complete block crosses four item orders (ABDC, BCAD, CDBA, DACB) with four format sequences (TTGG, TGGT, GGTT, GTTG). Each item occurs twice per position in each format. Every ordered pair of different items occurs four times consecutively, and every ordered pair of formats occurs twelve times. An incomplete block will be less balanced.
3. Use comparable desktop displays and zoom. Open the local HTML file. Review the worked examples before the timed items. Check that the reader can see the full diagrams, including open and filled dots. Resolve display problems before starting the timer. Avoid hints about individual answers.
4. Each item begins when the reader chooses to reveal it. Time includes reading, three answers, an overall confidence rating and confirmation. A flag records whether the page became hidden during the item. Allow breaks between items. Make separate notes about accessibility problems or interruptions that the flag cannot capture.
5. At the end, the reader may save a CSV. Closing the page or choosing to discard clears the temporary record. A file already downloaded remains on the device. Keep original files separate because schedule numbers and default file names recur across blocks. Give each shared file an anonymous study code. Record incomplete sessions separately.
6. After all items, ask how the reader distinguished an unresolved prediction from uncertainty in their own judgement. Ask which part of a drawing or sentence they used to verify their answer and what seemed ambiguous.

## Scoring key

Each three-letter code gives the three responses in order. Y means Yes, N means No and U means Undetermined.

| Item | Diagnosis | Code | What to check |
| --- | --- | --- | --- |
| A · Garden sprayer | Missing feature and ambiguous evidence | NNU | Dry alone cannot separate the last two observations. Wind and Fan agree in all four records, so both proposed rules fit. At Dry = 1, Wind = 1 and Fan = 0, Rule 1 predicts 1 and Rule 2 predicts 0. |
| B · Kiln indicator | Wrong category boundary | NYY | Temperatures 20 and 21 both yield 1 under the old threshold but have different lamp results. Moving the inclusive threshold to 21 fits all four results. The reading 21 is included. |
| C · Signal relay | New operation over existing inputs | YYN | Flip outputs 1 exactly when its two arguments differ. Its two applications mention three existing switches once each and match all eight cases. With 1, 0, 1 the inner result is 1 and the outer result is 0. |
| D · Door alarm | Validation failure | YNN | Power OR Manual predicts all 12 displayed results, including 0 when both are 0. The study and repeat share source A, so the evidence fails the stated source requirement. |

## Analysis plan

Use the supplied blank header or export a blank CSV from the page. Check for four consecutive positions, a single assigned schedule, each item exactly once, correct condition order, three valid answer letters, confidence from 1 through 5, a nonnegative elapsed time in milliseconds and an interruption flag of 0 or 1. Retain raw records and report any exclusions.

For the primary outcome, score an item as correct only when the first **two** letters both match the key. Calculate each complete reader's mean score for G minus their mean score for T. Report the mean paired difference, reader count, schedule counts, and item-by-format counts correct out of attempts. Keep interrupted items for accuracy. Secondary summaries include exact three-letter accuracy, the prediction alone, individual question accuracy and high-confidence errors at ratings 4 or 5. Check U answers separately. Only one question has U as its correct answer.

For time, exclude flagged items and report how many readers still have data for both formats. Convert milliseconds to seconds. Compare each reader's median time in G with their median time in T. Repeat for items with both diagnosis questions correct. Report when too few usable pairs remain.

Treat the results as feasibility evidence. Each diagnosis has only one example. The relay requires a longer table and a nested operation. The sprayer includes conflicting possible predictions. A larger study should vary domain, question polarity, uncertainty and difficulty independently and include multiple items for each diagnosis. Balance schedules before drawing conclusions about formats.
