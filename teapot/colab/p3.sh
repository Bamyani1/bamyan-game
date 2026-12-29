# second tool only, one busy cell
cd /content
export TQDM_DISABLE=1
bash setup.sh && cp spconv.py shim/spconv.py || { echo "SETUP FAILED"; echo "ALL DONE"; exit 1; }
pip install -q --no-deps https://github.com/LDYang694/Storages/releases/download/20260430/utils3d-0.0.2-py3-none-any.whl 2>&1 | tail -4
echo "== Pixal3D $(date +%T)"
SEEDS=42 STEPS=12 python -u run_p3d.py 2>&1 | grep --line-buffered -vE "SyntaxWarning|in the paper|\[FlexGEMM|autotune|^ *[0-9]+%"
echo "ALL DONE $(date +%T)"
