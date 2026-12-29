set -e
cd /content
python /content/shim.py
apt-get -qq install -y libjpeg-dev >/dev/null 2>&1 || true
[ -d TRELLIS.2 ] || git clone -q --recursive https://github.com/microsoft/TRELLIS.2
[ -d Pixal3D ] || git clone -q --depth 1 https://github.com/TencentARC/Pixal3D
[ -d CuMesh ] || git clone -q --recursive https://github.com/JeffreyXiang/CuMesh
[ -d FlexGEMM ] || git clone -q --recursive https://github.com/JeffreyXiang/FlexGEMM
echo "== packages"
pip install -q imageio imageio-ffmpeg tqdm easydict opencv-python-headless ninja trimesh pandas lpips zstandard kornia timm plyfile einops "transformers==4.57.3" "diffusers==0.37.1" accelerate 2>&1 | grep -v "^ " | tail -5
pip install -q --force-reinstall --no-deps "git+https://github.com/EasternJournalist/utils3d.git@9a4eb15e4021b67b12c460c7057d642626897ec8" 2>&1 | tail -3
export MAX_JOBS=$(nproc)
# torch 2.14 headers need C++20; these three still ask for C++17
sed -i "s/c++17/c++20/g" CuMesh/setup.py FlexGEMM/setup.py TRELLIS.2/o-voxel/setup.py
rm -rf CuMesh/build FlexGEMM/build TRELLIS.2/o-voxel/build
mkdir -p /content/wheels
if ls /content/wheels/*.whl >/dev/null 2>&1; then
  echo "== using saved builds"; pip install -q --no-deps /content/wheels/*.whl
else
  for d in ./CuMesh ./FlexGEMM ./TRELLIS.2/o-voxel; do
    echo "== compiling $d $(date +%T)"
    pip wheel --no-deps --no-build-isolation -v -w /content/wheels "$d" > /content/build-$(basename $d).log 2>&1 || { tail -40 /content/build-$(basename $d).log; exit 1; }
  done
  pip install -q --no-deps /content/wheels/*.whl
fi
echo "== checks $(date +%T)"
PYTHONPATH=/content/shim python -c "import cumesh, flex_gemm, o_voxel, timm; print('ok', timm.__version__)"
