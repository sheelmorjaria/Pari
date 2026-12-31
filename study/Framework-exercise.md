# Can readers tell what survives a change of framework?

This is the researcher’s protocol and scoring key. Give each volunteer only **Framework-study.html** and an assigned schedule number. Keep this file separate. The included software run uses synthetic input and a simulated clock. There are no human response data or real browser measurements.

## Question and materials

Do readers recognise when an earlier description preserves exact values, when it preserves only the resulting decisions, and when it changes at least one decision? Does the answer depend on how the two descriptions are presented?

Each reader completes six items. Each item pairs a full description with two binary inputs and a shorter one that drops the second input. The short description keeps the same outcome type and gives one output per remaining setting. Apply its answer to both levels of the missing bit. Each output triggers an action at or above 1/2, including the boundary. A probability refers to an event. A degree measures the extent of a quantity.

The task compares three presentations, each seen twice per reader.

| Code | Presentation | How to recover a value |
| --- | --- | --- |
| S | Semantic text | Read the ordered values for 00, 01, 10, 11 or for 0, 1. |
| M | Matrix | Read the first input’s row and, when present, the second input’s column. |
| T | Tree | Use the upper branch for 0 or lower branch for 1, starting on the left. |

The same field order is used in all three forms. The text comes from the workbench’s framework writer. The diagrams come from its geometric writers. No automatic reordering is used here. Both geometric formats include printed fractions. The study concerns labelled diagrams. Whether a person can interpret an unlabelled shape is a separate question.

## Procedure

1. Explain why the exercise is being run, what will be recorded, who will see the responses, how they will be used and when they will be deleted. Invite willing adult readers. Participation, saving a file and returning it are voluntary. The page asks for no name.
2. Assign schedules 1 through 36 in independently shuffled blocks. Each block crosses six item orders with six format orders. Schedule numbers can recur across blocks. Keep the actual code used with each file. If a block is incomplete, report counts by item, format and position.
3. Use comparable desktop displays and zoom. Allow time to read the untimed examples in all three formats. Do not provide feedback on the scored items. A reader may rest before revealing the next item. If they stop and discard, any earlier saved files remain on their device.
4. The clock starts as the item is revealed. It includes reading, three answers, one confidence judgement and confirmation. The interruption flag marks any item during which the page was hidden. It cannot detect all interruptions. Record layout or scrolling issues separately. Ask for qualitative feedback only after the final item.
5. Readers choose whether to download and return their results. Preserve separate files, assign anonymous file codes and record the number of incomplete sessions. The same page can save a blank CSV. Repeated schedule numbers may produce identical filenames, so keep files separate to prevent overwriting.

The item orders are ABFCED, BCADFE, CDBEAF, DECFBA, EFDACB and FAEBDC. The format orders are SMTSTM, STMSMT, MSTMTS, MTSMST, TSMTMS and TMSTSM. In one complete block, every item occurs twice at each position in each format. Each distinct ordered item pair appears six times in adjacent positions. Each ordered pair of different formats occurs 30 times. No two adjacent items share a format, so the study cannot estimate the effect of repeating one format consecutively.

## Researcher’s scoring key

Each response has three characters in question order.

* The first letter records the meaning of the full output. P means probability of an event and D means degree or intensity.
* The second character gives the exact full-frame reading at the requested input. In this position, 0 means zero, Q means 1/4, H means 1/2, T means 3/4 and 1 means one.
* The third letter describes preservation across **all four** input settings. E means all values and actions agree. C means at least one value differs while every action agrees. L means at least one action differs.

| Item | Input | Full reading | Exact agreements | Action agreements | Key |
| --- | --- | --- | ---: | ---: | --- |
| A · Atrium signal | 10 | 1/2 | 1 of 4 | 4 of 4 | PHC |
| B · Gallery reading | 01 | 3/4 | 0 of 4 | 3 of 4 | DTL |
| C · Canal monitor | 11 | 1 | 4 of 4 | 4 of 4 | P1E |
| D · Studio signal | 00 | 1/4 | 1 of 4 | 4 of 4 | DQC |
| E · Garden sensor | 01 | 0 | 0 of 4 | 0 of 4 | P0L |
| F · Warehouse monitor | 10 | 1/4 | 4 of 4 | 4 of 4 | DQE |

For A, the short frame gives 0, 0, 1, 1 in the original order. The full frame gives 0, 1/4, 1/2, 3/4. Their values differ on three inputs. Both switch on only for 10 and 11. In B the setting 01 crosses the action threshold. In E every action changes. The short frames are deliberately chosen alternatives. Their output values need not follow from uniform averaging.

## Analysis

Check the header against the supplied schema in **Framework-responses.csv**. Require positions 1 through 6 once each, each item once, the assigned schedule and matching format order. Expect a three-character response, confidence 1 through 5, nonnegative elapsed milliseconds and interruption 0 or 1. Retain raw data and document exclusions.

The primary outcome is the third answer. For each complete reader, compute the mean accuracy of that answer separately for S, M and T. Report paired differences M minus S and T minus S across readers, including reader counts, estimates and uncertainty. Resampling whole readers preserves the paired structure. Report results by item and position as well. Retain interrupted items in primary accuracy.

Secondary outcomes include the first two answers separately, all three jointly, and confident errors at ratings 4 or 5. Tabulate how often C is misidentified as E or L. For time, convert milliseconds to seconds, drop interrupted items and compare per-reader median times by format. State the usable pair count. Repeat for correctly classified changes only. A single wrong answer at the inclusive boundary can change the classification.

This is a feasibility exercise. Two responses per format per reader give coarse individual estimates. One item per outcome type and change class cannot support broad claims about language efficiency. Labels supply the output type explicitly. Timing includes scrolling and self-report. A larger study should vary domains, number of inputs, extent of change, threshold and the placement of the requested input independently.
