import os, subprocess, threading, time
p = subprocess.Popen(["bash", "-lc", os.environ["CMD"]], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
def beat():  # a silent cell gets its connection dropped
    start = time.time()
    while p.poll() is None:
        time.sleep(45)
        print(f"-- running {int(time.time() - start)}s", flush=True)
threading.Thread(target=beat, daemon=True).start()
for line in p.stdout:
    print(line, end="", flush=True)
print("EXIT", p.wait())
