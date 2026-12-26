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
"""For steps.py --recorded: what of an older store is used, all but the takes of OTHERS, and the even steps in it that are led round: take, its second, first moment, moments of two steps, how often."""
UPRIGHT = ('walk', 'run', 'turn', 'any', 'strafe', 'stand')
OTHERS = ('Female1_', 'Male1_B6_WalkBackwards', 'Male1_C06_StandToRunBack', 'Male1_C07_RunBack', 'Male1_C08_RunBackToStand', 'm_idle_neutral_03', 'm_idle_neutral_06', 'm_idle_neutral_08', 'strafe')
ROUND = [('Male1_C03_Run', 0.0, 12, 19, 14), ('WalkPivotTurn1', 0.4, 80, 30, 10)]
