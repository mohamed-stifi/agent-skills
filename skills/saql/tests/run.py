"""Compile and run the engine tests. Prints one line per behaviour."""
import os, shutil, subprocess, sys, tempfile
from pathlib import Path
root = Path(__file__).resolve().parent.parent
cxx = os.getenv('CXX') or next(c for c in ('clang++', 'g++', 'c++') if shutil.which(c))
with tempfile.TemporaryDirectory() as d:
    exe = Path(d) / 'test'
    subprocess.run([cxx, '-std=c++17', '-O3', '-march=native', '-fno-math-errno', '-pthread', '-Wall', '-I', str(root), str(root / 'tests/engine_test.cpp'), '-o', str(exe)], check=True)
    sys.exit(subprocess.run([str(exe)]).returncode)
