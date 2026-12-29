"""Swimming (src/actors/swim.ts) -> public/assets/characters/swim.bin: treading water, then one stroke with both arms.
python -I swim.py <Universal Animation Library, Standard: AnimationLibrary_Godot_Standard.gltf or .glb> [sheet.png]    (docs/credits/v3_swim.json says where it comes from)
File as slide.py writes it: frames, bones, frames of each part (int16), then for each frame the turns of the bones and the way of the hips from their rest."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from motion import *
from slide import read_glb, write, sheet
PARTS = ('Swim_Idle_Loop', 'Swim_Fwd_Loop')
DEF = {k: 'DEF-' + v for k, v in dict(Pelvis='hips', Spine='spine.001', Spine1='spine.002', Spine2='spine.003', Neck='neck', Head='head', **sides(dict(side=dict(L='L', R='R'), limb=dict(Clavicle='shoulder.*', UpperArm='upper_arm.*', Forearm='forearm.*', Hand='hand.*', Thigh='thigh.*', Calf='shin.*', Foot='foot.*', Toe0='toe.*')))).items()}
if __name__ == '__main__':
    sk = Skeleton(); T = read_glb(sys.argv[1], PARTS); L = [retarget(sk, T[n], DEF)[:2] for n in PARTS]
    X = write(sk, L, 'swim.bin', PARTS)
    if len(sys.argv) > 2: sheet(sk, X, sys.argv[2])
