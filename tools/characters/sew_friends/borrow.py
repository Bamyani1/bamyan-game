"""The tools that sewed Jan's clothes (../sew), with the measures of somebody else.

python borrow.py <kaka|latif> <tool of ../sew without .py> [its arguments]
The measures stand in kaka.py and latif.py: they change the numbers in patterns, paint, layers and finish before the tool runs."""

import importlib
import os
import sys
import types

HERE = os.path.dirname(os.path.abspath(__file__))
SEW = os.path.join(HERE, "..", "sew")
sys.path[:0] = [HERE, SEW]
import places  # noqa: E402

HAND = "[0.029, 0.041, 0.043, 0.02]", "[0.028, 0.029, 0.030, 0.02]"


def tool(name):
    """These files start working as soon as they are read, by their last line. It is left out, so that measures can be set first."""
    file = os.path.join(SEW, name + ".py")
    lines = open(file).read().rstrip().split("\n")
    assert lines[-1].endswith("(*sys.argv[1:])"), name
    m = types.ModuleType(name)
    m.__file__ = file
    sys.modules[name] = m
    text = "\n".join(lines[:-1])
    if name == "body":  # Jan's hand is a wide cone that stops a cuff: these sleeves have the right length, and a cuff that stands on the cone flares
        assert HAND[0] in text
        text = text.replace(*HAND)
    exec(compile(text, file, "exec"), m.__dict__)
    return m, lines[-1].split("(")[0]


if __name__ == "__main__":
    who, name, *args = sys.argv[1:]
    m, start = tool(name)
    importlib.import_module(who).measures(name, m)
    if name == "finish":
        places.watch(m)
    getattr(m, start)(*args)
    if name == "finish":
        places.write(m, args[1])
