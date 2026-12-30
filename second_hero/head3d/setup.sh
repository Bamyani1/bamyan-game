# Puts Laila's head and its tools back to /tmp/w on a fresh cloud machine: bash setup.sh   (about 2 GB of packages)
set -e; H=$(cd "$(dirname "$0")" && pwd); mkdir -p /tmp/w/t4 && tar -xzf "$H/laila_head.tgz" -C /tmp/w && cp "$H/facing.py" /tmp/w/janpy/
[ -d /tmp/w/pip/bpy ] || python3 -m pip install -q --target /tmp/w/pip bpy==5.3.1 numpy==2.5.5 scipy==1.18.1 opencv-python-headless==5.1.0.95 pillow==13.0.0 numba==0.68.1 embreex==4.4.0.post1 mathutils==5.1.0 xatlas==0.0.11 zstandard==0.26.0
[ -d /tmp/w/pip2/mediapipe ] || python3 -m pip install -q --target /tmp/w/pip2 mediapipe==1.5.0 onnxruntime==1.32.0
[ -d /home/user/bamyan-game/node_modules ] || (cd /home/user/bamyan-game && npm install --no-audit --no-fund >/dev/null)
echo ready
