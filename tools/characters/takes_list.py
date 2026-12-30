"""Which recordings go into the store of steps: (file, reader, from second, to second, repeats of a one-cycle loop, tag, how much faster than recorded)."""
TAKES = [
    ('Walk1', 'o3', 0, None, 1, 'walk'), ('WalkStopTurn1', 'o3', 0, None, 1, 'walk'), ('WalkPivotTurn1', 'o3', 0, None, 1, 'walk'), ('TurnOnSpot1', 'o3', 0, None, 1, 'turn'),
    ('Acceleration1', 'o3', 0, None, 1, 'run'), ('Circles1', 'o3', 0, 60, 1, 'walk'), ('Run1', 'o3', 0, None, 1, 'run'), ('RunPivotTurn1', 'o3', 0, None, 1, 'run'), ('FreeRoaming2', 'o3', 0, None, 1, 'any'),
    *((f'Male1_{n}', 'acc', 0, None, 1, 'run') for n in ('C01_StandToRun', 'C02_RunToStand', 'C03_Run', 'C05_WalkToRun', 'C04_RunToWalk', 'C11_RunTurnLeft90', 'C12_RunTurnLeft45', 'C13_RunTurnLeft135', 'C14_RunTurnRight90', 'C15_RunTurnRight45', 'C16_RunTurnRight135', 'C17_RunTurnAround', 'C18_RunTurnChangeDirection')),
    *((f'Female1_{n}', 'acc', 0, None, 1, 'run') for n in ('C02_RunToStand', 'C03_Run', 'C17_RunTurnAround', 'C11_RunTurnLeft90', 'C16_RunTurnRight135')),
    ('strafe', 'emm', 0, None, 1, 'strafe', 1.35), ('Neutral_SW', 'sty', 6, 40, 1, 'strafe', 1.6), ('Neutral_BW', 'sty', 7, 55, 1, 'strafe', 1.6), ('Neutral_SR', 'sty', 6, 50, 1, 'strafe', 1.15), ('Neutral_BR', 'sty', 6, 40, 1, 'strafe', 1.15),
    ('Male1_B6_WalkBackwards', 'acc', 0, None, 1, 'strafe', 1.35), ('Male1_C07_RunBack', 'acc', 0, None, 1, 'strafe', 0.8), ('Male1_C06_StandToRunBack', 'acc', 0, None, 1, 'strafe', 0.8), ('Male1_C08_RunBackToStand', 'acc', 0, None, 1, 'strafe', 0.8),
    ('m_idle_neutral_03', 'rb', 0, None, 1, 'stand'), ('m_idle_neutral_06', 'rb', 0, None, 1, 'stand'), ('m_idle_neutral_08', 'rb', 0, 30, 1, 'stand'),
    ('m_run_fast_01', 'rb', 0, None, 6, 'run'), ('m_run_fast_02', 'rb', 0, None, 6, 'run'),
    *((f'Crouched_{n}', 'sty', a, b, 1, 'crouch', p) for n, a, b, p in (('FR', 6.9, 48, 1.12), ('FW', 7.2, 30, 1.25), ('TR1', 8.3, 52, 1.2), ('BR', 6.3, 34, 1.15), ('SR', 6.3, 40, 1.12), ('SW', 8.5, 34, 1.3), ('ID', 9.5, 20.8, 1))),
]
"""Put behind the store later by steps.py --add, when the other sources are not at hand. 100STYLE Neutral_FR and Neutral_TR1 were tried and left out: its running is 1.1 to 1.5 m/s, slower than our walk."""
MORE = []
"""Speed of the belt under the runners of the University of Bath, m/s: their own easy pace, a tenth less, a tenth more, and 12 km/h for all."""
BELT = dict(P006=dict(flatrun_fixed=3.333, flatrun_slow=3.825, flatrun_norm=4.25, flatrun_fast=4.675))
BENDS = (0.35, 0.8, 1.4)
SIZE = 1.07   # his legs are 1.14 times as long as those of the game's people, and shorter legs swing quicker by the root of that
"""The renewed store, steps.py --renew. One runner leads: P006 at four speeds, straight and led round curves. The others bring what he has not got: starts, stops, sharp turns. Name, reader, from, to, repeats, tag, pace, radians a second of the curve."""
JOG = ('P006_flatrun_fixed', 'P006_flatrun_slow', 'P006_flatrun_norm', 'P006_flatrun_fast')
"""Nobody in the studio stopped or turned as briskly as the game does: these also play a little quicker than they were recorded."""
STOPS = (('Male1_C02_RunToStand', 1.25), ('Male2_C2_RunToStand', 1.25), ('Male2_C2_RunToStand', 1.45), ('Male2_D3_RunToReady', 1.2), ('Male2_D3_RunToReady', 1.4))
TURNS = (('Male1', ('C11_RunTurnLeft90', 'C13_RunTurnLeft135', 'C14_RunTurnRight90', 'C16_RunTurnRight135', 'C17_RunTurnAround')), ('Male2', ('C11_RunTurnLeft90', 'C13_RunTurnLeft135', 'C14_RunTurnRight90', 'C16_RunTurnRight135', 'C16_RunTurnAround')))
NEW = [
    *((n, 'bath', a, a + 5, 1, 'run', SIZE) for n, L in zip(JOG, ((10, 95), (12, 60, 80), (20, 60, 90, 130, 160), (14, 28, 35, 60, 78, 90, 104))) for a in L),
    *((f'P006_sprint{x}', 'sprint', a, a + 6, 1, 'run', SIZE) for x, a in ((0.8, 10), (1.5, 20), (2, 28), (2.3, 36), (2, 44), (2.3, 52))), *((f'P006_sprint{x}', 'sprint', 30 + 6 * i, 34 + 6 * i, 1, 'run', SIZE, w) for x in (0.8, 2) for i, w in enumerate(BENDS)),
    *((n, 'bath', 40 + 8 * i, 45 + 8 * i, 1, 'run', SIZE, w) for n in JOG for i, w in enumerate(BENDS)),
    ('ericrun', 'eric', 0, 1.75, 1, 'run'), ('ericrun', 'eric', 0, 1.6, 1, 'run', 1.15),   # a dash out of a stand, up to 5 m/s
    *((n, 'acc', 0, None, 1, 'run', p) for n, p in STOPS),
    *((f'{m}_{n}', 'acc', 0, None, 1, 'run', p) for m, L in TURNS for n in L for p in (1.15, 1.3)),
    *((f'Male2_{n}', 'acc', 0, None, 1, 'run') for n in ('C1_StandToRun', 'C2_RunToStand', 'C4_RunToWalk', 'C5_WalkToRun', 'D3_RunToReady', 'D6_ReadyToRun', 'C11_RunTurnLeft90', 'C13_RunTurnLeft135', 'C14_RunTurnRight90', 'C16_RunTurnRight135', 'C16_RunTurnAround', 'C17_RunChangeDirection')),
    *((f'Female1_{n}', 'acc', 0, None, 1, 'run') for n in ('C04_RunToWalk1', 'C05_WalkToRun', 'C13_RunTurnLeft135', 'C14_RunTurnRight90', 'C18_RunChangeDirection')),
    *((f'{n}', 'acc', 0, None, 1, 'crawl') for n in ('Male1_A11_CrawlForward', 'Male1_A12_CrawlBackward', 'Male2_A11_Crawl', 'Male2_A12_CrawlBackwards')),
]
AGAIN = [x for x in TAKES if x[1] in ('sty', 'emm') or x[0].startswith('Male1_B6_')]   # read once more, because they used to stutter: played at another pace, the nearest recorded moment was taken
NEW += AGAIN
"""Left out: two runs beside the runner's; three runs backwards with deep knees and a swinging back; a turn that throws an arm out."""
DROP = ('Male1_C03_Run', 'Female1_C03_Run', 'Male1_C07_RunBack', 'Male1_C06_StandToRunBack', 'Male1_C08_RunBackToStand', 'Female1_C17_RunTurnAround', 'Female1_C16_RunTurnRight135', *(x[0] for x in AGAIN))
"""What the movements of made.npz do not bring: on hands and knees."""
KEEP = ('Male1_A11_', 'Male1_A12_', 'Male2_A11_', 'Male2_A12_')
"""How much further ahead a source leans, radians, and how much higher its hips ride, metres, so that all run like one man."""
POSTURE = dict(Crouched=(-0.17, 0), P006_sprint=(0.24, 0), P006=(0.06, 0), Male1=(-0.06, 0.03), Male2=(0, 0.01), Female1=(-0.06, 0.02), m_run_fast_02=(-0.14, 0), m_run_fast_01=(0.05, 0.02))

