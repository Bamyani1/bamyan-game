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
