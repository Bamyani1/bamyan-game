"""Laila's body on the game's joints with her likeness: body.npz and face3.npz."""
import likeness, base, shutil, sys
base.main(likeness.D,'/mnt/project-files/sangar/part1/sewing/scratch/pose_stand.npz','/tmp/w/h3/body.npz',sys.argv[1] if len(sys.argv)>1 else '/tmp/w/h3/face.npz')