STIFF = ('Walk1', 'WalkStopTurn1', 'WalkPivotTurn1', 'TurnOnSpot1', 'Acceleration1', 'Circles1', 'Run1', 'RunPivotTurn1', 'FreeRoaming2')   # the man of O3DE: toes turned in, arms like sticks
"""One real man leads the hero: the pieces of his recordings (HOLD) that an hour of play in simulation ever showed, moments of 1/30 s. Everything he did is a hundred minutes; what is left out here was never the best fit. tools/characters/one.py --add"""
MAN = {
    'u4_normal_walk': '2332-2370 2738-2773 2942-2978 3044-3110 4929-4961',
    'u4_fast_walk': '133-167 1672-1704 1764-1801 1853-1889 1898-1944 2694-2738 3107-3147 4230-4291 4373-4419 4583-4619 4632-4665 4900-4933',
    'u4_jog_001': '359-444 691-728 843-908 1333-1369 2007-2048 2052-2093 2397-2493',
    'u4_jog_002': '47-103 512-545 857-912 1030-1064 1105-1140 1248-1292 1462-1506 1853-1909 1990-2025 2095-2134 2390-2423 2515-2554 2583-2626',
    'u4_mixed_sharp_000': '20-61 484-517 869-905 1308-1340 1409-1450 1588-1628',
    'u4_mixed_sharp_001': '349-394 880-940 1161-1248 1302-1339 1465-1513 1559-1607',
    'u4_mixed_smooth_000': '221-257 417-466 611-643 704-761 971-1008 1049-1089 1147-1207 1772-1819 1828-1865 1892-1938 2022-2065 2193-2253 2370-2406 2553-2609 2638-2692 2803-2841 3121-3161 3366-3402 3466-3506',
    'u4_sprint': '154-195 241-274 735-774 981-1031 1273-1315 1471-1530 1552-1634',
    'u4_sprint002': '98-143 156-238 268-304 368-483 503-550 1742-1782 1851-1897 2037-2080',
    'u4_sprint_000': '406-444 534-590 634-672 750-792 815-860 996-1043 1345-1385',
    'u4_sprint_001': '385-444 519-575 736-774 961-1003 1130-1178 1432-1470',
    'Walk_Jog_Random_Take_001': '138-228 405-476 637-709 754-786 1040-1097 1372-1449 1566-1612 2940-3038 3191-3246',
    'Walk_Random_Speed_Transitions_Take_001': '199-250 420-508 797-834 1976-2012 2584-2694 2838-2883 2908-2943',
    'Walk_Random_Take_002': '757-805',
    'Walk_Random_Take_004': '101-137',
    'S0_normal_walk_0': '150-204 280-326 352-388 699-742 917-1005 1316-1354 1426-1463 1667-1700 1806-1932 2032-2068 2122-2158 2275-2313 2342-2416',
    'S0_fast_walk_0': '71-132 252-306 372-409 490-555 684-767 818-850 1106-1145 1722-1790',
    'S1_fast_walk_0': '324-363 711-786 1095-1158 1215-1248 1712-1747',
    'S1_normal_walk_0': '406-475 505-555 784-821 998-1056 1275-1318 1650-1683',
    'S5_fast_walk_0': '51-90',
    'S3_normal_walk_0': '54-161 192-317 443-486 491-559 603-750 852-896 988-1100 1265-1352 1402-1527',
    'S6_fast_walk': '1283-1319 1759-1824',
    'S0_sprint_0': '32-96 362-403 548-597 774-813 915-950 1299-1341 1494-1575',
    'S1_sprint_0': '88-138 200-233 240-326 439-471 604-647 1089-1134 1290-1329',
    'S3_sprint_0': '156-190 231-269 373-414 612-666 842-896 1094-1130 1221-1257 1288-1349',
    'S5_sprint_0': '0-191 195-227 295-333 624-666 671-706 765-817',
    's0_jog_000': '53-87 110-163 191-231 241-276 440-473 484-527',
    's0_jog_002': '115-153 171-240 314-360 422-467 473-547',
    's1_jog_001': '50-101 402-453',
    's1_jog_004': '54-95 128-161 205-259 322-354',
    's3_jog_000': '595-648 841-873 970-1011 1037-1086 1336-1418 1427-1464 1570-1605 1648-1688 1773-1805 2406-2450',
    's3_jog_001': '122-159 984-1021 1023-1071 1756-1792 2085-2127 2373-2405 2480-2516 2592-2688 2778-2829',
    's0_sprint_000': '131-194 252-291 374-428',
    's0_sprint_001': '391-425',
    's0_sprint_002': '146-179 240-273 325-385',
    's1_sprint_000': '27-85 198-238 267-318',
    's1_sprint_001': '24-86 191-236 260-311',
    's1_sprint_002': '126-169 217-249 294-343',
    's3_sprint_000': '55-93 151-189 340-380 434-506 552-584 773-808 865-924 1022-1054 1189-1224 1289-1324',
    's3_sprint_001': '114-173 187-278 301-339 356-390 452-489 545-589 613-670 736-769 832-878',
    's5_sprint_000': '53-118 885-918 938-995',
    's7_sprint_000': '122-163 605-650 689-789 1051-1116',
    'sprint_full_room_000': '8-50',
    'sprint_full_room_002': '12-48',
    'sprint_full_room_005': '48-88',
    'D1_Medium': '33-108',
    'D2_Medium': '28-83',
    'sprint_full_room_001': '8-58',
    'sprint_full_room_004': '25-82',
    'shuffle_turn_in_place': '980-1020 1059-1098 1992-2029',
    's0_sprint_003': '225-276 318-372',
    's1_sprint_003': '257-300',
    'BimanualARStepAndReach_001': '0-291',
    'S0_slow_walk_1': '0-230 535-573',
    'S3_slow_walk_0': '0-200',
    'stand_and_reach_3rd_depth_right_side_03': '0-204',
    'unstructured_u1': '153-194 705-747 876-917 1054-1090 1219-1263 1800-1832 1941-1978 2566-2639 2811-2851 2894-2946 3061-3100 3361-3406 3575-3619 3870-3919 3930-3979 4605-4651 5930-5989',
    'Walk_Random_Take_003': '38-136 444-494 604-637',
    'Walk_Random_Take_005': '778-824 826-861',
    'u4_slow_walk': '1553-1591',
}
"""Long even runs made of his strides: speed looked for, slowest and fastest stride, seconds, radians a second of the curve."""
EVEN = [(1.5, 1.3, 1.75, 20, 0), (3.3, 2.8, 3.8, 16, 0), (3.9, 3.4, 4.6, 24, 0), (3.7, 3.1, 4.4, 12, 0.6), (5.4, 4.6, 6, 16, 0), (5.4, 4.4, 6, 8, 0.5)]
# how he jumps: from a stand (F) and out of a run (G), and how he gets down from boxes of 0.5, 0.9 and 1.3 m (I)
LEAPS = 'F1 F2 F3 F4 G1 G2 G3 G4 G4_2 I4 I10 I14 I16'.split()
