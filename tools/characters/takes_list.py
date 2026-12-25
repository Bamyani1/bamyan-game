"""Which recordings go into the store of steps: (file, reader, from second, to second, repeats of a one-cycle loop, tag)."""
TAKES = [
    ('Walk1', 'o3', 0, None, 1, 'walk'), ('WalkStopTurn1', 'o3', 0, None, 1, 'walk'), ('WalkPivotTurn1', 'o3', 0, None, 1, 'walk'), ('TurnOnSpot1', 'o3', 0, None, 1, 'turn'),
    ('Acceleration1', 'o3', 0, None, 1, 'run'), ('Circles1', 'o3', 0, 60, 1, 'walk'), ('Run1', 'o3', 0, None, 1, 'run'), ('RunPivotTurn1', 'o3', 0, None, 1, 'run'), ('FreeRoaming2', 'o3', 0, None, 1, 'any'),
    ('strafe', 'emm', 0, None, 1, 'strafe'), ('m_run_fast_01', 'rb', 0, None, 6, 'run'), ('m_run_fast_02', 'rb', 0, None, 6, 'run'),
]
